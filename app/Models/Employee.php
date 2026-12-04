<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Employee extends Model
{
    protected $fillable = [
        'name', 'employee_no', 'designation', 'nic', 'phone', 'joined_on',
        'basic_salary', 'allowance', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'joined_on' => 'date:Y-m-d',
            'basic_salary' => 'float',
            'allowance' => 'float',
            'is_active' => 'boolean',
        ];
    }

    public function payslips(): HasMany
    {
        return $this->hasMany(Payslip::class);
    }
}
