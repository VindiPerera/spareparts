<?php

namespace App\Services;

use App\Models\Customer;
use App\Models\Document;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Runs on the shop computer: merges what was changed online (see SyncReceiver::changes) into the
 * local data before the shop pushes its own. Matching is by uuid; the most recently edited copy wins.
 */
class SyncMerger
{
    public function __construct(private BillingService $billing) {}

    /**
     * @param  array{customers?: list<array>, documents?: list<array>, deletions?: list<array>}  $changes
     * @return array{customers: int, documents: int, deleted: int}
     */
    public function merge(array $changes): array
    {
        return DB::transaction(function () use ($changes) {
            $result = ['customers' => 0, 'documents' => 0, 'deleted' => 0];

            foreach ($changes['customers'] ?? [] as $row) {
                $result['customers'] += $this->mergeCustomer($row);
            }

            // Quotations first, so an invoice can find the quotation it came from.
            $documents = collect($changes['documents'] ?? [])->sortBy(fn ($row) => $row['type'] === 'quotation' ? 0 : 1);

            foreach ($documents as $row) {
                $result['documents'] += $this->mergeDocument($row);
            }

            foreach ($changes['deletions'] ?? [] as $row) {
                $result['deleted'] += $this->applyDeletion($row);
            }

            return $result;
        });
    }

    private function mergeCustomer(array $row): int
    {
        $customer = Customer::firstWhere('uuid', $row['uuid']) ?? new Customer(['name' => '']);

        if ($customer->exists && $this->isNewer($customer, $row)) {
            return 0;
        }

        $customer->forceFill(collect($row)->only(['uuid', 'name', 'phone', 'email', 'address', 'vehicle_no', 'notes'])->all())->save();

        return 1;
    }

    private function mergeDocument(array $row): int
    {
        $document = Document::firstWhere('uuid', $row['uuid']);

        if ($document && $this->isNewer($document, $row)) {
            return 0;
        }

        $customerId = Customer::where('uuid', $row['customer_uuid'])->value('id');

        if (! $customerId) {
            return 0;
        }

        $attributes = collect($row)->only([
            'uuid', 'portal', 'type', 'status', 'date', 'due_date', 'vehicle_no', 'vehicle_model', 'mileage',
            'technician', 'notes', 'subtotal', 'discount', 'discount_percent', 'discount_percent_amount',
            'tax_rate', 'tax', 'total', 'paid',
        ])->all();

        $attributes['customer_id'] = $customerId;
        $attributes['converted_from_id'] = $row['converted_from_uuid']
            ? Document::where('uuid', $row['converted_from_uuid'])->value('id')
            : null;

        // A quotation can become only one invoice. If it was converted here too, keep this one.
        if (! $document && $attributes['converted_from_id']
            && Document::where('converted_from_id', $attributes['converted_from_id'])->exists()) {
            return 0;
        }

        if (! $document) {
            $document = new Document;
            $attributes['user_id'] = User::where('email', $row['user_email'])->value('id')
                ?? User::where('role', 'admin')->value('id');
            $attributes['number'] = $this->availableNumber($row);
        }

        $document->forceFill($attributes)->save();

        $document->items()->delete();
        $document->items()->createMany(collect($row['items'])->map(fn ($item) => [
            ...$item,
            'product_id' => Product::whereKey($item['product_id'])->exists() ? $item['product_id'] : null,
        ])->all());

        $document->payments()->delete();
        $document->payments()->createMany($row['payments']);

        return 1;
    }

    /** Keeps the number it was given online, unless another bill here already uses it. */
    private function availableNumber(array $row): string
    {
        if (! Document::where('number', $row['number'])->exists()) {
            return $row['number'];
        }

        return $this->billing->nextNumber(config("portals.{$row['portal']}.prefixes.{$row['type']}"));
    }

    private function applyDeletion(array $row): int
    {
        $model = match ($row['table']) {
            'documents' => Document::class,
            'customers' => Customer::class,
            default => null,
        };

        $record = $model ? $model::firstWhere('uuid', $row['uuid']) : null;

        if (! $record || $record instanceof Document && $record->status === 'converted'
            || $record instanceof Customer && $record->documents()->exists()) {
            return 0;
        }

        $record->delete();

        return 1;
    }

    /** True when the copy here was edited after the incoming one. */
    private function isNewer(Customer|Document $local, array $row): bool
    {
        return isset($row['updated_at']) && $local->updated_at->greaterThan($row['updated_at']);
    }
}
