@php
    $money = fn ($value) => $settings['currency'].' '.number_format((float) $value, 2);
@endphp
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>{{ $payslip->number }}</title>
    <style>
        @page { margin: 40px 36px; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 10.5px; color: #334155; }
        table { width: 100%; border-collapse: collapse; }
        td, th { vertical-align: top; }
        .right { text-align: right; }
        .muted { color: #64748b; }
        .title { font-size: 27px; font-weight: bold; color: #035928; text-transform: uppercase; letter-spacing: 1px; }
        .business { font-size: 12px; font-weight: bold; color: #0f172a; }
        .party { margin-top: 18px; background: #eef9f2; }
        .party > tbody > tr > td { padding: 14px 16px; }
        .caption { font-size: 9px; font-weight: bold; color: #036d31; text-transform: uppercase; letter-spacing: 1px; }
        .name { font-size: 12px; font-weight: bold; color: #0f172a; }
        .lines { margin-top: 20px; }
        .lines th { background: #035928; color: #fff; padding: 8px 10px; text-align: left; font-size: 9px; text-transform: uppercase; letter-spacing: 1px; }
        .lines th.right { text-align: right; }
        .lines td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; }
        .due { margin-top: 14px; background: #035928; color: #fff; padding: 12px 14px; text-align: right; }
        .due-label { font-size: 9px; text-transform: uppercase; letter-spacing: 1px; color: #a9eac4; }
        .due-amount { font-size: 20px; font-weight: bold; }
        .notes { margin-top: 16px; }
        .sign { margin-top: 70px; page-break-inside: avoid; }
        .sign td { width: 50%; color: #64748b; }
    </style>
</head>
<body>
    <table>
        <tr>
            <td style="width: 46%">
                @if ($logo)
                    <img src="{{ $logo }}" style="width: 240px" alt="">
                @endif
            </td>
            <td class="right">
                <div class="title">Payslip</div>
                <div class="business">{{ $settings['business_name'] }}</div>
                <div class="muted">
                    @if ($settings['address']) {!! nl2br(e($settings['address'])) !!}<br> @endif
                    @if ($settings['phone']) {{ $settings['phone'] }}<br> @endif
                    {{ $settings['email'] }}
                </div>
            </td>
        </tr>
    </table>

    <table class="party">
        <tr>
            <td style="width: 60%">
                <div class="caption">Employee</div>
                <div class="name">{{ $payslip->employee_name }}</div>
                @if ($payslip->designation) {{ $payslip->designation }}<br> @endif
                @if ($payslip->employee->employee_no) Employee No: {{ $payslip->employee->employee_no }}<br> @endif
                @if ($payslip->employee->nic) NIC: {{ $payslip->employee->nic }} @endif
            </td>
            <td class="right">
                <div class="caption">Salary month</div>
                <div class="name">{{ $payslip->month_name }}</div>
                {{ $payslip->number }}<br>
                Daily salary: {{ $money($payslip->daily_salary) }}
            </td>
        </tr>
    </table>

    <table class="lines">
        <thead>
            <tr><th>Description</th><th class="right">Amount</th></tr>
        </thead>
        <tbody>
            <tr><td>Basic salary</td><td class="right">{{ $money($payslip->basic_salary) }}</td></tr>
            <tr><td>Allowance</td><td class="right">{{ $money($payslip->allowance) }}</td></tr>
            <tr><td>Bonus</td><td class="right">{{ $money($payslip->bonus) }}</td></tr>
            <tr>
                <td>Leave deduction ({{ $payslip->leave_days + 0 }} days)</td>
                <td class="right">- {{ $money($payslip->leave_deduction) }}</td>
            </tr>
        </tbody>
    </table>

    <div class="due">
        <div class="due-label">Net salary</div>
        <div class="due-amount">{{ $money($payslip->net_salary) }}</div>
    </div>

    @if ($payslip->notes)
        <div class="notes"><div class="caption">Notes</div>{!! nl2br(e($payslip->notes)) !!}</div>
    @endif

    <table class="sign">
        <tr>
            <td>.......................................<br>Authorised signature</td>
            <td class="right">.......................................<br>Employee signature</td>
        </tr>
    </table>
</body>
</html>
