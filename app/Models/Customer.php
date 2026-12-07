<?php

namespace App\Models;

use App\Models\Concerns\SyncsBothWays;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Customer extends Model
{
    use SyncsBothWays;

    protected $fillable = ['name', 'phone', 'email', 'address', 'vehicle_no', 'notes'];

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }
}
