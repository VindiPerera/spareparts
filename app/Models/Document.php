<?php

namespace App\Models;

use App\Models\Concerns\SyncsBothWays;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/** A quotation, invoice, repair invoice or spare parts bill. */
class Document extends Model
{
    use SyncsBothWays;

    protected $fillable = [
        'number', 'portal', 'type', 'status', 'customer_id', 'user_id', 'converted_from_id',
        'date', 'due_date', 'vehicle_no', 'vehicle_model', 'mileage', 'technician', 'notes',
        'subtotal', 'discount', 'discount_percent', 'discount_percent_amount', 'tax_rate', 'tax', 'total', 'paid',
    ];

    protected $appends = ['balance'];

    protected function casts(): array
    {
        return [
            'date' => 'date:Y-m-d',
            'due_date' => 'date:Y-m-d',
            'subtotal' => 'float',
            'discount' => 'float',
            'discount_percent' => 'float',
            'discount_percent_amount' => 'float',
            'tax_rate' => 'float',
            'tax' => 'float',
            'total' => 'float',
            'paid' => 'float',
        ];
    }

    public function getBalanceAttribute(): float
    {
        if ($this->type !== 'invoice' || $this->status === 'void') {
            return 0.0;
        }

        return round($this->total - $this->paid, 2);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(DocumentItem::class)->orderBy('id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class)->orderBy('id');
    }

    /** The quotation this invoice was created from. */
    public function source(): BelongsTo
    {
        return $this->belongsTo(self::class, 'converted_from_id');
    }

    /** The invoice created from this quotation. */
    public function convertedInvoice(): HasOne
    {
        return $this->hasOne(self::class, 'converted_from_id');
    }

    public function isEditable(): bool
    {
        if ($this->type === 'quotation') {
            return $this->status !== 'converted';
        }

        // Counter bills move stock, so they are voided and re-billed instead of edited.
        return $this->portal !== 'spares' && $this->status === 'unpaid';
    }
}
