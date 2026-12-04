<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\Payslip;
use App\Models\Setting;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class PayslipController extends Controller
{
    public function index(Request $request)
    {
        $month = (string) $request->query('month');
        $month = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $month) ? $month : now()->format('Y-m');

        return Inertia::render('Admin/Payslips/Index', [
            'month' => $month,
            'payslips' => Payslip::where('period', $month)->orderBy('employee_name')->get(),
            // Everyone active, with the months already generated so they cannot be picked twice.
            'employees' => Employee::where('is_active', true)
                ->with('payslips:id,employee_id,period')
                ->orderBy('name')
                ->get(['id', 'name', 'basic_salary', 'allowance']),
            'selectedEmployee' => $request->integer('employee') ?: null,
        ]);
    }

    public function store(Request $request)
    {
        $base = $request->validate([
            'employee_id' => ['required', Rule::exists('employees', 'id')->where('is_active', true)],
            'period' => [
                'required', 'date_format:Y-m',
                Rule::unique('payslips', 'period')->where('employee_id', $request->input('employee_id')),
            ],
        ], [
            'employee_id.required' => 'Select an employee.',
            'period.unique' => 'A payslip for this employee and month already exists.',
        ], ['period' => 'month']);

        $employee = Employee::findOrFail($base['employee_id']);

        $payslip = Payslip::create([
            ...$base,
            ...$this->amounts($request),
            'employee_name' => $employee->name,
            'designation' => $employee->designation,
            'basic_salary' => $employee->basic_salary,
        ]);

        return redirect("/admin/payslips/{$payslip->id}")->with('success', 'Payslip generated.');
    }

    public function show(Payslip $payslip)
    {
        return Inertia::render('Admin/Payslips/Show', [
            'payslip' => $payslip->load('employee:id,employee_no'),
        ]);
    }

    public function update(Request $request, Payslip $payslip)
    {
        $payslip->update($this->amounts($request));

        return back()->with('success', 'Payslip updated.');
    }

    public function destroy(Payslip $payslip)
    {
        $payslip->delete();

        return redirect("/admin/payslips?month={$payslip->period}")->with('success', 'Payslip deleted.');
    }

    /** Opens the PDF in the browser, or downloads it with ?download=1. */
    public function pdf(Request $request, Payslip $payslip)
    {
        $settings = Setting::allValues();
        $logo = public_path(Setting::logoFile($settings));

        $pdf = Pdf::loadView('pdf.payslip', [
            'payslip' => $payslip->load('employee'),
            'settings' => $settings,
            'logo' => is_file($logo) ? 'data:'.mime_content_type($logo).';base64,'.base64_encode(file_get_contents($logo)) : null,
        ])->setPaper('a4');

        // Embed only the characters used, which keeps the files small.
        $pdf->setOption('isFontSubsettingEnabled', true);

        $filename = $payslip->number.'.pdf';

        return $request->boolean('download') ? $pdf->download($filename) : $pdf->stream($filename);
    }

    /** The parts of a payslip that can be typed in. Empty boxes count as zero. */
    private function amounts(Request $request): array
    {
        $data = $request->validate([
            'leave_days' => ['nullable', 'numeric', 'between:0,'.Payslip::DAYS_PER_MONTH, 'multiple_of:0.5'],
            'allowance' => ['nullable', 'numeric', 'min:0', 'max:999999999'],
            'bonus' => ['nullable', 'numeric', 'min:0', 'max:999999999'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return [
            'leave_days' => $data['leave_days'] ?? 0,
            'allowance' => $data['allowance'] ?? 0,
            'bonus' => $data['bonus'] ?? 0,
            'notes' => $data['notes'] ?? null,
        ];
    }
}
