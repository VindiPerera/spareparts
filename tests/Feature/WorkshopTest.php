<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Document;
use App\Models\Product;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class WorkshopTest extends TestCase
{
    use RefreshDatabase;

    private Customer $customer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->seed(DatabaseSeeder::class);
        $this->customer = Customer::create(['name' => 'Test Customer', 'vehicle_no' => 'ABC-1234']);
    }

    private function user(string $role): User
    {
        return User::where('role', $role)->firstOrFail();
    }

    private function payload(string $type, array $extra = []): array
    {
        $item = Product::where('type', $type)->firstOrFail();

        return [
            'customer_id' => $this->customer->id,
            'date' => now()->toDateString(),
            'discount' => 100,
            'tax_rate' => 10,
            'items' => [[
                'product_id' => $item->id, 'kind' => $type, 'description' => $item->name,
                'quantity' => 2, 'unit_price' => 1000,
            ]],
            ...$extra,
        ];
    }

    public function test_each_portal_has_its_own_login_and_access(): void
    {
        $this->get('/')->assertOk();

        foreach (['sales', 'repair', 'spares', 'admin'] as $area) {
            $this->get("/$area")->assertRedirect("/$area/login");
            $this->get("/$area/login")->assertOk();
        }

        $this->post('/repair/login', ['email' => 'sales@workshop.local', 'password' => 'password123'])
            ->assertSessionHasErrors('email');
        $this->assertGuest();

        $this->post('/sales/login', ['email' => 'sales@workshop.local', 'password' => 'password123'])
            ->assertRedirect('/sales');
        $this->get('/sales')->assertOk();
        $this->get('/repair')->assertForbidden();
        $this->get('/spares/pos')->assertForbidden();
        $this->get('/admin')->assertForbidden();
    }

    public function test_every_page_loads_for_the_admin(): void
    {
        $this->actingAs($this->user('admin'));

        foreach ([
            '/sales', '/sales/quotations', '/sales/quotations/create', '/sales/invoices', '/sales/invoices/create',
            '/sales/customers', '/sales/items', '/sales/reports',
            '/repair', '/repair/invoices', '/repair/invoices/create', '/repair/customers', '/repair/items', '/repair/reports',
            '/spares', '/spares/pos', '/spares/invoices', '/spares/items', '/spares/customers', '/spares/reports',
            '/admin', '/admin/users', '/admin/settings',
        ] as $url) {
            $this->get($url)->assertOk();
        }
    }

    public function test_quotation_converts_to_invoice_once_and_takes_payments(): void
    {
        $this->actingAs($this->user('sales'));

        $this->post('/sales/quotations', $this->payload('product'))->assertSessionHasNoErrors();
        $quotation = Document::firstOrFail();

        $this->assertSame('QT-00001', $quotation->number);
        $this->assertSame(2090.0, $quotation->total); // (2000 - 100) + 10%

        $this->post("/sales/quotations/{$quotation->id}/convert")->assertSessionHasNoErrors();
        $this->post("/sales/quotations/{$quotation->id}/convert")->assertSessionHasErrors('document');

        $invoice = Document::where('type', 'invoice')->sole();
        $this->assertSame('INV-00001', $invoice->number);
        $this->assertSame($quotation->id, $invoice->converted_from_id);
        $this->assertCount(1, $invoice->items);

        $payment = ['method' => 'cash', 'paid_on' => now()->toDateString()];
        $this->post("/sales/invoices/{$invoice->id}/payments", [...$payment, 'amount' => 5000])->assertSessionHasErrors('amount');
        $this->post("/sales/invoices/{$invoice->id}/payments", [...$payment, 'amount' => 1000]);
        $this->assertSame('partial', $invoice->fresh()->status);
        $this->post("/sales/invoices/{$invoice->id}/payments", [...$payment, 'amount' => 1090]);
        $this->assertSame('paid', $invoice->fresh()->status);

        $this->get("/sales/invoices/{$invoice->id}")->assertOk();
        $pdf = $this->get("/sales/invoices/{$invoice->id}/pdf?download=1")->assertOk();
        $this->assertStringStartsWith('%PDF', $pdf->getContent());
        $this->get("/sales/quotations/{$quotation->id}/pdf")->assertOk();
    }

    public function test_repair_invoice_has_labour_fees_and_never_touches_stock(): void
    {
        $this->actingAs($this->user('repair'));
        $stock = Product::where('type', 'spare')->sum('stock_qty');

        $this->post('/repair/invoices', $this->payload('labour', ['technician' => 'Nimal']))->assertSessionHasNoErrors();
        $bill = Document::sole();

        $this->assertSame('RP-00001', $bill->number);
        $this->assertSame('repair', $bill->portal);
        $this->assertEquals($stock, Product::where('type', 'spare')->sum('stock_qty'));
        $this->get("/repair/invoices/{$bill->id}/pdf")->assertOk();

        // Spare parts cannot go on a repair bill.
        $this->post('/repair/invoices', $this->payload('spare'))->assertSessionHasErrors('items.0.kind');

        $this->put("/repair/invoices/{$bill->id}", $this->payload('labour', ['discount' => 0]))->assertSessionHasNoErrors();
        $this->assertSame(2200.0, $bill->fresh()->total);

        // Another portal cannot open the repair bill.
        $this->actingAs($this->user('sales'))->get("/sales/invoices/{$bill->id}")->assertNotFound();
    }

    public function test_pos_sale_moves_stock_and_void_returns_it(): void
    {
        $this->actingAs($this->user('spares'));
        $part = Product::where('sku', 'SP-VALVE')->firstOrFail();
        $sale = fn (array $extra = []) => [
            'method' => 'cash', 'tendered' => 1000,
            'items' => [['product_id' => $part->id, 'quantity' => 3, 'unit_price' => 250]],
            ...$extra,
        ];

        $this->post('/spares/pos', $sale())->assertSessionHasNoErrors();
        $bill = Document::sole();

        $this->assertSame('SP-00001', $bill->number);
        $this->assertSame('paid', $bill->status);
        $this->assertSame(750.0, $bill->paid);
        $this->assertSame(47.0, $part->fresh()->stock_qty);
        $this->get("/spares/invoices/{$bill->id}/pdf?format=receipt")->assertOk();

        // Walk-in customers cannot buy on credit, and nothing is saved.
        $this->post('/spares/pos', $sale(['tendered' => 10]))->assertSessionHasErrors('tendered');
        // Cannot sell more than the stock.
        $this->post('/spares/pos', $sale(['tendered' => 999999, 'items' => [['product_id' => $part->id, 'quantity' => 500, 'unit_price' => 250]]]))
            ->assertSessionHasErrors('items');
        $this->assertSame(1, Document::count());
        $this->assertSame(47.0, $part->fresh()->stock_qty);

        $this->post("/spares/invoices/{$bill->id}/void")->assertSessionHasNoErrors();
        $this->assertSame(50.0, $part->fresh()->stock_qty);
        $this->post("/spares/invoices/{$bill->id}/void")->assertSessionHasErrors('document');
        $this->assertSame(50.0, $part->fresh()->stock_qty);
    }

    public function test_admin_manages_users_and_logo(): void
    {
        $this->actingAs($this->user('admin'));

        $this->post('/admin/users', [
            'name' => 'Counter', 'email' => 'counter@workshop.local', 'role' => 'spares',
            'password' => 'password123', 'is_active' => true,
        ])->assertSessionHasNoErrors();
        $this->assertTrue(User::where('email', 'counter@workshop.local')->exists());

        $this->post('/admin/settings', [
            'business_name' => 'My Tyres', 'currency' => 'Rs.', 'tax_label' => 'VAT', 'tax_rate' => 0,
            'quotation_validity_days' => 7, 'logo' => UploadedFile::fake()->image('logo.png', 200, 80),
        ])->assertSessionHasNoErrors();

        $logo = \App\Models\Setting::allValues()['logo'];
        $this->assertFileExists(public_path("uploads/$logo"));

        $this->post('/sales/invoices', $this->payload('service'))->assertSessionHasNoErrors();
        $this->get('/sales/invoices/'.Document::sole()->id.'/pdf')->assertOk();

        @unlink(public_path("uploads/$logo"));
    }
}
