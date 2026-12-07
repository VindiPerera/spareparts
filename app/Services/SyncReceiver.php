<?php

namespace App\Services;

use App\Models\Customer;
use App\Models\Document;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

/**
 * Receives the one-way sync from the shop computer: the data held here is replaced.
 * The upload arrives in small compressed parts, so ordinary web server size limits are enough.
 */
class SyncReceiver
{
    /** Business tables. Sessions, cache, jobs and migrations belong to each installation. */
    public const TABLES = [
        'users', 'settings', 'customers', 'products', 'sequences', 'documents', 'document_items',
        'payments', 'stock_receipts', 'stock_receipt_items', 'stock_movements', 'employees', 'payslips',
    ];

    /** These name image files that exist only on one computer, so each side keeps its own. */
    private const LOCAL_SETTINGS = ['logo', 'header_image'];

    private const MAX_PART_BYTES = 8 * 1024 * 1024;

    public function status(): array
    {
        return [
            'tables' => collect(self::TABLES)->mapWithKeys(fn ($table) => [$table => Schema::getColumnListing($table)]),
            'bills' => DB::table('documents')->count(),
        ];
    }

    /**
     * What was changed online since the shop computer last synced: sales quotations and invoices
     * (with their lines and payments), the customers they use, and deletions. Rows refer to each
     * other by uuid, because row numbers differ between the two computers.
     *
     * @return array{customers: list<array>, documents: list<array>, deletions: list<array>}
     */
    public function changes(): array
    {
        $documents = Document::query()
            ->where('portal', 'sales')
            ->where('changed_online', true)
            ->with(['items', 'payments', 'customer:id,uuid', 'source:id,uuid', 'user:id,email'])
            ->orderBy('id')
            ->limit(1000)
            ->get();

        $customers = Customer::query()
            ->where('changed_online', true)
            ->orWhereIn('id', $documents->pluck('customer_id')->filter())
            ->orderBy('id')
            ->get();

        return [
            'customers' => $customers->map(fn (Customer $customer) => $customer->makeHidden(['id', 'changed_online'])->toArray())->all(),
            'documents' => $documents->map(fn (Document $document) => [
                ...$document->makeHidden([
                    'id', 'customer_id', 'user_id', 'converted_from_id', 'changed_online', 'balance',
                    'customer', 'source', 'user', 'items', 'payments',
                ])->toArray(),
                'customer_uuid' => $document->customer?->uuid,
                'converted_from_uuid' => $document->source?->uuid,
                'user_email' => $document->user?->email,
                'items' => $document->items->map->only([
                    'product_id', 'kind', 'description', 'technician', 'quantity', 'unit_price', 'total',
                ])->all(),
                'payments' => $document->payments->map->only(['amount', 'method', 'paid_on', 'reference'])->all(),
            ])->all(),
            'deletions' => DB::table('sync_deletions')->get(['table', 'uuid'])->map(fn ($row) => (array) $row)->all(),
        ];
    }

    public function store(string $upload, int $number, string $compressed): void
    {
        $this->forgetOldUploads();
        File::ensureDirectoryExists($this->folder($upload));
        File::put($this->folder($upload)."/$number.gz", $compressed);
    }

    /**
     * Replaces the data with a completed upload. All or nothing.
     *
     * @param  array<string, int>  $counts  rows the sender uploaded for each table
     */
    public function apply(string $upload, int $parts, array $counts, bool $allowFewerBills): void
    {
        try {
            $this->verify($upload, $parts, $counts);

            $here = DB::table('documents')->count();

            if ($here > $counts['documents'] && ! $allowFewerBills) {
                throw new RuntimeException("The online system has $here bills and quotations but the shop computer sent only {$counts['documents']}. Nothing was changed. If the shop computer is correct, tick \"Replace even if online has more\" and sync again.");
            }

            Schema::disableForeignKeyConstraints();

            try {
                DB::transaction(function () use ($upload, $parts) {
                    foreach (self::TABLES as $table) {
                        $query = DB::table($table);

                        if ($table === 'settings') {
                            $query->whereNotIn('key', self::LOCAL_SETTINGS);
                        }

                        $query->delete();
                    }

                    foreach ($this->parts($upload, $parts) as $part) {
                        foreach (array_chunk($part['rows'], 200) as $rows) {
                            DB::table($part['table'])->insert($rows);
                        }
                    }

                    // The shop computer has already pulled everything changed online.
                    DB::table('customers')->update(['changed_online' => false]);
                    DB::table('documents')->update(['changed_online' => false]);
                    DB::table('sync_deletions')->delete();

                    // User numbers may now belong to other people, so everyone signs in again.
                    if (Schema::hasTable('sessions')) {
                        DB::table('sessions')->delete();
                    }
                });
            } finally {
                Schema::enableForeignKeyConstraints();
            }
        } finally {
            File::deleteDirectory($this->folder($upload));
        }
    }

    /** Checks the whole upload before anything is deleted. */
    private function verify(string $upload, int $parts, array $counts): void
    {
        if (array_diff(self::TABLES, array_keys($counts)) || array_diff(array_keys($counts), self::TABLES)) {
            throw new RuntimeException('The shop computer and the online system have different versions.');
        }

        $received = array_fill_keys(self::TABLES, 0);
        $columns = $this->status()['tables'];
        $canAdminister = false;

        foreach ($this->parts($upload, $parts) as $part) {
            $table = $part['table'];

            foreach ($part['rows'] as $row) {
                if (! is_array($row) || array_diff(array_keys($row), $columns[$table])) {
                    throw new RuntimeException("The online \"$table\" table does not match the shop computer. Update the online system first.");
                }

                if ($table === 'settings' && in_array($row['key'] ?? null, self::LOCAL_SETTINGS, true)) {
                    throw new RuntimeException('Image settings cannot be synced.');
                }

                if ($table === 'users' && ($row['is_active'] ?? false)) {
                    // This system is public, so the published starter password is never accepted.
                    if (Hash::check('password123', (string) ($row['password'] ?? ''))) {
                        throw new RuntimeException('Change the starter password before syncing: '.($row['email'] ?? 'a user').'.');
                    }

                    $canAdminister = $canAdminister || ($row['role'] ?? null) === 'admin';
                }
            }

            $received[$table] += count($part['rows']);
        }

        foreach (self::TABLES as $table) {
            if ($received[$table] !== (int) $counts[$table]) {
                throw new RuntimeException('The upload is incomplete. Please sync again.');
            }
        }

        if (! $canAdminister) {
            throw new RuntimeException('The upload has no active administrator, so nobody could sign in afterwards.');
        }
    }

    /** @return iterable<array{table: string, rows: array}> */
    private function parts(string $upload, int $parts): iterable
    {
        for ($number = 0; $number < $parts; $number++) {
            $file = $this->folder($upload)."/$number.gz";
            $json = File::exists($file) ? @gzdecode(File::get($file), self::MAX_PART_BYTES) : false;
            $part = $json === false ? null : json_decode($json, true);

            if (! is_array($part) || ! in_array($part['table'] ?? null, self::TABLES, true) || ! is_array($part['rows'] ?? null)) {
                throw new RuntimeException('The upload is incomplete or damaged. Please sync again.');
            }

            yield $part;
        }
    }

    private function folder(string $upload): string
    {
        return storage_path("app/sync/$upload");
    }

    private function forgetOldUploads(): void
    {
        foreach (File::glob(storage_path('app/sync/*'), GLOB_ONLYDIR) as $folder) {
            if (File::lastModified($folder) < now()->subDay()->getTimestamp()) {
                File::deleteDirectory($folder);
            }
        }
    }
}
