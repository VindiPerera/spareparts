<?php

namespace App\Services;

use App\Models\Document;
use App\Models\DocumentItem;
use App\Models\Payment;
use Illuminate\Database\Eloquent\Builder;

/** Sales figures for one portal. Voided bills are never counted. */
class ReportService
{
    public function summary(string $portal, string $from, string $to): array
    {
        $invoices = $this->invoices($portal)->whereDate('date', '>=', $from)->whereDate('date', '<=', $to);

        $totals = (clone $invoices)
            ->selectRaw('COUNT(*) as bills, COALESCE(SUM(total), 0) as sales, COALESCE(SUM(total - paid), 0) as outstanding, COALESCE(SUM(discount + discount_percent_amount), 0) as discount')
            ->toBase()
            ->first();

        $byKind = DocumentItem::query()
            ->whereIn('document_id', (clone $invoices)->select('id'))
            ->selectRaw('kind, SUM(total) as amount')
            ->groupBy('kind')
            ->pluck('amount', 'kind')
            ->map(fn ($v) => (float) $v);

        $collected = Payment::query()
            ->whereDate('paid_on', '>=', $from)
            ->whereDate('paid_on', '<=', $to)
            ->whereHas('document', fn (Builder $q) => $q->where('portal', $portal)->where('status', '!=', 'void'))
            ->selectRaw('method, SUM(amount) as amount')
            ->groupBy('method')
            ->pluck('amount', 'method')
            ->map(fn ($v) => (float) $v);

        return [
            'bills' => (int) $totals->bills,
            'sales' => (float) $totals->sales,
            'outstanding' => (float) $totals->outstanding,
            'discount' => (float) $totals->discount,
            'collected' => round($collected->sum(), 2),
            'by_kind' => $byKind,
            'by_method' => $collected,
        ];
    }

    /** Sales per day for the last $days days, oldest first. Pass null for all portals. */
    public function daily(?string $portal, int $days = 7): array
    {
        $start = now()->subDays($days - 1)->startOfDay();

        $totals = Document::query()
            ->when($portal, fn (Builder $q) => $q->where('portal', $portal))
            ->where('type', 'invoice')
            ->where('status', '!=', 'void')
            ->whereDate('date', '>=', $start->toDateString())
            ->whereDate('date', '<=', now()->toDateString())
            ->selectRaw('date, SUM(total) as amount')
            ->groupBy('date')
            ->toBase()
            ->get()
            ->mapWithKeys(fn ($row) => [substr($row->date, 0, 10) => (float) $row->amount]);

        return collect(range(0, $days - 1))->map(function (int $offset) use ($start, $totals) {
            $date = $start->copy()->addDays($offset)->toDateString();

            return ['date' => $date, 'amount' => $totals[$date] ?? 0.0];
        })->all();
    }

    public function invoices(string $portal): Builder
    {
        return Document::query()
            ->where('portal', $portal)
            ->where('type', 'invoice')
            ->where('status', '!=', 'void');
    }
}
