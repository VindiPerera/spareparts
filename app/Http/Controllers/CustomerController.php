<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Customers are shared by all three portals. */
class CustomerController extends Controller
{
    public function index(Request $request)
    {
        $search = trim((string) $request->query('search'));

        return Inertia::render('Customers/Index', [
            'search' => $search,
            'customers' => Customer::query()
                ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q
                    ->where('name', 'like', "%$search%")
                    ->orWhere('phone', 'like', "%$search%")
                    ->orWhere('vehicle_no', 'like', "%$search%")))
                ->orderBy('name')
                ->paginate(20)
                ->withQueryString(),
        ]);
    }

    public function store(Request $request)
    {
        $customer = Customer::create($this->validated($request));

        return back()->with('success', 'Customer added.')->with('customer_id', $customer->id);
    }

    public function update(Request $request, Customer $customer)
    {
        $customer->update($this->validated($request));

        return back()->with('success', 'Customer updated.');
    }

    public function destroy(Customer $customer)
    {
        if ($customer->documents()->exists()) {
            return back()->withErrors(['delete' => 'This customer has bills or quotations and cannot be deleted.']);
        }

        $customer->delete();

        return back()->with('success', 'Customer deleted.');
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:500'],
            'vehicle_no' => ['nullable', 'string', 'max:30'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);
    }
}
