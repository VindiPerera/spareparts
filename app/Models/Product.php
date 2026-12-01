<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    protected $fillable = [
        'type', 'name', 'sku', 'description', 'unit_price', 'cost_price',
        'stock_qty', 'reorder_level', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'unit_price' => 'float',
            'cost_price' => 'float',
            'stock_qty' => 'float',
            'reorder_level' => 'float',
            'is_active' => 'boolean',
        ];
    }
}
