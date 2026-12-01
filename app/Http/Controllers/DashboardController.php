<?php

namespace App\Http\Controllers;

use App\Models\Document;
use App\Models\Product;
use App\Services\ReportService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class DashboardController extends Controller
{
    public function __invoke(Request $request, ReportService $reports)
    {
        $portal = $request->segment(1);
        $today = now()->toDateString();

        return Inertia::render('Portal/Dashboard', [
            'today' => $reports->summary($portal, $today, $today),
            'month' => $reports->summary($portal, now()->startOfMonth()->toDateString(), $today),
            'outstanding' => (float) $reports->invoices($portal)->sum(\DB::raw('total - paid')),
            'openQuotations' => $portal === 'sales'
                ? Document::where('portal', $portal)->where('type', 'quotation')->whereIn('status', ['draft', 'sent', 'accepted'])->count()
                : null,
            'recent' => Document::with('customer:id,name')->where('portal', $portal)->latest('id')->limit(8)->get(),
            'lowStock' => config("portals.$portal.tracks_stock")
                ? Product::where('type', 'spare')->where('is_active', true)->whereColumn('stock_qty', '<=', 'reorder_level')->orderBy('stock_qty')->limit(10)->get()
                : [],
        ]);
    }
}
