<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DocumentItem extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'product_id', 'kind', 'description', 'technician', 'quantity', 'unit_price', 'total',
    ];

    protected function casts(): array
    {
        return ['quantity' => 'float', 'unit_price' => 'float', 'total' => 'float'];
    }

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }
}
