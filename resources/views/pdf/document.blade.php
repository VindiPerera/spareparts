@php
    $money = fn ($value) => $settings['currency'].' '.number_format((float) $value, 2);
    $qty = fn ($value) => rtrim(rtrim(number_format((float) $value, 2), '0'), '.');
    $isInvoice = $document->type === 'invoice';
    $isRepair = $document->portal === 'repair';
    $terms = $settings[$isInvoice ? 'invoice_terms' : 'quotation_terms'];
    // Repair bills list labour fees separately from services.
    $groups = $isRepair
        ? collect(['Labour Charges' => $document->items->where('kind', 'labour'), 'Services' => $document->items->where('kind', '!=', 'labour')])->filter->isNotEmpty()
        : collect(['' => $document->items]);
@endphp
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>{{ $document->number }}</title>
    <style>
        @page { margin: 40px 36px 62px; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 10.5px; color: #334155; }
        table { width: 100%; border-collapse: collapse; }
        td, th { vertical-align: top; }
        .right { text-align: right; }
        .dark { color: #0f172a; }
        .muted { color: #64748b; }
        /* Brand stripes run to the paper edge on every page. */
        .stripe { position: fixed; top: -40px; height: 10px; }
        .stripe-light { left: -36px; width: 520px; background: #00a846; }
        .stripe-dark { left: 484px; width: 274px; background: #035928; }
        .footer { position: fixed; left: -36px; right: -36px; bottom: -62px; height: 40px; background: #04431f; color: #fff; text-align: center; font-size: 10px; }
        .footer div { padding-top: 13px; }
        .header td { vertical-align: middle; }
        .header-image { width: 100%; max-height: 150px; }
        .title { font-size: 27px; font-weight: bold; color: #035928; text-transform: uppercase; letter-spacing: 1px; }
        .business { font-size: 12px; font-weight: bold; color: #0f172a; }
        .party { margin-top: 18px; background: #eef9f2; }
        .party > tbody > tr > td { padding: 14px 16px; }
        .caption { font-size: 9px; font-weight: bold; color: #036d31; text-transform: uppercase; letter-spacing: 1px; }
        .name { font-size: 12px; font-weight: bold; color: #0f172a; }
        .meta td { padding: 1px 0 1px 8px; text-align: right; }
        .items { margin-top: 20px; }
        .items th { background: #035928; color: #fff; padding: 8px 10px; text-align: left; font-size: 9px; text-transform: uppercase; letter-spacing: 1px; }
        .items td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
        .items th.right, .items td.right { text-align: right; }
        .items .group td { color: #036d31; font-weight: bold; font-size: 9px; text-transform: uppercase; letter-spacing: 1px; padding-top: 11px; }
        .summary { margin-top: 12px; }
        .totals td { padding: 4px 10px; }
        .grand td { border-top: 1px solid #cbd5e1; font-weight: bold; color: #0f172a; font-size: 12px; padding-top: 7px; }
        .due { margin-top: 10px; background: #035928; color: #fff; padding: 12px 14px; text-align: right; }
        .due-label { font-size: 9px; text-transform: uppercase; letter-spacing: 1px; color: #a9eac4; }
        .due-amount { font-size: 20px; font-weight: bold; }
        .box { margin-bottom: 12px; padding-right: 24px; }
        .void { color: #b91c1c; font-size: 28px; font-weight: bold; text-align: center; margin-top: 12px; }
        .sign { margin-top: 55px; page-break-inside: avoid; }
        .sign td { width: 50%; color: #64748b; }
    </style>
</head>
<body>
    <div class="stripe stripe-light"></div>
    <div class="stripe stripe-dark"></div>
    <div class="footer"><div>{{ $settings['footer_note'] }}</div></div>

    @if ($headerImage)
        <img src="{{ $headerImage }}" class="header-image" alt="">
        <table style="margin-top: 10px">
            <tr>
                <td class="title">{{ $label }}</td>
                <td class="right title">{{ $document->number }}</td>
            </tr>
        </table>
    @else
        <table class="header">
            <tr>
                <td style="width: 46%">
                    @if ($logo)
                        <img src="{{ $logo }}" style="width: 260px" alt="">
                    @endif
                </td>
                <td class="right">
                    <div class="title">{{ $label }}</div>
                    <div class="business">{{ $settings['business_name'] }}</div>
                    <div class="muted">
                        @if ($settings['address']) {!! nl2br(e($settings['address'])) !!}<br> @endif
                        @if ($settings['phone']) {{ $settings['phone'] }}<br> @endif
                        @if ($settings['email']) {{ $settings['email'] }}<br> @endif
                        @if ($settings['website']) {{ $settings['website'] }}<br> @endif
                        @if ($settings['registration_no']) Reg No: {{ $settings['registration_no'] }} @endif
                    </div>
                </td>
            </tr>
        </table>
    @endif

    <table class="party">
        <tr>
            <td style="width: 38%">
                <div class="caption">{{ $isInvoice ? 'Bill to' : 'Quotation for' }}</div>
                @if ($document->customer)
                    <div class="name">{{ $document->customer->name }}</div>
                    @if ($document->customer->phone) {{ $document->customer->phone }}<br> @endif
                    @if ($document->customer->address) {{ $document->customer->address }}<br> @endif
                    {{ $document->customer->email }}
                @else
                    <div class="name">Walk-in customer</div>
                @endif
            </td>
            <td style="width: 28%">
                @if ($document->vehicle_no)
                    <div class="caption">Vehicle No</div>
                    <div class="name">{{ $document->vehicle_no }}</div>
                @endif
                @if ($document->vehicle_model) {{ $document->vehicle_model }}<br> @endif
                @if ($document->mileage) Mileage: {{ $document->mileage }}<br> @endif
                @if ($document->technician) Technician: {{ $document->technician }} @endif
            </td>
            <td>
                <table class="meta">
                    <tr><td><strong>{{ $isInvoice ? 'Invoice' : 'Quotation' }} #</strong></td><td class="dark"><strong>{{ $document->number }}</strong></td></tr>
                    <tr><td><strong>Date</strong></td><td>{{ $document->date->format('d M Y') }}</td></tr>
                    @if ($document->due_date)
                        <tr><td><strong>{{ $isInvoice ? 'Due date' : 'Valid until' }}</strong></td><td>{{ $document->due_date->format('d M Y') }}</td></tr>
                    @endif
                </table>
            </td>
        </tr>
    </table>

    @if ($document->status === 'void')
        <div class="void">VOID</div>
    @endif

    <table class="items">
        <thead>
            <tr>
                <th>Item</th>
                <th class="right" style="width: 12%">Quantity</th>
                <th class="right" style="width: 20%">Price</th>
                <th class="right" style="width: 21%">Amount</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($groups as $heading => $lines)
                @if ($heading !== '')
                    <tr class="group"><td colspan="4">{{ $heading }}</td></tr>
                @endif
                @foreach ($lines as $item)
                    <tr>
                        <td>
                            <strong class="dark">{{ $item->description }}</strong>
                            @if ($item->technician) <br><span class="muted">Technician: {{ $item->technician }}</span> @endif
                        </td>
                        <td class="right">{{ $qty($item->quantity) }}</td>
                        <td class="right">{{ $money($item->unit_price) }}</td>
                        <td class="right dark">{{ $money($item->total) }}</td>
                    </tr>
                @endforeach
            @endforeach
        </tbody>
    </table>

    <table class="summary">
        <tr>
            <td style="width: 52%">
                @if ($document->notes)
                    <div class="box"><div class="caption">Notes</div>{!! nl2br(e($document->notes)) !!}</div>
                @endif
                @if ($terms)
                    <div class="box"><div class="caption">Terms &amp; conditions</div>{!! nl2br(e($terms)) !!}</div>
                @endif
                @if ($document->user) <div class="muted">Prepared by {{ $document->user->name }}</div> @endif
            </td>
            <td style="width: 48%">
                <table class="totals">
                    @if ($isRepair)
                        <tr><td>Labour total</td><td class="right">{{ $money($document->items->where('kind', 'labour')->sum('total')) }}</td></tr>
                        <tr><td>Service total</td><td class="right">{{ $money($document->items->where('kind', '!=', 'labour')->sum('total')) }}</td></tr>
                    @endif
                    <tr><td>Subtotal</td><td class="right">{{ $money($document->subtotal) }}</td></tr>
                    @if ($document->discount_percent_amount > 0)
                        <tr><td>Discount ({{ $qty($document->discount_percent) }}%)</td><td class="right">- {{ $money($document->discount_percent_amount) }}</td></tr>
                    @endif
                    @if ($document->discount > 0)
                        <tr><td>Discount</td><td class="right">- {{ $money($document->discount) }}</td></tr>
                    @endif
                    @if ($document->tax > 0)
                        <tr><td>{{ $settings['tax_label'] }} ({{ $qty($document->tax_rate) }}%)</td><td class="right">{{ $money($document->tax) }}</td></tr>
                    @endif
                    <tr class="grand"><td>Total</td><td class="right">{{ $money($document->total) }}</td></tr>
                    @if ($isInvoice && $document->status !== 'void')
                        @foreach ($document->payments as $payment)
                            <tr><td>Paid on {{ $payment->paid_on->format('d M Y') }}</td><td class="right">{{ $money($payment->amount) }}</td></tr>
                        @endforeach
                    @endif
                </table>

                @if ($document->status !== 'void')
                    <div class="due">
                        <div class="due-label">{{ $isInvoice ? 'Amount due' : 'Quoted total' }}</div>
                        <div class="due-amount">{{ $money($isInvoice ? $document->balance : $document->total) }}</div>
                    </div>
                @endif
            </td>
        </tr>
    </table>

    <table class="sign">
        <tr>
            <td>.......................................<br>Authorised signature</td>
            <td class="right">.......................................<br>Customer signature</td>
        </tr>
    </table>
</body>
</html>
