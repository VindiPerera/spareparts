<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Services\ReportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The sales portal's home figures and reports, for the mobile app. */
class DashboardController extends Controller
{
    public function __construct(private ReportService $reports) {}

    public function dashboard(): JsonResponse
    {
        $today = now()->toDateString();

        return response()->json([
            'today' => $this->reports->summary('sales', $today, $today),
            'month' => $this->reports->summary('sales', now()->startOfMonth()->toDateString(), $today),
            'outstanding' => (float) $this->reports->invoices('sales')->sum(\DB::raw('total - paid')),
            'open_quotations' => Document::where('portal', 'sales')->where('type', 'quotation')
                ->whereIn('status', ['draft', 'sent', 'accepted'])->count(),
            'recent' => Document::with('customer:id,name')->where('portal', 'sales')->latest('id')->limit(8)
                ->get(['id', 'number', 'type', 'status', 'customer_id', 'date', 'total']),
        ]);
    }

    public function report(Request $request): JsonResponse
    {
        $range = $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $from = $range['from'] ?? now()->startOfMonth()->toDateString();
        $to = $range['to'] ?? now()->toDateString();

        return response()->json([
            'from' => $from,
            'to' => $to,
            'summary' => $this->reports->summary('sales', $from, $to),
            'bills' => $this->reports->invoices('sales')
                ->with('customer:id,name')
                ->whereDate('date', '>=', $from)
                ->whereDate('date', '<=', $to)
                ->orderBy('date')->orderBy('id')
                ->get(['id', 'number', 'status', 'customer_id', 'date', 'total', 'paid']),
        ]);
    }
}
