<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\Document;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Setting;
use App\Services\BillingService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/** Quotations and invoices. The URL gives the portal and the document type. */
class DocumentController extends Controller
{
    public function __construct(private BillingService $billing) {}

    public function index(Request $request)
    {
        [$portal, $type] = $this->context($request);
        $search = trim((string) $request->query('search'));
        $status = (string) $request->query('status');

        return Inertia::render('Documents/Index', [
            'type' => $type,
            'search' => $search,
            'status' => $status,
            'documents' => Document::query()
                ->with('customer:id,name,phone')
                ->where('portal', $portal)
                ->where('type', $type)
                ->when($status !== '', fn ($q) => $q->where('status', $status))
                ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q
                    ->where('number', 'like', "%$search%")
                    ->orWhere('vehicle_no', 'like', "%$search%")
                    ->orWhereHas('customer', fn ($q) => $q
                        ->where('name', 'like', "%$search%")
                        ->orWhere('phone', 'like', "%$search%"))))
                ->latest('id')
                ->paginate(20)
                ->withQueryString(),
        ]);
    }

    public function create(Request $request)
    {
        [$portal, $type] = $this->context($request);

        return $this->form($portal, $type);
    }

    public function edit(Request $request, Document $document)
    {
        [$portal, $type] = $this->context($request, $document);
        abort_unless($document->isEditable(), 403, 'This document can no longer be edited.');

        return $this->form($portal, $type, $document->load('items'));
    }

    public function store(Request $request)
    {
        [$portal, $type] = $this->context($request);
        $data = $this->validated($request, $portal);

        $document = $this->billing->save($portal, $type, $data, $request->user());

        return redirect($this->url($document))->with('success', "{$document->number} created.");
    }

    public function update(Request $request, Document $document)
    {
        [$portal, $type] = $this->context($request, $document);

        $this->billing->save($portal, $type, $this->validated($request, $portal), $request->user(), $document);

        return redirect($this->url($document))->with('success', "{$document->number} updated.");
    }

    public function show(Request $request, Document $document)
    {
        $this->context($request, $document);

        return Inertia::render('Documents/Show', [
            'document' => $document->load([
                'items', 'payments', 'customer', 'user:id,name',
                'source:id,number', 'convertedInvoice:id,number,converted_from_id',
            ]),
            'editable' => $document->isEditable(),
            'methods' => Payment::METHODS,
            // Printed on the on-screen copy of the bill.
            'company' => Arr::only(Setting::allValues(), [
                'business_name', 'address', 'phone', 'email', 'website', 'registration_no', 'footer_note',
                'quotation_terms', 'invoice_terms',
            ]),
        ]);
    }

    public function destroy(Request $request, Document $document)
    {
        [$portal] = $this->context($request, $document);

        if ($document->status === 'converted') {
            return back()->withErrors(['document' => 'A converted quotation cannot be deleted.']);
        }

        $document->delete();

        return redirect("/$portal/quotations")->with('success', 'Quotation deleted.');
    }

    public function status(Request $request, Document $document)
    {
        $this->context($request, $document);
        abort_if($document->status === 'converted', 403);

        $data = $request->validate(['status' => ['required', Rule::in(['draft', 'sent', 'accepted', 'rejected'])]]);
        $document->update($data);

        return back()->with('success', 'Status updated.');
    }

    public function convert(Request $request, Document $document)
    {
        $this->context($request, $document);
        $invoice = $this->billing->convertToInvoice($document, $request->user());

        return redirect($this->url($invoice))->with('success', "Invoice {$invoice->number} created from {$document->number}.");
    }

    public function payment(Request $request, Document $document)
    {
        $this->context($request, $document);

        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01'],
            'method' => ['required', Rule::in(Payment::METHODS)],
            'paid_on' => ['required', 'date_format:Y-m-d'],
            'reference' => ['nullable', 'string', 'max:100'],
        ]);

        $this->billing->addPayment($document, $data, $request->user());

        return back()->with('success', 'Payment recorded.');
    }

    public function void(Request $request, Document $document)
    {
        $this->context($request, $document);
        $this->billing->void($document, $request->user());

        return back()->with('success', "{$document->number} voided.");
    }

    /** Opens the PDF in the browser, or downloads it with ?download=1. */
    public function pdf(Request $request, Document $document)
    {
        $this->context($request, $document);

        return $this->renderPdf($document, $request->query('format') === 'receipt', $request->boolean('download'));
    }

    /** Shared by the website and the mobile app's signed PDF link. */
    public function renderPdf(Document $document, bool $receipt, bool $download)
    {
        $document->load(['items', 'payments', 'customer', 'user:id,name']);
        $settings = Setting::allValues();

        $pdf = Pdf::loadView($receipt ? 'pdf.receipt' : 'pdf.document', [
            'document' => $document,
            'settings' => $settings,
            'label' => config("portals.{$document->portal}.labels.{$document->type}"),
            'logo' => $this->imageData(Setting::logoFile($settings)),
            'headerImage' => $settings['header_image'] ? $this->imageData('uploads/'.$settings['header_image']) : null,
        ]);

        // Embed only the characters used, which keeps the files small.
        $pdf->setOption('isFontSubsettingEnabled', true);

        if ($receipt) {
            // 80mm thermal paper; the height grows with the number of lines.
            $pdf->setPaper([0, 0, 226.77, 200 + $document->items->count() * 32 + 120]);
        } else {
            $pdf->setPaper('a4');
        }

        $filename = $document->number.'.pdf';

        return $download ? $pdf->download($filename) : $pdf->stream($filename);
    }

    private function form(string $portal, string $type, ?Document $document = null)
    {
        $settings = Setting::allValues();

        return Inertia::render('Documents/Form', [
            'type' => $type,
            'document' => $document,
            'customers' => Customer::orderBy('name')->get(['id', 'name', 'phone', 'vehicle_no']),
            'catalog' => Product::whereIn('type', config("portals.$portal.item_types"))
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'type', 'name', 'sku', 'unit_price']),
            'defaults' => [
                'date' => now()->toDateString(),
                'due_date' => $type === 'quotation'
                    ? now()->addDays((int) $settings['quotation_validity_days'])->toDateString()
                    : null,
                'tax_rate' => (float) $settings['tax_rate'],
            ],
        ]);
    }

    private function validated(Request $request, string $portal): array
    {
        $types = config("portals.$portal.item_types");

        return $request->validate([
            'customer_id' => ['required', 'exists:customers,id'],
            'date' => ['required', 'date_format:Y-m-d'],
            'due_date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date'],
            'vehicle_no' => ['nullable', 'string', 'max:30'],
            'vehicle_model' => ['nullable', 'string', 'max:100'],
            'mileage' => ['nullable', 'string', 'max:30'],
            'technician' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'discount_percent' => ['nullable', 'numeric', 'between:0,100'],
            'tax_rate' => ['nullable', 'numeric', 'between:0,100'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.product_id' => ['nullable', Rule::exists('products', 'id')->whereIn('type', $types)],
            'items.*.kind' => ['required', Rule::in($types)],
            'items.*.description' => ['required', 'string', 'max:500'],
            'items.*.technician' => ['nullable', 'string', 'max:100'],
            'items.*.quantity' => ['required', 'numeric', 'min:0.01', 'max:1000000'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0', 'max:999999999'],
        ], [
            'customer_id.required' => 'Select a customer.',
            'items.required' => 'Add at least one line.',
        ], [
            'items.*.description' => 'description',
            'items.*.quantity' => 'quantity',
            'items.*.unit_price' => 'price',
        ]);
    }

    /** @return array{0: string, 1: string} portal and document type */
    private function context(Request $request, ?Document $document = null): array
    {
        $portal = $request->segment(1);
        $type = $request->segment(2) === 'quotations' ? 'quotation' : 'invoice';

        // A portal can never open another portal's documents.
        abort_if($document && ($document->portal !== $portal || $document->type !== $type), 404);

        return [$portal, $type];
    }

    private function url(Document $document): string
    {
        return "/{$document->portal}/{$document->type}s/{$document->id}";
    }

    private function imageData(string $file): ?string
    {
        $path = public_path($file);

        if (! is_file($path)) {
            return null;
        }

        return 'data:'.mime_content_type($path).';base64,'.base64_encode(file_get_contents($path));
    }
}
