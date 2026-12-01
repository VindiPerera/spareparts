<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StockReceiptItem extends Model
{
    public $timestamps = false;

    protected $fillable = ['product_id', 'description', 'quantity', 'cost_price', 'total'];

    protected function casts(): array
    {
        return ['quantity' => 'float', 'cost_price' => 'float', 'total' => 'float'];
    }
}
