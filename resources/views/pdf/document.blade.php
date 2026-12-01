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
        @page { margin: 28px 32px 60px; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #1f2937; }
        table { width: 100%; border-collapse: collapse; }
        td, th { vertical-align: top; }
        .right { text-align: right; }
        .muted { color: #6b7280; }
        .header-image { width: 100%; max-height: 150px; }
        .business { font-size: 20px; font-weight: bold; }
        .title { font-size: 20px; font-weight: bold; text-transform: uppercase; }
        .rule { border-top: 2px solid #111827; margin: 10px 0 14px; }
        .items { margin-top: 16px; }
        .items th { background: #111827; color: #fff; padding: 6px 8px; text-align: left; font-size: 10px; }
        .items td { padding: 6px 8px; border-bottom: 1px solid #e5e7eb; }
        .items th.right { text-align: right; }
        .group td { background: #f3f4f6; font-weight: bold; }
        .totals { width: 45%; margin-left: 55%; margin-top: 10px; }
        .totals td { padding: 4px 8px; }
        .grand td { border-top: 2px solid #111827; font-size: 13px; font-weight: bold; }
        .box { margin-top: 16px; }
        .void { color: #b91c1c; font-size: 28px; font-weight: bold; text-align: center; margin-top: 12px; }
        .sign { margin-top: 60px; }
        .sign td { width: 50%; }
        .footer { position: fixed; bottom: -36px; left: 0; right: 0; text-align: center; font-size: 10px; color: #6b7280; }
    </style>
</head>
<body>
    <div class="footer">{{ $settings['footer_note'] }}</div>

    @if ($headerImage)
        <img src="{{ $headerImage }}" class="header-image" alt="">
        <table style="margin-top: 10px">
            <tr>
                <td class="title">{{ $label }}</td>
                <td class="right title">{{ $document->number }}</td>
            </tr>
        </table>
    @else
        <table>
            <tr>
                <td style="width: 60%">
                    @if ($logo)
                        <img src="{{ $logo }}" style="max-height: 70px; max-width: 220px" alt=""><br>
                    @endif
                    <span class="business">{{ $settings['business_name'] }}</span><br>
                    @if ($settings['tagline']) <span class="muted">{{ $settings['tagline'] }}</span><br> @endif
                    @if ($settings['address']) {!! nl2br(e($settings['address'])) !!}<br> @endif
                    @if ($settings['phone']) Tel: {{ $settings['phone'] }}<br> @endif
                    @if ($settings['email']) {{ $settings['email'] }}<br> @endif
                    @if ($settings['website']) {{ $settings['website'] }}<br> @endif
                    @if ($settings['registration_no']) Reg. No: {{ $settings['registration_no'] }} @endif
                </td>
                <td class="right">
                    <span class="title">{{ $label }}</span><br>
                    <strong>{{ $document->number }}</strong>
                </td>
            </tr>
        </table>
    @endif

    <div class="rule"></div>

    <table>
        <tr>
            <td style="width: 38%">
                <span class="muted">{{ $isInvoice ? 'Bill to' : 'Quotation for' }}</span><br>
                @if ($document->customer)
                    <strong>{{ $document->customer->name }}</strong><br>
                    @if ($document->customer->address) {{ $document->customer->address }}<br> @endif
                    @if ($document->customer->phone) {{ $document->customer->phone }}<br> @endif
                    {{ $document->customer->email }}
                @else
                    <strong>Walk-in customer</strong>
                @endif
            </td>
            <td style="width: 32%">
                @if ($document->vehicle_no) Vehicle No: <strong>{{ $document->vehicle_no }}</strong><br> @endif
                @if ($document->vehicle_model) Model: {{ $document->vehicle_model }}<br> @endif
                @if ($document->mileage) Mileage: {{ $document->mileage }}<br> @endif
                @if ($document->technician) Technician: {{ $document->technician }} @endif
            </td>
            <td class="right">
                Date: {{ $document->date->format('d M Y') }}<br>
                @if ($document->due_date) {{ $isInvoice ? 'Due date' : 'Valid until' }}: {{ $document->due_date->format('d M Y') }}<br> @endif
                @if ($isInvoice) Status: {{ ucfirst($document->status) }}<br> @endif
                @if ($document->user) Prepared by: {{ $document->user->name }} @endif
            </td>
        </tr>
    </table>

    @if ($document->status === 'void')
        <div class="void">VOID</div>
    @endif

    <table class="items">
        <thead>
            <tr>
                <th style="width: 6%">#</th>
                <th>Description</th>
                <th class="right" style="width: 10%">Qty</th>
                <th class="right" style="width: 18%">Unit price</th>
                <th class="right" style="width: 19%">Amount</th>
            </tr>
        </thead>
        <tbody>
            @php $row = 0; @endphp
            @foreach ($groups as $heading => $lines)
                @if ($heading !== '')
                    <tr class="group"><td colspan="5">{{ $heading }}</td></tr>
                @endif
                @foreach ($lines as $item)
                    <tr>
                        <td>{{ ++$row }}</td>
                        <td>
                            {{ $item->description }}
                            @if ($item->technician) <br><span class="muted">Technician: {{ $item->technician }}</span> @endif
                        </td>
                        <td class="right">{{ $qty($item->quantity) }}</td>
                        <td class="right">{{ $money($item->unit_price) }}</td>
                        <td class="right">{{ $money($item->total) }}</td>
                    </tr>
                @endforeach
            @endforeach
        </tbody>
    </table>

    <table class="totals">
        @if ($isRepair)
            <tr><td>Labour total</td><td class="right">{{ $money($document->items->where('kind', 'labour')->sum('total')) }}</td></tr>
            <tr><td>Service total</td><td class="right">{{ $money($document->items->where('kind', '!=', 'labour')->sum('total')) }}</td></tr>
        @endif
        <tr><td>Subtotal</td><td class="right">{{ $money($document->subtotal) }}</td></tr>
        @if ($document->discount > 0)
            <tr><td>Discount</td><td class="right">- {{ $money($document->discount) }}</td></tr>
        @endif
        @if ($document->tax > 0)
            <tr><td>{{ $settings['tax_label'] }} ({{ $qty($document->tax_rate) }}%)</td><td class="right">{{ $money($document->tax) }}</td></tr>
        @endif
        <tr class="grand"><td>Total</td><td class="right">{{ $money($document->total) }}</td></tr>
        @if ($isInvoice && $document->status !== 'void')
            <tr><td>Paid</td><td class="right">{{ $money($document->paid) }}</td></tr>
            <tr><td><strong>Balance</strong></td><td class="right"><strong>{{ $money($document->balance) }}</strong></td></tr>
        @endif
    </table>

    @if ($document->notes)
        <div class="box"><strong>Notes</strong><br>{!! nl2br(e($document->notes)) !!}</div>
    @endif

    @if ($terms)
        <div class="box"><strong>Terms &amp; conditions</strong><br>{!! nl2br(e($terms)) !!}</div>
    @endif

    <table class="sign">
        <tr>
            <td>.......................................<br>Authorised signature</td>
            <td class="right">.......................................<br>Customer signature</td>
        </tr>
    </table>
</body>
</html>
