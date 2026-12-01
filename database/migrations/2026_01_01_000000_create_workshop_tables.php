<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 20)->default('sales')->index();
            $table->boolean('is_active')->default(true);
        });

        Schema::create('settings', function (Blueprint $table) {
            $table->string('key')->primary();
            $table->text('value')->nullable();
        });

        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->string('name')->index();
            $table->string('phone', 30)->nullable()->index();
            $table->string('email')->nullable();
            $table->string('address', 500)->nullable();
            $table->string('vehicle_no', 30)->nullable()->index();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        // Products, services, labour fees and spare parts, separated by "type".
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('type', 20)->index();
            $table->string('name')->index();
            $table->string('sku', 60)->nullable()->unique();
            $table->string('description', 500)->nullable();
            $table->decimal('unit_price', 14, 2)->default(0);
            $table->decimal('cost_price', 14, 2)->default(0);
            $table->decimal('stock_qty', 14, 2)->default(0);
            $table->decimal('reorder_level', 14, 2)->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('sequences', function (Blueprint $table) {
            $table->string('prefix', 10)->primary();
            $table->unsignedBigInteger('last_number')->default(0);
        });

        Schema::create('documents', function (Blueprint $table) {
            $table->id();
            $table->string('number', 30)->unique();
            $table->string('portal', 20);
            $table->string('type', 20);
            $table->string('status', 20);
            $table->foreignId('customer_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('converted_from_id')->nullable()->unique()->constrained('documents')->nullOnDelete();
            $table->date('date')->index();
            $table->date('due_date')->nullable();
            $table->string('vehicle_no', 30)->nullable();
            $table->string('vehicle_model', 100)->nullable();
            $table->string('mileage', 30)->nullable();
            $table->string('technician', 100)->nullable();
            $table->text('notes')->nullable();
            $table->decimal('subtotal', 14, 2)->default(0);
            $table->decimal('discount', 14, 2)->default(0);
            $table->decimal('tax_rate', 5, 2)->default(0);
            $table->decimal('tax', 14, 2)->default(0);
            $table->decimal('total', 14, 2)->default(0);
            $table->decimal('paid', 14, 2)->default(0);
            $table->timestamps();

            $table->index(['portal', 'type', 'status']);
        });

        Schema::create('document_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('document_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('kind', 20);
            $table->string('description', 500);
            $table->string('technician', 100)->nullable();
            $table->decimal('quantity', 14, 2);
            $table->decimal('unit_price', 14, 2);
            $table->decimal('total', 14, 2);
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('document_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('amount', 14, 2);
            $table->string('method', 20);
            $table->date('paid_on')->index();
            $table->string('reference', 100)->nullable();
            $table->timestamps();
        });

        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('document_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('quantity', 14, 2);
            $table->string('reason', 100);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['stock_movements', 'payments', 'document_items', 'documents', 'sequences', 'products', 'customers', 'settings'] as $table) {
            Schema::dropIfExists($table);
        }

        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['role']);
            $table->dropColumn(['role', 'is_active']);
        });
    }
};
