<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\ReportService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class OverviewController extends Controller
{
    public function __invoke(Request $request, ReportService $reports)
    {
        $range = $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $from = $range['from'] ?? now()->startOfMonth()->toDateString();
        $to = $range['to'] ?? now()->toDateString();

        return Inertia::render('Admin/Overview', [
            'from' => $from,
            'to' => $to,
            'daily' => $reports->daily(null),
            'reports' => collect(config('portals'))->map(fn ($config, $key) => $reports->summary($key, $from, $to)),
        ]);
    }
}
