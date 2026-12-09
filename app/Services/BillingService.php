<?php

namespace App\Services;

use App\Models\Document;
use App\Models\Payment;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\StockReceipt;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * All money and stock changes go through here, inside database transactions.
 */
class BillingService
{
    /**
     * Create a quotation or invoice, or update an editable one.
     * Totals are always calculated here, never taken from the browser.
     */
    public function save(string $portal, string $type, array $data, User $user, ?Document $document = null): Document
    {
        return DB::transaction(function () use ($portal, $type, $data, $user, $document) {
            if ($document) {
                $document = $this->lock($document);

                if (! $document->isEditable()) {
                    $this->fail('document', 'This document can no longer be edited.');
                }
            }

            $lines = $this->buildLines($data['items']);
            $totals = $this->totals(
                $lines,
                (float) ($data['discount'] ?? 0),
                (float) ($data['discount_percent'] ?? 0),
                (float) ($data['tax_rate'] ?? 0),
            );

            $attributes = [
                'customer_id' => $data['customer_id'] ?? null,
                'date' => $data['date'],
                'due_date' => $data['due_date'] ?? null,
                'vehicle_no' => $data['vehicle_no'] ?? null,
                'vehicle_model' => $data['vehicle_model'] ?? null,
                'mileage' => $data['mileage'] ?? null,
                'technician' => $data['technician'] ?? null,
                'notes' => $data['notes'] ?? null,
                ...$totals,
            ];

            if ($document) {
                $document->update($attributes);
                $document->items()->delete();
            } else {
                $document = Document::create([
                    ...$attributes,
                    'number' => $this->nextNumber(config("portals.$portal.prefixes.$type")),
                    'portal' => $portal,
                    'type' => $type,
                    'status' => $type === 'quotation' ? 'draft' : 'unpaid',
                    'user_id' => $user->id,
                    'paid' => 0,
                ]);

                if (config("portals.$portal.tracks_stock")) {
                    $this->takeStock($document, $lines, $user);
                }
            }

            $document->items()->createMany($lines);

            if ($type === 'invoice') {
                $this->refreshStatus($document);
            }

            return $document;
        });
    }

    public function convertToInvoice(Document $quotation, User $user): Document
    {
        return DB::transaction(function () use ($quotation, $user) {
            $quotation = $this->lock($quotation);

            if ($quotation->type !== 'quotation' || in_array($quotation->status, ['converted', 'rejected'], true)) {
                $this->fail('document', 'This quotation cannot be converted to an invoice.');
            }

            $invoice = Document::create([
                ...$quotation->only([
                    'portal', 'customer_id', 'vehicle_no', 'vehicle_model', 'mileage', 'technician',
                    'notes', 'subtotal', 'discount', 'discount_percent', 'discount_percent_amount',
                    'tax_rate', 'tax', 'total',
                ]),
                'number' => $this->nextNumber(config("portals.{$quotation->portal}.prefixes.invoice")),
                'type' => 'invoice',
                'status' => 'unpaid',
                'user_id' => $user->id,
                'converted_from_id' => $quotation->id,
                'date' => now()->toDateString(),
                'paid' => 0,
            ]);

            $invoice->items()->createMany(
                $quotation->items->map(fn ($item) => $item->only([
                    'product_id', 'kind', 'description', 'technician', 'quantity', 'unit_price', 'total',
                ]))->all()
            );

            $quotation->update(['status' => 'converted']);
            $this->refreshStatus($invoice);

            return $invoice;
        });
    }

    public function addPayment(Document $invoice, array $data, User $user): Payment
    {
        return DB::transaction(function () use ($invoice, $data, $user) {
            $invoice = $this->lock($invoice);
            $amount = round((float) $data['amount'], 2);

            if ($invoice->type !== 'invoice' || $invoice->status === 'void') {
                $this->fail('amount', 'Payments cannot be added to this document.');
            }

            if ($amount <= 0 || $amount > $invoice->balance) {
                $this->fail('amount', 'Payment must be between 0.01 and the balance of '.number_format($invoice->balance, 2).'.');
            }

            $payment = $invoice->payments()->create([
                'user_id' => $user->id,
                'amount' => $amount,
                'method' => $data['method'],
                'paid_on' => $data['paid_on'] ?? now()->toDateString(),
                'reference' => $data['reference'] ?? null,
            ]);

            $invoice->paid = round($invoice->paid + $amount, 2);
            $this->refreshStatus($invoice);

            return $payment;
        });
    }

    /** Cancel an invoice. Spare parts go back into stock. */
    public function void(Document $invoice, User $user): void
    {
        DB::transaction(function () use ($invoice, $user) {
            $invoice = $this->lock($invoice);

            if ($invoice->type !== 'invoice' || $invoice->status === 'void') {
                $this->fail('document', 'This document cannot be voided.');
            }

            if (config("portals.{$invoice->portal}.tracks_stock")) {
                foreach ($invoice->items as $item) {
                    if ($item->product_id) {
                        $this->moveStock($item->product_id, $item->quantity, 'void', 'Void '.$invoice->number, $user, ['document_id' => $invoice->id]);
                    }
                }
            }

            $invoice->update(['status' => 'void']);
        });
    }

    /**
     * Receive parts from a supplier: adds the stock and records the latest cost price.
     */
    public function receiveStock(array $data, User $user): StockReceipt
    {
        return DB::transaction(function () use ($data, $user) {
            // Same product order as sales, so receiving and selling cannot deadlock.
            $lines = collect($data['items'])->sortBy('product_id')->values();
            $names = Product::whereIn('id', $lines->pluck('product_id'))->pluck('name', 'id');

            $receipt = StockReceipt::create([
                'number' => $this->nextNumber('GRN'),
                'user_id' => $user->id,
                'supplier' => $data['supplier'] ?? null,
                'supplier_invoice_no' => $data['supplier_invoice_no'] ?? null,
                'date' => $data['date'],
                'notes' => $data['notes'] ?? null,
                'total' => 0,
            ]);

            foreach ($lines as $line) {
                $quantity = round((float) $line['quantity'], 2);
                $cost = round((float) $line['cost_price'], 2);

                $receipt->items()->create([
                    'product_id' => $line['product_id'],
                    'description' => $names[$line['product_id']],
                    'quantity' => $quantity,
                    'cost_price' => $cost,
                    'total' => round($quantity * $cost, 2),
                ]);

                $this->moveStock((int) $line['product_id'], $quantity, 'receipt', 'Received '.$receipt->number, $user, ['stock_receipt_id' => $receipt->id]);
                Product::whereKey($line['product_id'])->update(['cost_price' => $cost]);
            }

            $receipt->update(['total' => round($receipt->items()->sum('total'), 2)]);

            return $receipt;
        });
    }

    /**
     * Manual stock correction. Mode "add" or "remove" changes the stock by the
     * quantity; "count" sets the stock to the quantity actually counted.
     */
    public function adjustStock(int $productId, string $mode, float $quantity, string $reason, ?string $note, User $user): void
    {
        DB::transaction(function () use ($productId, $mode, $quantity, $reason, $note, $user) {
            $product = Product::query()->lockForUpdate()->findOrFail($productId);

            $change = match ($mode) {
                'add' => $quantity,
                'remove' => -$quantity,
                'count' => round($quantity - $product->stock_qty, 2),
            };

            if ($change == 0) {
                $this->fail('quantity', 'The stock is already '.$product->stock_qty.'. Nothing to adjust.');
            }

            if ($product->stock_qty + $change < 0) {
                $this->fail('quantity', 'You can remove at most '.$product->stock_qty.'.');
            }

            $this->moveStock($productId, $change, 'adjustment', $reason, $user, ['note' => $note]);
        });
    }

    /** The only place stock changes. Every change is written to the stock history. */
    public function moveStock(int $productId, float $quantity, string $type, string $reason, User $user, array $extra = []): void
    {
        DB::transaction(function () use ($productId, $quantity, $type, $reason, $user, $extra) {
            $product = Product::query()->lockForUpdate()->findOrFail($productId);
            $newQty = round($product->stock_qty + $quantity, 2);

            if ($newQty < 0) {
                $this->fail('items', "Not enough stock for {$product->name}. Available: {$product->stock_qty}.");
            }

            $product->update(['stock_qty' => $newQty]);

            StockMovement::create([
                ...$extra,
                'product_id' => $product->id,
                'user_id' => $user->id,
                'type' => $type,
                'quantity' => $quantity,
                'balance_after' => $newQty,
                'reason' => $reason,
            ]);
        });
    }

    private function takeStock(Document $document, array $lines, User $user): void
    {
        // Lock products in a fixed order so two counters cannot deadlock each other.
        $quantities = collect($lines)->whereNotNull('product_id')
            ->groupBy('product_id')
            ->map(fn ($group) => $group->sum('quantity'))
            ->sortKeys();

        foreach ($quantities as $productId => $quantity) {
            $this->moveStock($productId, -$quantity, 'sale', 'Sale '.$document->number, $user, ['document_id' => $document->id]);
        }
    }

    private function buildLines(array $items): array
    {
        return array_map(function (array $item) {
            $quantity = round((float) $item['quantity'], 2);
            $price = round((float) $item['unit_price'], 2);

            return [
                'product_id' => $item['product_id'] ?? null,
                'kind' => $item['kind'],
                'description' => $item['description'],
                'technician' => $item['technician'] ?? null,
                'quantity' => $quantity,
                'unit_price' => $price,
                'total' => round($quantity * $price, 2),
            ];
        }, array_values($items));
    }

    /**
     * Both discounts come off the subtotal before tax: the percentage
     * ("discount_percent") and the fixed amount ("discount").
     */
    private function totals(array $lines, float $discount, float $discountPercent, float $taxRate): array
    {
        $subtotal = round(array_sum(array_column($lines, 'total')), 2);
        $discount = round($discount, 2);
        $discountPercent = round($discountPercent, 2);
        $percentAmount = round($subtotal * $discountPercent / 100, 2);

        if ($percentAmount + $discount > $subtotal) {
            $this->fail('discount', 'Total discount cannot be more than the subtotal.');
        }

        $afterDiscount = round($subtotal - $percentAmount - $discount, 2);
        $tax = round($afterDiscount * $taxRate / 100, 2);

        return [
            'subtotal' => $subtotal,
            'discount' => $discount,
            'discount_percent' => $discountPercent,
            'discount_percent_amount' => $percentAmount,
            'tax_rate' => $taxRate,
            'tax' => $tax,
            'total' => round($afterDiscount + $tax, 2),
        ];
    }

    private function refreshStatus(Document $invoice): void
    {
        $invoice->status = match (true) {
            $invoice->paid >= $invoice->total => 'paid',
            $invoice->paid > 0 => 'partial',
            default => 'unpaid',
        };
        $invoice->save();
    }

    /** Next bill number for a prefix, e.g. INV-00001. Safe with several users at once. */
    public function nextNumber(string $prefix): string
    {
        DB::table('sequences')->insertOrIgnore(['prefix' => $prefix, 'last_number' => 0]);

        $row = DB::table('sequences')->where('prefix', $prefix)->lockForUpdate()->first();
        $next = $row->last_number + 1;

        // A sync or restore can leave the counter behind the numbers already used; never hand one out twice.
        $table = $prefix === 'GRN' ? 'stock_receipts' : 'documents';

        while (DB::table($table)->where('number', sprintf('%s-%05d', $prefix, $next))->exists()) {
            $next++;
        }

        DB::table('sequences')->where('prefix', $prefix)->update(['last_number' => $next]);

        return sprintf('%s-%05d', $prefix, $next);
    }

    private function lock(Document $document): Document
    {
        return Document::query()->lockForUpdate()->findOrFail($document->id);
    }

    private function fail(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
