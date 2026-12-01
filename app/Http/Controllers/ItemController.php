<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Services\BillingService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/**
 * Products and services (sales), labour fees (repair) and spare parts (POS).
 * Each portal only sees and changes its own item types.
 */
class ItemController extends Controller
{
    public function index(Request $request)
    {
        $types = $this->types($request);
        $search = trim((string) $request->query('search'));
        $type = $request->query('type');

        return Inertia::render('Items/Index', [
            'search' => $search,
            'type' => in_array($type, $types, true) ? $type : '',
            'items' => Product::query()
                ->whereIn('type', $types)
                ->when(in_array($type, $types, true), fn ($q) => $q->where('type', $type))
                ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q
                    ->where('name', 'like', "%$search%")
                    ->orWhere('sku', 'like', "%$search%")))
                ->orderBy('name')
                ->paginate(20)
                ->withQueryString(),
        ]);
    }

    public function store(Request $request, BillingService $billing)
    {
        $data = $this->validated($request);

        DB::transaction(function () use ($request, $billing, $data) {
            $opening = $data['type'] === 'spare' ? (float) ($data['stock_qty'] ?? 0) : 0;
            $item = Product::create([...$data, 'stock_qty' => 0]);

            if ($opening > 0) {
                $billing->moveStock($item->id, $opening, 'Opening stock', $request->user());
            }
        });

        return back()->with('success', 'Item added.');
    }

    public function update(Request $request, Product $item)
    {
        $this->authorizeItem($request, $item);

        // Stock only changes through sales and stock adjustments.
        $data = $this->validated($request, $item);
        unset($data['stock_qty']);
        $item->update($data);

        return back()->with('success', 'Item updated.');
    }

    public function destroy(Request $request, Product $item)
    {
        $this->authorizeItem($request, $item);
        $item->delete();

        return back()->with('success', 'Item deleted. Old bills keep their lines.');
    }

    public function adjustStock(Request $request, Product $item, BillingService $billing)
    {
        $this->authorizeItem($request, $item);

        $data = $request->validate([
            'quantity' => ['required', 'numeric', 'not_in:0', 'between:-1000000,1000000'],
            'reason' => ['required', 'string', 'max:100'],
        ]);

        $billing->moveStock($item->id, round((float) $data['quantity'], 2), $data['reason'], $request->user());

        return back()->with('success', 'Stock updated.');
    }

    private function types(Request $request): array
    {
        return config('portals.'.$request->segment(1).'.item_types');
    }

    private function authorizeItem(Request $request, Product $item): void
    {
        abort_unless(in_array($item->type, $this->types($request), true), 404);
    }

    private function validated(Request $request, ?Product $item = null): array
    {
        $data = $request->validate([
            'type' => ['required', Rule::in($this->types($request))],
            'name' => ['required', 'string', 'max:255'],
            'sku' => ['nullable', 'string', 'max:60', Rule::unique('products', 'sku')->ignore($item?->id)],
            'description' => ['nullable', 'string', 'max:500'],
            'unit_price' => ['required', 'numeric', 'min:0', 'max:999999999'],
            'cost_price' => ['nullable', 'numeric', 'min:0', 'max:999999999'],
            'stock_qty' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'reorder_level' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'is_active' => ['boolean'],
        ]);

        $data['cost_price'] = $data['cost_price'] ?? 0;
        $data['reorder_level'] = $data['reorder_level'] ?? 0;

        return $data;
    }
}
