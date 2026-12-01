<?php

namespace App\Http\Controllers;

use App\Services\ReportService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ReportController extends Controller
{
    public function __invoke(Request $request, ReportService $reports)
    {
        $portal = $request->segment(1);

        $range = $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $from = $range['from'] ?? now()->startOfMonth()->toDateString();
        $to = $range['to'] ?? now()->toDateString();

        return Inertia::render('Reports/Index', [
            'from' => $from,
            'to' => $to,
            'summary' => $reports->summary($portal, $from, $to),
            'bills' => $reports->invoices($portal)
                ->with('customer:id,name')
                ->whereDate('date', '>=', $from)
                ->whereDate('date', '<=', $to)
                ->orderBy('date')->orderBy('id')
                ->get(),
        ]);
    }
}
