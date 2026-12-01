<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StockMovement extends Model
{
    protected $fillable = [
        'product_id', 'document_id', 'stock_receipt_id', 'user_id',
        'type', 'quantity', 'balance_after', 'reason', 'note',
    ];

    protected function casts(): array
    {
        return ['quantity' => 'float', 'balance_after' => 'float'];
    }

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
