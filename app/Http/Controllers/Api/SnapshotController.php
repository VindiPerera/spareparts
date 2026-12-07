<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\QuotationResource;
use App\Models\Customer;
use App\Models\Document;
use App\Models\Product;
use Illuminate\Http\JsonResponse;

/**
 * Everything the mobile app keeps on the phone for offline use, in one request.
 * Documents are limited to the most recent, so the download stays small.
 */
class SnapshotController extends Controller
{
    private const DOCUMENT_LIMIT = 300;

    public function __invoke(DashboardController $dashboard): JsonResponse
    {
        $documents = fn (string $type) => QuotationResource::collection(
            Document::query()
                ->with(['items', 'payments', 'customer:id,name,phone,vehicle_no', 'convertedInvoice:id,number,converted_from_id', 'source:id,number'])
                ->where('portal', 'sales')
                ->where('type', $type)
                ->latest('id')
                ->limit(self::DOCUMENT_LIMIT)
                ->get()
        )->resolve();

        return response()->json([
            'synced_at' => now()->toIso8601String(),
            'customers' => Customer::orderBy('name')->get(['id', 'name', 'phone', 'email', 'address', 'vehicle_no', 'notes']),
            'items' => Product::whereIn('type', config('portals.sales.item_types'))->orderBy('name')
                ->get(['id', 'type', 'name', 'sku', 'description', 'unit_price', 'is_active']),
            'quotations' => $documents('quotation'),
            'invoices' => $documents('invoice'),
            'dashboard' => $dashboard->dashboard()->getData(true),
            'defaults' => app(QuotationController::class)->formData()->getData(true)['defaults'],
        ]);
    }
}
