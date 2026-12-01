<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StockMovement extends Model
{
    protected $fillable = ['product_id', 'document_id', 'user_id', 'quantity', 'reason'];

    protected function casts(): array
    {
        return ['quantity' => 'float'];
    }
}
