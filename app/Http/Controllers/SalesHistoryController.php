<?php

namespace App\Http\Controllers;

use App\Models\Document;
use App\Models\DocumentItem;
use App\Models\Payment;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/** Past spare parts sales, listed bill by bill or part by part. */
class SalesHistoryController extends Controller
{
    private const STATUSES = ['paid', 'partial', 'unpaid', 'void'];

    public function __invoke(Request $request)
    {
        $data = $request->validate([
            'view' => ['nullable', Rule::in(['bills', 'parts'])],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(self::STATUSES)],
            'method' => ['nullable', Rule::in(Payment::METHODS)],
        ]);

        $filters = [
            'view' => $data['view'] ?? 'bills',
            'from' => $data['from'] ?? now()->startOfMonth()->toDateString(),
            'to' => $data['to'] ?? now()->toDateString(),
            'search' => trim($data['search'] ?? ''),
            'status' => $data['status'] ?? '',
            'method' => $data['method'] ?? '',
        ];
        $like = '%'.$filters['search'].'%';

        // Date, status and payment method apply to both views.
        $sales = Document::query()
            ->where('portal', 'spares')
            ->where('type', 'invoice')
            ->whereDate('date', '>=', $filters['from'])
            ->whereDate('date', '<=', $filters['to'])
            ->when($filters['status'], fn (Builder $q, $status) => $q->where('status', $status))
            ->when($filters['method'], fn (Builder $q, $method) => $q->whereHas('payments', fn ($q) => $q->where('method', $method)));

        $matchesBill = fn (Builder $q) => $q
            ->where('number', 'like', $like)
            ->orWhereHas('customer', fn ($q) => $q->where('name', 'like', $like)->orWhere('phone', 'like', $like));

        $matchesPart = fn (Builder $q) => $q
            ->where('description', 'like', $like)
            ->orWhereIn('product_id', fn ($q) => $q->select('id')->from('products')->where('sku', 'like', $like));

        return $filters['view'] === 'parts'
            ? $this->parts($filters, $sales, $matchesBill, $matchesPart)
            : $this->bills($filters, $sales, $matchesBill, $matchesPart);
    }

    private function bills(array $filters, Builder $sales, \Closure $matchesBill, \Closure $matchesPart)
    {
        $sales->when($filters['search'] !== '', fn (Builder $q) => $q->where(fn (Builder $q) => $q
            ->where($matchesBill)
            ->orWhereHas('items', $matchesPart)));

        // Voided bills are listed but never counted.
        $totals = (clone $sales)->where('status', '!=', 'void')
            ->selectRaw('COUNT(*) as bills, COALESCE(SUM(total), 0) as sales, COALESCE(SUM(paid), 0) as paid')
            ->toBase()
            ->first();

        return Inertia::render('Spares/SalesHistory', [
            'filters' => $filters,
            'totals' => [
                'bills' => (int) $totals->bills,
                'sales' => (float) $totals->sales,
                'paid' => (float) $totals->paid,
                'balance' => round($totals->sales - $totals->paid, 2),
            ],
            'rows' => $sales
                ->with('customer:id,name,phone', 'user:id,name', 'items', 'payments')
                ->latest('date')->latest('id')
                ->paginate(20)
                ->withQueryString(),
        ]);
    }

    private function parts(array $filters, Builder $sales, \Closure $matchesBill, \Closure $matchesPart)
    {
        $lines = DocumentItem::query()
            ->whereIn('document_id', (clone $sales)->select('id'))
            ->when($filters['search'] !== '', fn (Builder $q) => $q->where(fn (Builder $q) => $q
                ->where($matchesPart)
                ->orWhereHas('document', fn (Builder $q) => $q->where($matchesBill))));

        $totals = (clone $lines)
            ->whereHas('document', fn (Builder $q) => $q->where('status', '!=', 'void'))
            ->selectRaw('COUNT(*) as line_count, COALESCE(SUM(quantity), 0) as quantity, COALESCE(SUM(total), 0) as amount')
            ->toBase()
            ->first();

        return Inertia::render('Spares/SalesHistory', [
            'filters' => $filters,
            'totals' => [
                'lines' => (int) $totals->line_count,
                'quantity' => (float) $totals->quantity,
                'amount' => (float) $totals->amount,
            ],
            'rows' => $lines
                ->with('document.customer:id,name')
                ->orderByDesc(Document::select('date')->whereColumn('documents.id', 'document_items.document_id'))
                ->orderByDesc('id')
                ->paginate(20)
                ->withQueryString(),
        ]);
    }
}
