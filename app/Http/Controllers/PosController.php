<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\Product;
use App\Models\Setting;
use App\Services\BillingService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/** Spare parts counter sales. */
class PosController extends Controller
{
    public function index()
    {
        return Inertia::render('Spares/Pos', [
            'products' => Product::where('type', 'spare')->where('is_active', true)->orderBy('name')
                ->get(['id', 'name', 'sku', 'unit_price', 'stock_qty', 'reorder_level']),
            'customers' => Customer::orderBy('name')->get(['id', 'name', 'phone', 'vehicle_no']),
            'taxRate' => (float) Setting::allValues()['tax_rate'],
            'defaultLevel' => Setting::lowStockLevel(),
        ]);
    }

    public function store(Request $request, BillingService $billing)
    {
        $data = $request->validate([
            'customer_id' => ['nullable', 'exists:customers,id'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'method' => ['required', Rule::in(['cash', 'card', 'bank', 'cheque'])],
            'tendered' => ['nullable', 'numeric', 'min:0'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.product_id' => ['required', Rule::exists('products', 'id')->where('type', 'spare')->where('is_active', true)],
            'items.*.quantity' => ['required', 'numeric', 'min:0.01', 'max:1000000'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0', 'max:999999999'],
        ], ['items.required' => 'The cart is empty.']);

        $names = Product::whereIn('id', array_column($data['items'], 'product_id'))->pluck('name', 'id');

        $bill = DB::transaction(function () use ($request, $billing, $data, $names) {
            $bill = $billing->save('spares', 'invoice', [
                'customer_id' => $data['customer_id'] ?? null,
                'date' => now()->toDateString(),
                'discount' => $data['discount'] ?? 0,
                'tax_rate' => (float) Setting::allValues()['tax_rate'],
                'items' => array_map(fn ($item) => [
                    ...$item,
                    'kind' => 'spare',
                    'description' => $names[$item['product_id']],
                ], $data['items']),
            ], $request->user());

            // Anything above the total is change; anything below stays as credit.
            $paid = min((float) ($data['tendered'] ?? 0), $bill->total);

            if ($paid < $bill->total && ! $bill->customer_id) {
                throw ValidationException::withMessages([
                    'tendered' => 'Select a customer to sell on credit, or take the full amount.',
                ]);
            }

            if ($paid > 0) {
                $billing->addPayment($bill, ['amount' => $paid, 'method' => $data['method']], $request->user());
            }

            return $bill;
        });

        $change = max(0, round((float) ($data['tendered'] ?? 0) - $bill->total, 2));
        $message = "{$bill->number} saved.".($change > 0 ? ' Change: '.number_format($change, 2) : '');

        return redirect("/spares/invoices/{$bill->id}")->with('success', $message);
    }
}
