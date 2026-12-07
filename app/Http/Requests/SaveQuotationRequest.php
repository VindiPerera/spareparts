<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveQuotationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $types = config('portals.sales.item_types');

        return [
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
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'customer_id.required' => 'Select a customer.',
            'items.required' => 'Add at least one line.',
        ];
    }
}
