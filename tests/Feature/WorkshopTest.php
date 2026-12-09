<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Document;
use App\Models\Product;
use App\Models\Setting;
use App\Models\StockMovement;
use App\Models\StockReceipt;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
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
            '/spares/sales-history', '/spares/sales-history?view=parts', '/spares/receiving', '/spares/receiving/create', '/spares/adjustments', '/spares/stock-settings',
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

    public function test_new_quotation_skips_numbers_already_used_when_the_counter_is_behind(): void
    {
        $this->actingAs($this->user('sales'));

        $this->post('/sales/quotations', $this->payload('product'))->assertSessionHasNoErrors();
        $this->post('/sales/quotations', $this->payload('product'))->assertSessionHasNoErrors();
        DB::table('sequences')->where('prefix', 'QT')->update(['last_number' => 1]);

        $this->post('/sales/quotations', $this->payload('product'))->assertSessionHasNoErrors();

        $this->assertSame(['QT-00001', 'QT-00002', 'QT-00003'], Document::orderBy('id')->pluck('number')->all());
    }

    public function test_percentage_discount_is_added_to_the_fixed_discount(): void
    {
        $this->actingAs($this->user('sales'));

        $this->post('/sales/quotations', $this->payload('product', ['discount_percent' => 10]))->assertSessionHasNoErrors();
        $quotation = Document::firstOrFail();

        // 2000 - 10% (200) - 100 = 1700, + 10% tax (170) = 1870
        $this->assertSame(10.0, $quotation->discount_percent);
        $this->assertSame(200.0, $quotation->discount_percent_amount);
        $this->assertSame(100.0, $quotation->discount);
        $this->assertSame(170.0, $quotation->tax);
        $this->assertSame(1870.0, $quotation->total);

        $this->get("/sales/quotations/{$quotation->id}/pdf")->assertOk();

        $this->post("/sales/quotations/{$quotation->id}/convert")->assertSessionHasNoErrors();
        $invoice = Document::where('type', 'invoice')->sole();
        $this->assertSame(200.0, $invoice->discount_percent_amount);
        $this->assertSame(1870.0, $invoice->total);

        $this->post('/sales/quotations', $this->payload('product', ['discount_percent' => 100]))
            ->assertSessionHasErrors('discount');
        $this->post('/sales/quotations', $this->payload('product', ['discount_percent' => 150]))
            ->assertSessionHasErrors('discount_percent');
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

    public function test_sales_history_filters_and_leaves_out_voided_bills(): void
    {
        $this->actingAs($this->user('spares'));
        $valve = Product::where('sku', 'SP-VALVE')->firstOrFail();
        $weight = Product::where('sku', 'SP-WEIGHT')->firstOrFail();

        foreach ([[$valve, 3, 250, 'cash'], [$weight, 2, 100, 'card'], [$valve, 1, 250, 'cash']] as [$part, $qty, $price, $method]) {
            $this->post('/spares/pos', [
                'method' => $method, 'tendered' => $qty * $price,
                'items' => [['product_id' => $part->id, 'quantity' => $qty, 'unit_price' => $price]],
            ])->assertSessionHasNoErrors();
        }

        $this->post('/spares/invoices/'.Document::latest('id')->first()->id.'/void');

        $history = fn (string $query) => $this->get("/spares/sales-history?$query")->assertOk();

        // All three bills are listed; the voided one is not counted.
        $history('')->assertInertia(fn ($page) => $page->component('Spares/SalesHistory')
            ->has('rows.data', 3)->where('totals.bills', 2)->where('totals.sales', 950));
        $history('method=card')->assertInertia(fn ($page) => $page->has('rows.data', 1)->where('totals.sales', 200));
        $history('search=SP-VALVE')->assertInertia(fn ($page) => $page->has('rows.data', 2)->where('totals.sales', 750));
        $history('view=parts&search=Valve')->assertInertia(fn ($page) => $page
            ->has('rows.data', 2)->where('totals.quantity', 3)->where('totals.amount', 750));
        $history('view=parts&search=SP-00002')->assertInertia(fn ($page) => $page->has('rows.data', 1));
        $history('from=2000-01-01&to=2000-01-31')->assertInertia(fn ($page) => $page->has('rows.data', 0));
        $history('status=void')->assertInertia(fn ($page) => $page->has('rows.data', 1)->where('totals.bills', 0));

        $this->actingAs($this->user('repair'))->get('/spares/sales-history')->assertForbidden();
    }

    public function test_receiving_stock_adds_quantity_and_updates_cost(): void
    {
        $this->actingAs($this->user('spares'));
        $part = Product::where('sku', 'SP-VALVE')->firstOrFail();
        $delivery = [
            'date' => now()->toDateString(), 'supplier' => 'Parts Co', 'supplier_invoice_no' => 'A-77',
            'items' => [['product_id' => $part->id, 'quantity' => 20, 'cost_price' => 150]],
        ];

        $this->post('/spares/receiving', $delivery)->assertSessionHasNoErrors();
        $receipt = StockReceipt::sole();

        $this->assertSame('GRN-00001', $receipt->number);
        $this->assertSame(3000.0, $receipt->total);
        $this->assertSame(70.0, $part->fresh()->stock_qty);
        $this->assertSame(150.0, $part->fresh()->cost_price);
        $movement = StockMovement::sole();
        $this->assertSame('receipt', $movement->type);
        $this->assertSame(70.0, $movement->balance_after);
        $this->get("/spares/receiving/{$receipt->id}")->assertOk();
        $this->get('/spares/receiving?search=Parts')->assertOk();

        // Labour fees and services are not stock items.
        $labour = Product::where('type', 'labour')->firstOrFail();
        $this->post('/spares/receiving', [...$delivery, 'items' => [['product_id' => $labour->id, 'quantity' => 1, 'cost_price' => 1]]])
            ->assertSessionHasErrors('items.0.product_id');
        $this->post('/spares/receiving', [...$delivery, 'items' => []])->assertSessionHasErrors('items');
        $this->assertSame(1, StockReceipt::count());

        // Only the spare parts portal can receive stock.
        $this->actingAs($this->user('sales'))->post('/spares/receiving', $delivery)->assertForbidden();
    }

    public function test_stock_adjustments_are_checked_and_recorded(): void
    {
        $this->actingAs($this->user('spares'));
        $part = Product::where('sku', 'SP-VALVE')->firstOrFail();
        $adjust = fn (string $mode, float $quantity, array $extra = []) => $this->post('/spares/adjustments', [
            'product_id' => $part->id, 'mode' => $mode, 'quantity' => $quantity, 'reason' => 'Damaged', ...$extra,
        ]);

        $adjust('add', 5)->assertSessionHasNoErrors();
        $this->assertSame(55.0, $part->fresh()->stock_qty);
        $adjust('remove', 15)->assertSessionHasNoErrors();
        $this->assertSame(40.0, $part->fresh()->stock_qty);
        $adjust('remove', 41)->assertSessionHasErrors('quantity');
        $adjust('count', 40)->assertSessionHasErrors('quantity');
        $adjust('add', 0)->assertSessionHasErrors('quantity');
        $adjust('add', 1, ['reason' => 'Other'])->assertSessionHasErrors('note');
        $adjust('count', 0, ['reason' => 'Stock count correction'])->assertSessionHasNoErrors();

        $this->assertSame(0.0, $part->fresh()->stock_qty);
        $this->assertEquals([5, -15, -40], StockMovement::orderBy('id')->pluck('quantity')->all());
        $this->get('/spares/adjustments?type=adjustment&search=Valve&product='.$part->id)->assertOk();
    }

    public function test_low_stock_level_comes_from_stock_settings(): void
    {
        $this->actingAs($this->user('spares'));
        $valve = Product::where('sku', 'SP-VALVE')->firstOrFail();   // 50 in stock
        $weight = Product::where('sku', 'SP-WEIGHT')->firstOrFail(); // 100 in stock
        $low = fn () => Product::lowStock(Setting::lowStockLevel())->pluck('id')->all();

        // The starting default is 50, and "dropped to 50" counts as low.
        $this->assertSame([$valve->id], $low());

        $this->post('/spares/stock-settings', ['low_stock_level' => 20, 'levels' => [$weight->id => 120, $valve->id => '']])
            ->assertSessionHasNoErrors();
        $this->assertSame([$weight->id], $low());
        $this->get('/spares/items?stock=low')->assertOk();
        $this->get('/spares')->assertOk();

        $this->post('/spares/stock-settings', ['low_stock_level' => 100, 'reset_all' => true])->assertSessionHasNoErrors();
        $this->assertNull($weight->fresh()->reorder_level);
        $this->assertEqualsCanonicalizing([$valve->id, $weight->id], $low());

        // Saving the business settings must keep the stock level.
        $this->actingAs($this->user('admin'))->post('/admin/settings', [
            'business_name' => 'EV', 'currency' => 'LKR', 'tax_label' => 'Tax', 'tax_rate' => 0, 'quotation_validity_days' => 7,
        ])->assertSessionHasNoErrors();
        $this->assertSame(100.0, Setting::lowStockLevel());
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

        $logo = Setting::allValues()['logo'];
        $this->assertFileExists(public_path("uploads/$logo"));

        $this->post('/sales/invoices', $this->payload('service'))->assertSessionHasNoErrors();
        $this->get('/sales/invoices/'.Document::sole()->id.'/pdf')->assertOk();

        @unlink(public_path("uploads/$logo"));
    }
}
