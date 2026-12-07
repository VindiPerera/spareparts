<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveQuotationRequest;
use App\Http\Resources\QuotationResource;
use App\Models\Customer;
use App\Models\Document;
use App\Models\Product;
use App\Models\Setting;
use App\Services\BillingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/** Sales quotations for the mobile app. Signed-in users must be allowed into the sales portal. */
class QuotationController extends Controller
{
    public function __construct(private BillingService $billing) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->query('search'));
        $status = (string) $request->query('status');

        return QuotationResource::collection(
            Document::query()
                ->with('customer:id,name,phone,vehicle_no')
                ->where('portal', 'sales')
                ->where('type', 'quotation')
                ->when($status !== '', fn ($q) => $q->where('status', $status))
                ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q
                    ->where('number', 'like', "%$search%")
                    ->orWhere('vehicle_no', 'like', "%$search%")
                    ->orWhereHas('customer', fn ($q) => $q
                        ->where('name', 'like', "%$search%")
                        ->orWhere('phone', 'like', "%$search%"))))
                ->latest('id')
                ->paginate(20)
                ->withQueryString()
        );
    }

    /** Customers, catalogue and defaults needed to fill in the quotation form. */
    public function formData(): JsonResponse
    {
        $settings = Setting::allValues();

        return response()->json([
            'customers' => Customer::orderBy('name')->get(['id', 'name', 'phone', 'vehicle_no']),
            'catalog' => Product::whereIn('type', config('portals.sales.item_types'))
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'type', 'name', 'sku', 'unit_price']),
            'defaults' => [
                'date' => now()->toDateString(),
                'due_date' => now()->addDays((int) $settings['quotation_validity_days'])->toDateString(),
                'tax_rate' => (float) $settings['tax_rate'],
            ],
        ]);
    }

    public function store(SaveQuotationRequest $request): JsonResponse
    {
        $document = $this->billing->save('sales', 'quotation', $request->validated(), $request->user());

        return $this->respond($document, 201);
    }

    public function show(Document $document): QuotationResource
    {
        $this->ensureQuotation($document);

        return new QuotationResource($document->load(['items', 'customer', 'convertedInvoice:id,number,converted_from_id']));
    }

    public function update(SaveQuotationRequest $request, Document $document): JsonResponse
    {
        $this->ensureQuotation($document);

        $this->billing->save('sales', 'quotation', $request->validated(), $request->user(), $document);

        return $this->respond($document);
    }

    public function destroy(Document $document): JsonResponse
    {
        $this->ensureQuotation($document);

        if ($document->status === 'converted') {
            return response()->json(['message' => 'A converted quotation cannot be deleted.'], 422);
        }

        $document->delete();

        return response()->json(['message' => 'Quotation deleted.']);
    }

    public function status(Request $request, Document $document): JsonResponse
    {
        $this->ensureQuotation($document);
        abort_if($document->status === 'converted', 403, 'A converted quotation cannot change status.');

        $document->update($request->validate([
            'status' => ['required', Rule::in(['draft', 'sent', 'accepted', 'rejected'])],
        ]));

        return $this->respond($document);
    }

    public function convert(Request $request, Document $document): JsonResponse
    {
        $this->ensureQuotation($document);

        $invoice = $this->billing->convertToInvoice($document, $request->user());

        return response()->json(['invoice' => $invoice->only(['id', 'number', 'total'])], 201);
    }

    private function ensureQuotation(Document $document): void
    {
        abort_if($document->portal !== 'sales' || $document->type !== 'quotation', 404);
    }

    private function respond(Document $document, int $status = 200): JsonResponse
    {
        return (new QuotationResource($document->fresh()->load(['items', 'customer'])))
            ->response()
            ->setStatusCode($status);
    }
}
