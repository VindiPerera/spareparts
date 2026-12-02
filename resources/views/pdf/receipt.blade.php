@php
    $money = fn ($value) => number_format((float) $value, 2);
    $qty = fn ($value) => rtrim(rtrim(number_format((float) $value, 2), '0'), '.');
@endphp
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>{{ $document->number }}</title>
    <style>
        @page { margin: 10px 10px; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 8px; color: #000; }
        table { width: 100%; border-collapse: collapse; }
        td { vertical-align: top; padding: 1px 0; }
        .center { text-align: center; }
        .right { text-align: right; }
        .line { border-top: 1px dashed #000; margin: 5px 0; }
        .bold { font-weight: bold; }
    </style>
</head>
<body>
    <div class="center">
        @if ($logo) <img src="{{ $logo }}" style="max-height: 70px; max-width: 160px" alt=""><br> @endif
        <span class="bold" style="font-size: 11px">{{ $settings['business_name'] }}</span><br>
        @if ($settings['address']) {{ $settings['address'] }}<br> @endif
        @if ($settings['phone']) Tel: {{ $settings['phone'] }} @endif
    </div>
    <div class="line"></div>
    <table>
        <tr><td>{{ $document->number }}</td><td class="right">{{ $document->created_at->format('d M Y H:i') }}</td></tr>
        <tr><td colspan="2">Customer: {{ $document->customer?->name ?? 'Walk-in' }}</td></tr>
        @if ($document->user) <tr><td colspan="2">Cashier: {{ $document->user->name }}</td></tr> @endif
    </table>
    @if ($document->status === 'void') <div class="center bold" style="font-size: 14px">VOID</div> @endif
    <div class="line"></div>
    <table>
        @foreach ($document->items as $item)
            <tr><td colspan="2">{{ $item->description }}</td></tr>
            <tr><td>{{ $qty($item->quantity) }} x {{ $money($item->unit_price) }}</td><td class="right">{{ $money($item->total) }}</td></tr>
        @endforeach
    </table>
    <div class="line"></div>
    <table>
        <tr><td>Subtotal</td><td class="right">{{ $money($document->subtotal) }}</td></tr>
        @if ($document->discount_percent_amount > 0) <tr><td>Discount ({{ $qty($document->discount_percent) }}%)</td><td class="right">- {{ $money($document->discount_percent_amount) }}</td></tr> @endif
        @if ($document->discount > 0) <tr><td>Discount</td><td class="right">- {{ $money($document->discount) }}</td></tr> @endif
        @if ($document->tax > 0) <tr><td>{{ $settings['tax_label'] }}</td><td class="right">{{ $money($document->tax) }}</td></tr> @endif
        <tr class="bold"><td>TOTAL ({{ $settings['currency'] }})</td><td class="right">{{ $money($document->total) }}</td></tr>
        <tr><td>Paid</td><td class="right">{{ $money($document->paid) }}</td></tr>
        @if ($document->balance > 0) <tr class="bold"><td>Balance due</td><td class="right">{{ $money($document->balance) }}</td></tr> @endif
    </table>
    <div class="line"></div>
    <div class="center">{{ $settings['footer_note'] }}</div>
</body>
</html>
