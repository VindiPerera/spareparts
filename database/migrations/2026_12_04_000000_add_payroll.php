<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('employees', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('employee_no', 30)->nullable()->unique();
            $table->string('designation', 100)->nullable();
            $table->string('nic', 30)->nullable();
            $table->string('phone', 30)->nullable();
            $table->date('joined_on')->nullable();
            $table->decimal('basic_salary', 14, 2);
            $table->decimal('allowance', 14, 2)->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // Name and salary are copied onto each payslip, so later changes never alter old payslips.
        Schema::create('payslips', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained()->restrictOnDelete();
            $table->char('period', 7); // YYYY-MM
            $table->string('employee_name');
            $table->string('designation', 100)->nullable();
            $table->decimal('basic_salary', 14, 2);
            $table->decimal('leave_days', 4, 1)->default(0);
            $table->decimal('leave_deduction', 14, 2)->default(0);
            $table->decimal('allowance', 14, 2)->default(0);
            $table->decimal('bonus', 14, 2)->default(0);
            $table->decimal('net_salary', 14, 2);
            $table->string('notes', 1000)->nullable();
            $table->timestamps();

            $table->unique(['employee_id', 'period']);
            $table->index('period');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payslips');
        Schema::dropIfExists('employees');
    }
};
