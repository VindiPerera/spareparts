<?php

namespace App\Http\Resources;

use App\Models\Document;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A sales quotation or invoice as the mobile app sees it.
 *
 * @mixin Document
 */
class QuotationResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            ...$this->resource->only([
                'id', 'number', 'type', 'status', 'customer_id', 'date', 'due_date', 'vehicle_no', 'vehicle_model',
                'mileage', 'technician', 'notes', 'subtotal', 'discount', 'discount_percent',
                'discount_percent_amount', 'tax_rate', 'tax', 'total', 'paid', 'balance',
            ]),
            'editable' => $this->isEditable(),
            'customer' => $this->whenLoaded('customer', fn () => $this->customer?->only(['id', 'name', 'phone', 'vehicle_no'])),
            'items' => $this->whenLoaded('items', fn () => $this->items->map->only([
                'id', 'product_id', 'kind', 'description', 'technician', 'quantity', 'unit_price', 'total',
            ])),
            'payments' => $this->whenLoaded('payments', fn () => $this->payments->map->only([
                'id', 'amount', 'method', 'paid_on', 'reference',
            ])),
            'converted_invoice' => $this->whenLoaded('convertedInvoice', fn () => $this->convertedInvoice?->only(['id', 'number'])),
            'source' => $this->whenLoaded('source', fn () => $this->source?->only(['id', 'number'])),
        ];
    }
}
