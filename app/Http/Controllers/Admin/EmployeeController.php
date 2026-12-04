<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class EmployeeController extends Controller
{
    public function index(Request $request)
    {
        $search = trim((string) $request->query('search'));

        return Inertia::render('Admin/Employees', [
            'search' => $search,
            'employees' => Employee::query()
                ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q
                    ->where('name', 'like', "%$search%")
                    ->orWhere('employee_no', 'like', "%$search%")
                    ->orWhere('designation', 'like', "%$search%")))
                ->orderByDesc('is_active')
                ->orderBy('name')
                ->paginate(20)
                ->withQueryString(),
        ]);
    }

    public function store(Request $request)
    {
        Employee::create($this->validated($request));

        return back()->with('success', 'Employee added.');
    }

    public function update(Request $request, Employee $employee)
    {
        $employee->update($this->validated($request, $employee));

        return back()->with('success', 'Employee updated.');
    }

    public function destroy(Employee $employee)
    {
        if ($employee->payslips()->exists()) {
            return back()->withErrors(['delete' => 'This employee has payslips and cannot be deleted. Edit the employee and untick "Active" instead.']);
        }

        $employee->delete();

        return back()->with('success', 'Employee deleted.');
    }

    private function validated(Request $request, ?Employee $employee = null): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'employee_no' => ['nullable', 'string', 'max:30', Rule::unique('employees', 'employee_no')->ignore($employee?->id)],
            'designation' => ['nullable', 'string', 'max:100'],
            'nic' => ['nullable', 'string', 'max:30'],
            'phone' => ['nullable', 'string', 'max:30'],
            'joined_on' => ['nullable', 'date_format:Y-m-d'],
            'basic_salary' => ['required', 'numeric', 'min:0', 'max:999999999'],
            'allowance' => ['nullable', 'numeric', 'min:0', 'max:999999999'],
            'is_active' => ['boolean'],
        ]);

        $data['allowance'] ??= 0;

        return $data;
    }
}
