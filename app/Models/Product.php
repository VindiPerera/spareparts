<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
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

    /** Parts at or below their minimum level (their own, or else the default). */
    public function scopeLowStock(Builder $query, float $default): void
    {
        $query->where('type', 'spare')->whereRaw('stock_qty <= COALESCE(reorder_level, ?)', [$default]);
    }
}
