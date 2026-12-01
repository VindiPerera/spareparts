<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Goods received from a supplier. */
class StockReceipt extends Model
{
    protected $fillable = ['number', 'user_id', 'supplier', 'supplier_invoice_no', 'date', 'notes', 'total'];

    protected function casts(): array
    {
        return ['date' => 'date:Y-m-d', 'total' => 'float'];
    }

    public function items()
    {
        return $this->hasMany(StockReceiptItem::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
