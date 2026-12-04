<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Services\SyncReceiver;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class SyncApiTest extends TestCase
{
    use RefreshDatabase;

    private const KEY = 'test-sync-key-0123456789-0123456789';

    private string $upload = '0123456789abcdef0123456789abcdef';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        config(['services.sync.key' => self::KEY]);
        Customer::create(['name' => 'Old Online Customer']);
    }

    /** What the shop computer would send: this database with one different customer. */
    private function send(array $change = [], bool $allowFewer = false, string $password = 'a-good-password'): TestResponse
    {
        $tables = [];

        foreach (SyncReceiver::TABLES as $table) {
            $tables[$table] = DB::table($table)->get()->map(fn ($row) => (array) $row)->all();
        }

        $hash = Hash::make($password);
        $tables['users'] = array_map(fn ($user) => [...$user, 'password' => $hash], $tables['users']);
        $tables['customers'] = [[...$tables['customers'][0], 'name' => 'Shop Customer']];
        $tables = [...$tables, ...$change];

        $number = 0;
        $counts = [];

        foreach ($tables as $table => $rows) {
            $counts[$table] = count($rows);

            if ($rows) {
                $body = gzencode(json_encode(['table' => $table, 'rows' => $rows]));
                $this->call('POST', "/api/sync/{$this->upload}/parts/".$number++, server: ['HTTP_X_SYNC_KEY' => self::KEY], content: $body)->assertOk();
            }
        }

        return $this->withHeader('X-Sync-Key', self::KEY)->postJson("/api/sync/{$this->upload}/apply", [
            'parts' => $number, 'counts' => $counts, 'allow_fewer' => $allowFewer,
        ]);
    }

    private function customers(): array
    {
        return Customer::pluck('name')->all();
    }

    public function test_sync_needs_the_key_and_is_off_without_one(): void
    {
        $this->getJson('/api/sync')->assertUnauthorized();
        $this->withHeader('X-Sync-Key', 'wrong')->getJson('/api/sync')->assertUnauthorized();
        $this->withHeader('X-Sync-Key', self::KEY)->getJson('/api/sync')->assertOk()->assertJsonPath('bills', 0);

        config(['services.sync.key' => null]);
        $this->withHeader('X-Sync-Key', '')->getJson('/api/sync')->assertNotFound();
    }

    public function test_a_complete_upload_replaces_the_data(): void
    {
        $this->send()->assertOk();

        $this->assertSame(['Shop Customer'], $this->customers());
        $this->assertDirectoryDoesNotExist(storage_path("app/sync/{$this->upload}"));
    }

    public function test_starter_passwords_are_refused(): void
    {
        $this->send(password: 'password123')->assertUnprocessable();

        $this->assertSame(['Old Online Customer'], $this->customers());
    }

    public function test_an_upload_without_an_administrator_or_with_unknown_columns_changes_nothing(): void
    {
        $this->send(['users' => []])->assertUnprocessable();
        $this->send(['customers' => [['name' => 'X', 'surprise' => 1]]])->assertUnprocessable();

        $this->assertSame(['Old Online Customer'], $this->customers());
        $this->assertSame(4, DB::table('users')->count());
    }

    public function test_a_database_error_leaves_the_data_as_it_was(): void
    {
        $row = ['id' => 7, 'name' => 'Twice'];

        $this->send(['customers' => [$row, $row]])->assertUnprocessable();

        $this->assertSame(['Old Online Customer'], $this->customers());
    }

    public function test_more_bills_online_are_protected(): void
    {
        DB::table('documents')->insert(['number' => 'SP-1', 'portal' => 'spares', 'type' => 'invoice', 'status' => 'paid', 'date' => '2026-01-01']);

        $this->send(['documents' => []])->assertUnprocessable();
        $this->assertSame(1, DB::table('documents')->count());

        $this->send(['documents' => []], allowFewer: true)->assertOk();
        $this->assertSame(0, DB::table('documents')->count());
    }
}
