<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

/**
 * Two-way sync with the online system, over HTTPS. First what was changed online (quotations made
 * on phones, with their customers) is merged into this computer; then this computer's data
 * replaces the online data, so both sides end up the same. No database login is needed here:
 * only the sync key set on the server.
 */
class OnlineSync
{
    public function __construct(private SyncMerger $merger) {}

    public const DEFAULT_URL = 'https://evdiscover.jaan.lk';

    /** Business tables. Sessions, cache, jobs and migrations belong to each installation. */
    public const TABLES = [
        'users', 'settings', 'customers', 'products', 'sequences', 'documents', 'document_items',
        'payments', 'stock_receipts', 'stock_receipt_items', 'stock_movements', 'employees', 'payslips',
    ];

    /** These name image files that exist only on one computer, so each side keeps its own. */
    private const LOCAL_SETTINGS = ['logo', 'header_image'];

    /** Uncompressed size at which an upload part is closed. Web servers often refuse over 1 MB. */
    private const PART_BYTES = 500 * 1024;

    /** Website address and the result of the last sync, without the key itself. */
    public function details(): array
    {
        $stored = $this->stored();

        return [
            'url' => $stored['url'] ?? self::DEFAULT_URL,
            'has_key' => ! empty($stored['key']),
            'last_sync' => $stored['last_sync'] ?? null,
            'auto' => $stored['auto'] ?? true,
            'last_error' => $stored['last_error'] ?? null,
        ];
    }

    /** True when a website address and key are saved and automatic sync has not been switched off. */
    public function isAutomatic(): bool
    {
        $stored = $this->stored();

        return ! empty($stored['url']) && ! empty($stored['key']) && ($stored['auto'] ?? true);
    }

    /** Shown on the Sync page, so a problem with the automatic sync is never silent. */
    public function recordFailure(string $message): void
    {
        $this->write([...$this->stored(), 'last_error' => ['at' => now()->format('Y-m-d H:i'), 'message' => $message]]);
    }

    /** An empty key keeps the saved one. */
    public function save(array $data): void
    {
        $stored = $this->stored();
        $key = trim((string) ($data['key'] ?? ''));

        $this->write([
            'url' => rtrim($data['url'], '/'),
            'key' => $key === '' ? ($stored['key'] ?? '') : Crypt::encryptString($key),
            'last_sync' => $stored['last_sync'] ?? null,
            'auto' => (bool) ($data['auto'] ?? $stored['auto'] ?? true),
        ]);
    }

    /**
     * Asks the website what it holds, and fails with a readable message if it cannot take our data.
     *
     * @return array{tables: array<string, list<string>>, bills: int}
     */
    public function check(): array
    {
        $status = $this->read($this->send(fn (PendingRequest $http) => $http->get('sync')));

        foreach (self::TABLES as $table) {
            $missing = isset($status['tables'][$table])
                ? array_diff(Schema::getColumnListing($table), $status['tables'][$table])
                : [$table];

            if ($missing) {
                throw new RuntimeException("The online \"$table\" table does not match this computer. Update the online system first.");
            }
        }

        return $status;
    }

    /**
     * Pulls online changes into this computer, then pushes. If the pull fails nothing is pushed,
     * so quotations made online are never wiped.
     *
     * @return array{pushed: array<string, int>, pulled: array{customers: int, documents: int, deleted: int}}
     */
    public function sync(bool $allowFewerBills = false): array
    {
        $this->check();
        $pulled = $this->pull();

        return ['pushed' => $this->push($allowFewerBills), 'pulled' => $pulled];
    }

    /**
     * Merges what was changed online into this computer.
     *
     * @return array{customers: int, documents: int, deleted: int}
     */
    public function pull(): array
    {
        return $this->merger->merge($this->read($this->send(fn (PendingRequest $http) => $http->get('sync/changes'))));
    }

    /**
     * Replaces the online data with this computer's data. All or nothing: on any error the
     * online data is left as it was.
     *
     * @return array<string, int> rows sent per table
     */
    public function push(bool $allowFewerBills = false): array
    {
        $this->refuseStarterPasswords();
        $status = $this->check();

        // One transaction, so a sale made while reading cannot leave the copy half updated.
        [$parts, $counts] = DB::transaction(fn () => $this->pack());

        $there = (int) $status['bills'];

        // Protects the online copy if this computer was reinstalled or lost data.
        if ($there > $counts['documents'] && ! $allowFewerBills) {
            throw new RuntimeException("The online system has $there bills and quotations but this computer has only {$counts['documents']}. Nothing was changed. If this computer is correct, tick \"Replace even if online has more\" and sync again.");
        }

        $upload = bin2hex(random_bytes(16));

        foreach ($parts as $number => $part) {
            $this->read($this->send(fn (PendingRequest $http) => $http
                ->withBody($part, 'application/octet-stream')
                ->post("sync/$upload/parts/$number")));
        }

        $this->read($this->send(fn (PendingRequest $http) => $http->post("sync/$upload/apply", [
            'parts' => count($parts),
            'counts' => $counts,
            'allow_fewer' => $allowFewerBills,
        ])));

        return $counts;
    }

    /** @param  array{pushed: array<string, int>, pulled: array<string, int>}  $result */
    public function remember(array $result, string $by): void
    {
        $this->write([...$this->stored(), 'last_error' => null, 'last_sync' => [
            'at' => now()->format('Y-m-d H:i'),
            'by' => $by,
            'bills' => $result['pushed']['documents'],
            'rows' => array_sum($result['pushed']),
            'received' => $result['pulled']['documents'] + $result['pulled']['customers'],
        ]]);
    }

    /** @return array{0: list<string>, 1: array<string, int>} compressed parts, and rows per table */
    private function pack(): array
    {
        $parts = [];
        $counts = [];

        foreach (self::TABLES as $table) {
            $query = DB::table($table);

            if ($table === 'settings') {
                $query->whereNotIn('key', self::LOCAL_SETTINGS);
            }

            $order = match ($table) {
                'settings' => 'key',
                'sequences' => 'prefix',
                default => 'id',
            };

            $counts[$table] = 0;
            $rows = [];
            $size = 0;
            $close = function () use (&$parts, &$rows, &$size, $table) {
                if ($rows) {
                    $parts[] = gzencode('{"table":"'.$table.'","rows":['.implode(',', $rows).']}');
                    $rows = [];
                    $size = 0;
                }
            };

            foreach ($query->orderBy($order)->lazy(500) as $row) {
                $json = json_encode((array) $row, JSON_THROW_ON_ERROR);
                $rows[] = $json;
                $size += strlen($json);
                $counts[$table]++;

                if ($size >= self::PART_BYTES) {
                    $close();
                }
            }

            $close();
        }

        return [$parts, $counts];
    }

    private function send(callable $request): Response
    {
        $stored = $this->stored();

        if (empty($stored['url']) || empty($stored['key'])) {
            throw new RuntimeException('Save the website address and sync key first.');
        }

        // Windows 7 has outdated certificates, so the package carries a current list.
        $certificates = resource_path('certs/cacert.pem');

        $http = Http::baseUrl($stored['url'].'/api')
            ->withHeaders(['X-Sync-Key' => Crypt::decryptString($stored['key'])])
            ->acceptJson()
            ->connectTimeout(20)
            ->timeout(600)
            // A redirect must never carry the key somewhere else.
            ->withOptions(['allow_redirects' => false, 'verify' => File::exists($certificates) ? $certificates : true]);

        try {
            return $request($http);
        } catch (ConnectionException $e) {
            report($e);

            throw new RuntimeException('Could not reach the website. Check the internet connection and the address. ('.mb_strimwidth($e->getMessage(), 0, 200, '...').')');
        }
    }

    private function read(Response $response): array
    {
        if ($response->successful() && is_array($response->json())) {
            return $response->json();
        }

        throw new RuntimeException(match (true) {
            $response->status() === 401 => 'The sync key is not correct.',
            $response->status() === 413 => 'The website refused the upload because it is too large.',
            $response->status() === 429 => 'Too many attempts. Wait a minute and try again.',
            $response->redirect() => 'The website redirected the request. Check the address.',
            is_string($response->json('message')) && $response->json('message') !== '' => $response->json('message'),
            $response->status() === 404, $response->successful() => 'The website does not have sync yet. Ask for the online system to be updated.',
            default => "The website answered with error {$response->status()}.",
        });
    }

    /** The online system is public, so the published starter password must never reach it. */
    private function refuseStarterPasswords(): void
    {
        $weak = User::where('is_active', true)->get()
            ->filter(fn (User $user) => Hash::check('password123', $user->password))
            ->pluck('email');

        if ($weak->isNotEmpty()) {
            throw new RuntimeException('Change the starter password in Admin > Users before syncing: '.$weak->implode(', ').'.');
        }
    }

    private function path(): string
    {
        return storage_path('app/online-sync.json');
    }

    private function stored(): array
    {
        return File::exists($this->path()) ? (array) json_decode(File::get($this->path()), true) : [];
    }

    private function write(array $data): void
    {
        File::ensureDirectoryExists(dirname($this->path()));
        File::put($this->path(), json_encode($data, JSON_PRETTY_PRINT), true);
    }
}
