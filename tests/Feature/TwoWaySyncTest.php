<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Document;
use App\Models\User;
use App\Services\BillingService;
use App\Services\SyncMerger;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class TwoWaySyncTest extends TestCase
{
    use RefreshDatabase;

    private const KEY = 'test-sync-key-0123456789-0123456789';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        config(['services.sync.key' => self::KEY]);
    }

    private function makeQuotation(Customer $customer, float $price = 100): Document
    {
        return app(BillingService::class)->save('sales', 'quotation', [
            'customer_id' => $customer->id,
            'date' => '2026-12-07',
            'items' => [['kind' => 'product', 'description' => 'Filter', 'quantity' => 1, 'unit_price' => $price]],
        ], User::where('role', 'sales')->first());
    }

    private function changes(): array
    {
        return $this->withHeader('X-Sync-Key', self::KEY)->getJson('/api/sync/changes')->assertOk()->json();
    }

    public function test_changes_list_only_what_was_changed_online_with_uuids(): void
    {
        $customer = Customer::create(['name' => 'Old']);
        DB::table('customers')->update(['changed_online' => false]);
        $quotation = $this->makeQuotation($customer);

        $changes = $this->changes();

        $this->assertSame([$quotation->uuid], array_column($changes['documents'], 'uuid'));
        $this->assertSame($customer->uuid, $changes['documents'][0]['customer_uuid']);
        $this->assertSame([$customer->uuid], array_column($changes['customers'], 'uuid'));
        $this->assertCount(1, $changes['documents'][0]['items']);
    }

    public function test_changes_need_the_sync_key(): void
    {
        $this->getJson('/api/sync/changes')->assertUnauthorized();
    }

    public function test_deleting_online_is_listed_as_a_deletion(): void
    {
        $quotation = $this->makeQuotation(Customer::create(['name' => 'A']));
        $quotation->delete();

        $this->assertSame([['table' => 'documents', 'uuid' => $quotation->uuid]], $this->changes()['deletions']);
    }

    public function test_merge_adds_a_new_quotation_and_renumbers_a_clashing_number(): void
    {
        $customer = Customer::create(['name' => 'Kamal']);
        $online = $this->makeQuotation($customer);
        $payload = $this->changes();

        // The shop computer is a different database: same customer, but its own QT-00001 already exists.
        $shopQuotation = $online->fresh();
        $payload['documents'][0]['uuid'] = 'aaaaaaaa-0000-4000-8000-000000000001';
        $payload['documents'][0]['total'] = 250;

        $result = app(SyncMerger::class)->merge($payload);

        $merged = Document::firstWhere('uuid', 'aaaaaaaa-0000-4000-8000-000000000001');
        $this->assertSame(['customers' => 1, 'documents' => 1, 'deleted' => 0], $result);
        $this->assertNotSame($shopQuotation->number, $merged->number);
        $this->assertSame('quotation', $merged->type);
        $this->assertSame(1, $merged->items()->count());
        $this->assertSame($customer->id, $merged->customer_id);
    }

    public function test_merge_updates_an_existing_quotation_but_not_one_edited_later_here(): void
    {
        $customer = Customer::create(['name' => 'Kamal']);
        $quotation = $this->makeQuotation($customer);
        $payload = $this->changes();

        $payload['documents'][0]['status'] = 'accepted';
        $payload['documents'][0]['updated_at'] = now()->addMinute()->toIso8601String();
        app(SyncMerger::class)->merge($payload);
        $this->assertSame('accepted', $quotation->fresh()->status);

        $payload['documents'][0]['status'] = 'rejected';
        $payload['documents'][0]['updated_at'] = now()->subDay()->toIso8601String();
        app(SyncMerger::class)->merge($payload);
        $this->assertSame('accepted', $quotation->fresh()->status);
    }

    public function test_merge_deletes_online_deletions_but_keeps_converted_quotations(): void
    {
        $customer = Customer::create(['name' => 'Kamal']);
        $gone = $this->makeQuotation($customer);
        $kept = $this->makeQuotation($customer);
        $kept->update(['status' => 'converted']);

        $result = app(SyncMerger::class)->merge(['deletions' => [
            ['table' => 'documents', 'uuid' => $gone->uuid],
            ['table' => 'documents', 'uuid' => $kept->uuid],
        ]]);

        $this->assertSame(1, $result['deleted']);
        $this->assertNull(Document::find($gone->id));
        $this->assertNotNull(Document::find($kept->id));
    }
}
