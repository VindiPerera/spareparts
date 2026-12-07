<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Product;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MobileQuotationApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    /** @return array<string, mixed> */
    private function payload(): array
    {
        $customer = Customer::create(['name' => 'Kamal']);
        $product = Product::create(['type' => 'product', 'name' => 'Oil filter', 'unit_price' => 500]);

        return [
            'customer_id' => $customer->id,
            'date' => '2026-12-07',
            'tax_rate' => 0,
            'items' => [[
                'product_id' => $product->id, 'kind' => 'product', 'description' => 'Oil filter',
                'quantity' => 2, 'unit_price' => 500,
            ]],
        ];
    }

    public function test_login_returns_token_for_sales_user(): void
    {
        $response = $this->postJson('/api/v1/login', ['email' => 'sales@workshop.local', 'password' => 'password123']);

        $response->assertOk()->assertJsonStructure(['token', 'user' => ['id', 'name', 'role']]);
    }

    public function test_login_rejects_wrong_password_and_other_portal_users(): void
    {
        $this->postJson('/api/v1/login', ['email' => 'sales@workshop.local', 'password' => 'nope'])
            ->assertUnprocessable();
        $this->postJson('/api/v1/login', ['email' => 'repair@workshop.local', 'password' => 'password123'])
            ->assertUnprocessable();
    }

    public function test_quotations_require_a_token(): void
    {
        $this->getJson('/api/v1/quotations')->assertUnauthorized();
    }

    public function test_repair_user_token_cannot_open_quotations(): void
    {
        Sanctum::actingAs(User::where('role', 'repair')->first());

        $this->getJson('/api/v1/quotations')->assertForbidden();
    }

    public function test_sales_user_can_create_list_update_and_convert_a_quotation(): void
    {
        Sanctum::actingAs(User::where('role', 'sales')->first());

        $id = $this->postJson('/api/v1/quotations', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.total', 1000)
            ->assertJsonPath('data.status', 'draft')
            ->json('data.id');

        $this->getJson('/api/v1/quotations')->assertOk()->assertJsonCount(1, 'data');

        $update = $this->payload();
        $update['items'][0]['quantity'] = 3;
        $this->putJson("/api/v1/quotations/$id", $update)->assertOk()->assertJsonPath('data.total', 1500);

        $this->postJson("/api/v1/quotations/$id/status", ['status' => 'accepted'])->assertOk();
        $this->postJson("/api/v1/quotations/$id/convert")->assertCreated()->assertJsonStructure(['invoice' => ['id', 'number']]);

        $this->deleteJson("/api/v1/quotations/$id")->assertUnprocessable();
    }

    public function test_quotation_needs_at_least_one_line(): void
    {
        Sanctum::actingAs(User::where('role', 'sales')->first());

        $this->postJson('/api/v1/quotations', [...$this->payload(), 'items' => []])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('items');
    }

    public function test_invoice_can_be_created_paid_and_voided(): void
    {
        Sanctum::actingAs(User::where('role', 'sales')->first());

        $id = $this->postJson('/api/v1/invoices', $this->payload())->assertCreated()
            ->assertJsonPath('data.type', 'invoice')->assertJsonPath('data.status', 'unpaid')->json('data.id');

        $this->postJson("/api/v1/invoices/$id/payments", ['amount' => 5000, 'method' => 'cash'])->assertUnprocessable();
        $this->postJson("/api/v1/invoices/$id/payments", ['amount' => 400, 'method' => 'cash'])
            ->assertOk()->assertJsonPath('data.balance', 600)->assertJsonCount(1, 'data.payments');
        $this->postJson("/api/v1/invoices/$id/void")->assertOk()->assertJsonPath('data.status', 'void');
        $this->getJson('/api/v1/invoices')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_quotation_id_is_not_found_as_an_invoice(): void
    {
        Sanctum::actingAs(User::where('role', 'sales')->first());

        $id = $this->postJson('/api/v1/quotations', $this->payload())->json('data.id');

        $this->getJson("/api/v1/invoices/$id")->assertNotFound();
    }

    public function test_customers_can_be_added_searched_and_only_unused_ones_deleted(): void
    {
        Sanctum::actingAs(User::where('role', 'sales')->first());

        $id = $this->postJson('/api/v1/customers', ['name' => 'Nimal', 'phone' => '0771234567'])->assertCreated()->json('data.id');
        $this->getJson('/api/v1/customers?search=0771')->assertOk()->assertJsonPath('data.0.name', 'Nimal');
        $this->postJson('/api/v1/customers', [])->assertUnprocessable();

        $this->deleteJson("/api/v1/customers/$id")->assertOk();

        $payload = $this->payload();
        $this->postJson('/api/v1/quotations', $payload)->assertCreated();
        $this->deleteJson('/api/v1/customers/'.$payload['customer_id'])->assertUnprocessable();
    }

    public function test_pdf_link_is_signed_and_opens_without_a_token(): void
    {
        $user = User::where('role', 'sales')->first();
        Sanctum::actingAs($user);
        $id = $this->postJson('/api/v1/quotations', $this->payload())->json('data.id');

        $url = $this->getJson("/api/v1/documents/$id/pdf-link")->assertOk()->json('url');

        $this->app['auth']->forgetGuards();
        $this->get($url)->assertOk()->assertHeader('content-type', 'application/pdf');
        $this->get("/api/v1/documents/$id/pdf")->assertForbidden();
    }

    public function test_dashboard_and_report_load(): void
    {
        Sanctum::actingAs(User::where('role', 'sales')->first());

        $this->getJson('/api/v1/dashboard')->assertOk()->assertJsonStructure(['today', 'month', 'outstanding', 'open_quotations', 'recent']);
        $this->getJson('/api/v1/report')->assertOk()->assertJsonStructure(['summary', 'bills']);
    }

    public function test_items_are_read_only(): void
    {
        Sanctum::actingAs(User::where('role', 'sales')->first());

        $this->getJson('/api/v1/items')->assertOk();
        $this->postJson('/api/v1/items', ['type' => 'product', 'name' => 'X', 'unit_price' => 1])->assertStatus(405);
    }

    public function test_snapshot_has_everything_the_app_keeps_offline(): void
    {
        Sanctum::actingAs(User::where('role', 'sales')->first());
        $this->postJson('/api/v1/quotations', $this->payload())->assertCreated();

        $this->getJson('/api/v1/snapshot')->assertOk()
            ->assertJsonStructure(['synced_at', 'customers', 'items', 'quotations' => [['id', 'items', 'customer']], 'invoices', 'dashboard' => ['today'], 'defaults' => ['date']]);
    }

    public function test_a_repeated_change_with_the_same_op_id_is_carried_out_once(): void
    {
        Sanctum::actingAs(User::where('role', 'sales')->first());
        $id = $this->postJson('/api/v1/invoices', $this->payload())->json('data.id');
        $headers = ['X-Op-Id' => 'op-1'];

        $this->postJson("/api/v1/invoices/$id/payments", ['amount' => 100, 'method' => 'cash'], $headers)->assertOk();
        $this->postJson("/api/v1/invoices/$id/payments", ['amount' => 100, 'method' => 'cash'], $headers)
            ->assertOk()->assertHeader('X-Idempotent-Replay', '1');

        $this->getJson("/api/v1/invoices/$id")->assertJsonCount(1, 'data.payments')->assertJsonPath('data.paid', 100);
    }
}
