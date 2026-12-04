<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/** One employee's salary for one month. */
class Payslip extends Model
{
    /** A month always counts as 30 days when working out the daily salary. */
    public const DAYS_PER_MONTH = 30;

    protected $fillable = [
        'employee_id', 'period', 'employee_name', 'designation', 'basic_salary',
        'leave_days', 'allowance', 'bonus', 'notes',
    ];

    protected $appends = ['number', 'daily_salary', 'month_name'];

    protected function casts(): array
    {
        return [
            'basic_salary' => 'float',
            'leave_days' => 'float',
            'leave_deduction' => 'float',
            'allowance' => 'float',
            'bonus' => 'float',
            'net_salary' => 'float',
        ];
    }

    protected static function booted(): void
    {
        static::saving(fn (self $payslip) => $payslip->calculate());
    }

    /**
     * Net salary = basic - leave deduction + allowance + bonus.
     * The deduction is rounded once, so 30 days of leave takes off exactly the basic salary.
     */
    public function calculate(): void
    {
        $this->leave_deduction = round($this->basic_salary * (float) $this->leave_days / self::DAYS_PER_MONTH, 2);
        $this->net_salary = round($this->basic_salary - $this->leave_deduction + (float) $this->allowance + (float) $this->bonus, 2);
    }

    public function getNumberAttribute(): string
    {
        return sprintf('PS-%s-%03d', str_replace('-', '', $this->period), $this->employee_id);
    }

    public function getDailySalaryAttribute(): float
    {
        return round($this->basic_salary / self::DAYS_PER_MONTH, 2);
    }

    public function getMonthNameAttribute(): string
    {
        return Carbon::createFromFormat('!Y-m', $this->period)->format('F Y');
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }
}
