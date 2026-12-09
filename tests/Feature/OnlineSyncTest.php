<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Document;
use App\Models\User;
use App\Services\OnlineSync;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Tests\TestCase;

class OnlineSyncTest extends TestCase
{
    use RefreshDatabase;

    private const KEY = 'test-sync-key-0123456789-0123456789';

    private ?string $saved = null;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->seed(DatabaseSeeder::class);

        $path = storage_path('app/online-sync.json');
        $this->saved = File::exists($path) ? File::get($path) : null;
        File::delete($path);
        app(OnlineSync::class)->save(['url' => 'https://shop.example', 'key' => self::KEY]);
    }

    protected function tearDown(): void
    {
        $path = storage_path('app/online-sync.json');
        $this->saved === null ? File::delete($path) : File::put($path, $this->saved);
        parent::tearDown();
    }

    private function changePasswords(): void
    {
        User::query()->get()->each->update(['password' => 'a-much-better-secret']);
    }

    private function website(int $bills = 0): void
    {
        $tables = collect(OnlineSync::TABLES)->mapWithKeys(fn ($table) => [$table => Schema::getColumnListing($table)]);

        Http::fake([
            'https://shop.example/api/sync' => Http::response(['tables' => $tables, 'bills' => $bills]),
            '*' => Http::response(['ok' => true]),
        ]);
    }

    public function test_starter_passwords_are_never_sent(): void
    {
        $this->website();

        try {
            app(OnlineSync::class)->push();
            $this->fail('The sync should have been refused.');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('starter password', $e->getMessage());
        }

        Http::assertNothingSent();
    }

    public function test_sidebar_sync_button_works_for_a_non_admin_user_and_needs_sign_in(): void
    {
        $this->post('/sync-now')->assertRedirect();
        Http::assertNothingSent();

        $this->changePasswords();
        $this->website();

        $this->actingAs(User::where('email', 'sales@workshop.local')->firstOrFail())
            ->post('/sync-now')
            ->assertSessionHas('success');

        Http::assertSent(fn (Request $request) => str_ends_with($request->url(), '/apply'));
    }

    public function test_data_is_uploaded_with_the_key_and_then_applied(): void
    {
        $this->changePasswords();
        $this->website();

        $counts = app(OnlineSync::class)->push();

        $this->assertSame(4, $counts['users']);
        Http::assertSent(fn (Request $request) => $request->hasHeader('X-Sync-Key', self::KEY)
            && str_ends_with($request->url(), '/parts/0')
            && json_decode(gzdecode($request->body()), true)['table'] === 'users');
        Http::assertSent(fn (Request $request) => str_ends_with($request->url(), '/apply') && $request['counts']['users'] === 4);
    }

    public function test_nothing_is_uploaded_when_online_has_more_bills(): void
    {
        $this->changePasswords();
        $this->website(bills: 5);

        try {
            app(OnlineSync::class)->push();
            $this->fail('The sync should have been refused.');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('Nothing was changed', $e->getMessage());
        }

        Http::assertSentCount(1);
    }

    public function test_online_quotations_are_pulled_before_this_computer_is_sent(): void
    {
        $this->changePasswords();
        $customer = Customer::create(['name' => 'Kamal']);
        $tables = collect(OnlineSync::TABLES)->mapWithKeys(fn ($table) => [$table => Schema::getColumnListing($table)]);

        Http::fake([
            'https://shop.example/api/sync' => Http::response(['tables' => $tables, 'bills' => 0]),
            'https://shop.example/api/sync/changes' => Http::response(['customers' => [], 'documents' => [[
                'uuid' => 'aaaaaaaa-0000-4000-8000-000000000001', 'number' => 'QT-00001', 'portal' => 'sales',
                'type' => 'quotation', 'status' => 'draft', 'date' => '2026-12-07', 'due_date' => null,
                'vehicle_no' => null, 'vehicle_model' => null, 'mileage' => null, 'technician' => null,
                'notes' => null, 'subtotal' => 100, 'discount' => 0, 'discount_percent' => 0,
                'discount_percent_amount' => 0, 'tax_rate' => 0, 'tax' => 0, 'total' => 100, 'paid' => 0,
                'customer_uuid' => $customer->uuid, 'converted_from_uuid' => null, 'user_email' => null,
                'items' => [['product_id' => null, 'kind' => 'product', 'description' => 'Filter', 'quantity' => 1, 'unit_price' => 100, 'total' => 100]],
                'payments' => [],
            ]], 'deletions' => []]),
            '*' => Http::response(['ok' => true]),
        ]);

        $result = app(OnlineSync::class)->sync();

        $this->assertSame(1, $result['pulled']['documents']);
        $this->assertSame(1, $result['pushed']['documents']);
        $this->assertNotNull(Document::firstWhere('uuid', 'aaaaaaaa-0000-4000-8000-000000000001'));
    }

    public function test_nothing_is_sent_when_the_pull_fails(): void
    {
        $this->changePasswords();
        $tables = collect(OnlineSync::TABLES)->mapWithKeys(fn ($table) => [$table => Schema::getColumnListing($table)]);

        Http::fake([
            'https://shop.example/api/sync' => Http::response(['tables' => $tables, 'bills' => 0]),
            'https://shop.example/api/sync/changes' => Http::response(['message' => 'Server error'], 500),
        ]);

        try {
            app(OnlineSync::class)->sync();
            $this->fail('The sync should have stopped.');
        } catch (RuntimeException) {
            Http::assertNotSent(fn (Request $request) => str_contains($request->url(), '/apply'));
        }
    }

    public function test_automatic_sync_runs_when_online_and_records_success(): void
    {
        $this->changePasswords();
        $this->website();

        $this->artisan('sync:online')->assertSuccessful();

        Http::assertSent(fn (Request $request) => str_ends_with($request->url(), '/apply'));
        $this->assertSame('automatic sync', app(OnlineSync::class)->details()['last_sync']['by']);
    }

    public function test_automatic_sync_without_internet_just_records_it_and_changes_nothing(): void
    {
        $this->changePasswords();
        Http::fake(fn () => throw new ConnectionException('offline'));

        $this->artisan('sync:online')->assertSuccessful();

        $this->assertStringContainsString('No internet', app(OnlineSync::class)->details()['last_error']['message']);
    }

    public function test_automatic_sync_does_nothing_when_switched_off(): void
    {
        $this->changePasswords();
        $this->website();
        app(OnlineSync::class)->save(['url' => 'https://shop.example', 'key' => '', 'auto' => false]);

        $this->artisan('sync:online')->assertSuccessful();

        Http::assertNothingSent();
    }

    public function test_the_key_is_stored_encrypted_and_never_shown(): void
    {
        $this->assertStringNotContainsString(self::KEY, File::get(storage_path('app/online-sync.json')));

        $this->actingAs(User::where('role', 'admin')->first())->get('/admin/sync')->assertOk()->assertDontSee(self::KEY);
        $this->actingAs(User::where('role', 'spares')->first())->get('/admin/sync')->assertForbidden();
    }
}
