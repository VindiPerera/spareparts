<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\Payslip;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PayrollTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->seed(DatabaseSeeder::class);
    }

    private function actingAsRole(string $role): void
    {
        $this->actingAs(User::where('role', $role)->firstOrFail());
    }

    public function test_only_the_admin_can_open_payroll(): void
    {
        $this->get('/admin/employees')->assertRedirect('/admin/login');

        $this->actingAsRole('sales');
        $this->get('/admin/employees')->assertForbidden();
        $this->get('/admin/payslips')->assertForbidden();
    }

    public function test_signing_in_returns_to_payroll_but_never_to_another_area(): void
    {
        $admin = ['email' => 'admin@workshop.local', 'password' => 'password123'];

        $this->get('/admin/payslips')->assertRedirect('/admin/login');
        $this->post('/admin/login', $admin)->assertRedirect('/admin/payslips');
        $this->post('/logout');

        $this->get('/admin/payslips');
        $this->post('/sales/login', $admin)->assertRedirect('/sales');
    }

    public function test_employees_can_be_added_edited_and_deleted(): void
    {
        $this->actingAsRole('admin');

        $this->post('/admin/employees', ['name' => 'Nimal', 'basic_salary' => 60000])->assertSessionHasNoErrors();
        $employee = Employee::firstOrFail();

        $this->put("/admin/employees/{$employee->id}", ['name' => 'Nimal Silva', 'basic_salary' => 75000, 'is_active' => true])
            ->assertSessionHasNoErrors();
        $this->assertSame(75000.0, $employee->fresh()->basic_salary);

        $this->get('/admin/employees')->assertOk();
        $this->delete("/admin/employees/{$employee->id}")->assertSessionHasNoErrors();
        $this->assertDatabaseCount('employees', 0);
    }

    public function test_payslip_deducts_leave_and_adds_allowance_and_bonus(): void
    {
        $this->actingAsRole('admin');
        $employee = Employee::create(['name' => 'Nimal', 'basic_salary' => 60000]);
        $data = ['employee_id' => $employee->id, 'period' => '2026-12', 'leave_days' => 2.5, 'allowance' => 5000, 'bonus' => 1000];

        $this->post('/admin/payslips', $data)->assertSessionHasNoErrors();
        $payslip = Payslip::firstOrFail();
        $this->assertSame(2000.0, $payslip->daily_salary);
        $this->assertSame(5000.0, $payslip->leave_deduction);
        $this->assertSame(61000.0, $payslip->net_salary);

        // Only one payslip per employee per month.
        $this->post('/admin/payslips', $data)->assertSessionHasErrors('period');

        // A later pay rise leaves the old payslip alone.
        $employee->update(['basic_salary' => 90000]);
        $this->put("/admin/payslips/{$payslip->id}", ['leave_days' => 1])->assertSessionHasNoErrors();
        $this->assertSame(58000.0, $payslip->fresh()->net_salary);

        $this->get('/admin/payslips?month=2026-12')->assertOk();
        $this->get("/admin/payslips/{$payslip->id}")->assertOk();
        $this->get("/admin/payslips/{$payslip->id}/pdf")->assertOk()->assertHeader('content-type', 'application/pdf');

        $this->delete("/admin/employees/{$employee->id}")->assertSessionHasErrors('delete');
        $this->delete("/admin/payslips/{$payslip->id}")->assertRedirect('/admin/payslips?month=2026-12');
        $this->delete("/admin/employees/{$employee->id}")->assertSessionHasNoErrors();
    }

    public function test_a_full_month_of_leave_removes_exactly_the_basic_salary(): void
    {
        $this->actingAsRole('admin');
        $employee = Employee::create(['name' => 'Kamal', 'basic_salary' => 50000]);
        $data = ['employee_id' => $employee->id, 'period' => '2026-12'];

        $this->post('/admin/payslips', [...$data, 'leave_days' => 31])->assertSessionHasErrors('leave_days');
        $this->post('/admin/payslips', [...$data, 'leave_days' => 30])->assertSessionHasNoErrors();
        $this->assertSame(0.0, Payslip::firstOrFail()->net_salary);
    }
}
