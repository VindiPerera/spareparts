<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Setting;
use App\Models\StockMovement;
use App\Models\StockReceipt;
use App\Services\BillingService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/** Spare parts inventory: goods received, stock adjustments and alert levels. */
class StockController extends Controller
{
    private const REASONS = [
        'Stock count correction', 'Damaged', 'Lost / missing',
        'Returned to supplier', 'Returned by customer', 'Other',
    ];

    public function receipts(Request $request)
    {
        $search = trim((string) $request->query('search'));

        return Inertia::render('Spares/Receiving/Index', [
            'search' => $search,
            'receipts' => StockReceipt::query()
                ->with('user:id,name')
                ->withCount('items')
                ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q
                    ->where('number', 'like', "%$search%")
                    ->orWhere('supplier', 'like', "%$search%")
                    ->orWhere('supplier_invoice_no', 'like', "%$search%")))
                ->latest('id')
                ->paginate(20)
                ->withQueryString(),
        ]);
    }

    public function createReceipt(Request $request)
    {
        return Inertia::render('Spares/Receiving/Create', [
            'products' => $this->parts(),
            'suppliers' => StockReceipt::whereNotNull('supplier')->distinct()->orderBy('supplier')->pluck('supplier'),
            'selected' => $request->integer('product') ?: null,
        ]);
    }

    public function storeReceipt(Request $request, BillingService $billing)
    {
        $data = $request->validate([
            'date' => ['required', 'date', 'before_or_equal:today'],
            'supplier' => ['nullable', 'string', 'max:150'],
            'supplier_invoice_no' => ['nullable', 'string', 'max:60'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1', 'max:200'],
            'items.*.product_id' => ['required', Rule::exists('products', 'id')->where('type', 'spare')],
            'items.*.quantity' => ['required', 'numeric', 'min:0.01', 'max:1000000'],
            'items.*.cost_price' => ['required', 'numeric', 'min:0', 'max:999999999'],
        ], ['items.required' => 'Add at least one part.']);

        $receipt = $billing->receiveStock($data, $request->user());

        return redirect("/spares/receiving/{$receipt->id}")
            ->with('success', "{$receipt->number} saved. Stock has been updated.");
    }

    public function showReceipt(StockReceipt $receipt)
    {
        return Inertia::render('Spares/Receiving/Show', [
            'receipt' => $receipt->load('items', 'user:id,name'),
        ]);
    }

    public function adjustments(Request $request)
    {
        $type = $request->query('type');
        $search = trim((string) $request->query('search'));
        $types = ['adjustment', 'receipt', 'sale', 'void', 'opening'];

        return Inertia::render('Spares/Adjustments', [
            'products' => $this->parts(),
            'reasons' => self::REASONS,
            'selected' => $request->integer('product') ?: null,
            'type' => in_array($type, $types, true) ? $type : '',
            'search' => $search,
            'movements' => StockMovement::query()
                ->with('product:id,name,sku', 'user:id,name')
                ->when(in_array($type, $types, true), fn ($q) => $q->where('type', $type))
                ->when($search !== '', fn ($q) => $q->whereHas('product', fn ($q) => $q
                    ->where('name', 'like', "%$search%")
                    ->orWhere('sku', 'like', "%$search%")))
                ->latest('id')
                ->paginate(20)
                ->withQueryString(),
        ]);
    }

    public function storeAdjustment(Request $request, BillingService $billing)
    {
        $data = $request->validate([
            'product_id' => ['required', Rule::exists('products', 'id')->where('type', 'spare')],
            'mode' => ['required', Rule::in(['add', 'remove', 'count'])],
            // A counted quantity may be zero; adding or removing zero makes no sense.
            'quantity' => ['required', 'numeric', 'max:1000000', $request->input('mode') === 'count' ? 'min:0' : 'min:0.01'],
            'reason' => ['required', Rule::in(self::REASONS)],
            'note' => ['nullable', 'required_if:reason,Other', 'string', 'max:255'],
        ], ['product_id.required' => 'Select a part.', 'note.required_if' => 'Write a note to explain "Other".']);

        $billing->adjustStock(
            (int) $data['product_id'], $data['mode'], round((float) $data['quantity'], 2),
            $data['reason'], $data['note'] ?? null, $request->user(),
        );

        return back()->with('success', 'Stock adjusted.');
    }

    public function settings()
    {
        return Inertia::render('Spares/StockSettings', [
            'level' => Setting::lowStockLevel(),
            'parts' => Product::where('type', 'spare')->orderBy('name')
                ->get(['id', 'name', 'sku', 'stock_qty', 'reorder_level']),
        ]);
    }

    public function updateSettings(Request $request)
    {
        $data = $request->validate([
            'low_stock_level' => ['required', 'numeric', 'min:0', 'max:1000000'],
            'reset_all' => ['boolean'],
            'levels' => ['array'],
            'levels.*' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
        ]);

        DB::transaction(function () use ($request, $data) {
            Setting::put('low_stock_level', (string) $data['low_stock_level']);
            $spares = Product::where('type', 'spare');

            if ($request->boolean('reset_all')) {
                $spares->update(['reorder_level' => null]);

                return;
            }

            // "levels" is keyed by part id; an empty box means "use the default".
            foreach ($data['levels'] ?? [] as $id => $level) {
                (clone $spares)->whereKey($id)->update(['reorder_level' => $level]);
            }
        });

        return back()->with('success', 'Stock settings saved.');
    }

    private function parts()
    {
        return Product::where('type', 'spare')->orderBy('name')
            ->get(['id', 'name', 'sku', 'stock_qty', 'cost_price', 'reorder_level']);
    }
}
