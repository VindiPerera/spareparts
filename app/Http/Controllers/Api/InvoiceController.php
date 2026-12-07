<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveQuotationRequest;
use App\Http\Resources\QuotationResource;
use App\Models\Document;
use App\Models\Payment;
use App\Services\BillingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/** Sales invoices for the mobile app. */
class InvoiceController extends Controller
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
                ->where('type', 'invoice')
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

    public function store(SaveQuotationRequest $request): JsonResponse
    {
        $document = $this->billing->save('sales', 'invoice', $request->validated(), $request->user());

        return $this->respond($document, 201);
    }

    public function show(Document $document): QuotationResource
    {
        $this->ensureInvoice($document);

        return new QuotationResource($document->load(['items', 'payments', 'customer', 'source:id,number']));
    }

    public function update(SaveQuotationRequest $request, Document $document): JsonResponse
    {
        $this->ensureInvoice($document);

        $this->billing->save('sales', 'invoice', $request->validated(), $request->user(), $document);

        return $this->respond($document);
    }

    public function payment(Request $request, Document $document): JsonResponse
    {
        $this->ensureInvoice($document);

        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01'],
            'method' => ['required', Rule::in(Payment::METHODS)],
            'paid_on' => ['nullable', 'date_format:Y-m-d'],
            'reference' => ['nullable', 'string', 'max:100'],
        ]);

        $this->billing->addPayment($document, $data, $request->user());

        return $this->respond($document);
    }

    public function void(Request $request, Document $document): JsonResponse
    {
        $this->ensureInvoice($document);

        $this->billing->void($document, $request->user());

        return $this->respond($document);
    }

    private function ensureInvoice(Document $document): void
    {
        abort_if($document->portal !== 'sales' || $document->type !== 'invoice', 404);
    }

    private function respond(Document $document, int $status = 200): JsonResponse
    {
        return (new QuotationResource($document->fresh()->load(['items', 'payments', 'customer', 'source:id,number'])))
            ->response()
            ->setStatusCode($status);
    }
}
