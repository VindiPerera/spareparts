<?php

namespace App\Services;

use App\Models\Document;
use App\Models\Payment;
use App\Models\Product;
use App\Models\StockMovement;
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
            $totals = $this->totals($lines, (float) ($data['discount'] ?? 0), (float) ($data['tax_rate'] ?? 0));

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
                    'notes', 'subtotal', 'discount', 'tax_rate', 'tax', 'total',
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
                        $this->moveStock($item->product_id, $item->quantity, 'Void '.$invoice->number, $user, $invoice);
                    }
                }
            }

            $invoice->update(['status' => 'void']);
        });
    }

    public function moveStock(int $productId, float $quantity, string $reason, User $user, ?Document $document = null): void
    {
        DB::transaction(function () use ($productId, $quantity, $reason, $user, $document) {
            $product = Product::query()->lockForUpdate()->findOrFail($productId);
            $newQty = round($product->stock_qty + $quantity, 2);

            if ($newQty < 0) {
                $this->fail('items', "Not enough stock for {$product->name}. Available: {$product->stock_qty}.");
            }

            $product->update(['stock_qty' => $newQty]);

            StockMovement::create([
                'product_id' => $product->id,
                'document_id' => $document?->id,
                'user_id' => $user->id,
                'quantity' => $quantity,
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
            $this->moveStock($productId, -$quantity, 'Sale '.$document->number, $user, $document);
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

    private function totals(array $lines, float $discount, float $taxRate): array
    {
        $subtotal = round(array_sum(array_column($lines, 'total')), 2);
        $discount = round($discount, 2);

        if ($discount > $subtotal) {
            $this->fail('discount', 'Discount cannot be more than the subtotal.');
        }

        $tax = round(($subtotal - $discount) * $taxRate / 100, 2);

        return [
            'subtotal' => $subtotal,
            'discount' => $discount,
            'tax_rate' => $taxRate,
            'tax' => $tax,
            'total' => round($subtotal - $discount + $tax, 2),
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
    private function nextNumber(string $prefix): string
    {
        DB::table('sequences')->insertOrIgnore(['prefix' => $prefix, 'last_number' => 0]);

        $row = DB::table('sequences')->where('prefix', $prefix)->lockForUpdate()->first();
        $next = $row->last_number + 1;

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
