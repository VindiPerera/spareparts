<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Goods received from suppliers (GRN).
        Schema::create('stock_receipts', function (Blueprint $table) {
            $table->id();
            $table->string('number', 30)->unique();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('supplier', 150)->nullable()->index();
            $table->string('supplier_invoice_no', 60)->nullable();
            $table->date('date')->index();
            $table->string('notes', 1000)->nullable();
            $table->decimal('total', 14, 2)->default(0);
            $table->timestamps();
        });

        Schema::create('stock_receipt_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_receipt_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('description', 500);
            $table->decimal('quantity', 14, 2);
            $table->decimal('cost_price', 14, 2);
            $table->decimal('total', 14, 2);
        });

        Schema::table('stock_movements', function (Blueprint $table) {
            // opening, sale, void, receipt or adjustment
            $table->string('type', 20)->default('adjustment')->index();
            $table->decimal('balance_after', 14, 2)->nullable();
            $table->string('note', 255)->nullable();
            $table->foreignId('stock_receipt_id')->nullable()->constrained()->nullOnDelete();
        });

        // Fill the new columns for movements recorded before this change.
        // Balances are worked backwards from today's stock, newest movement first.
        $balances = DB::table('products')->pluck('stock_qty', 'id')->map(fn ($qty) => (float) $qty)->all();

        foreach (DB::table('stock_movements')->orderByDesc('id')->get() as $movement) {
            $balance = $balances[$movement->product_id];
            $balances[$movement->product_id] = round($balance - $movement->quantity, 2);

            DB::table('stock_movements')->where('id', $movement->id)->update([
                'balance_after' => $balance,
                'type' => match (true) {
                    str_starts_with($movement->reason, 'Sale ') => 'sale',
                    str_starts_with($movement->reason, 'Void ') => 'void',
                    $movement->reason === 'Opening stock' => 'opening',
                    default => 'adjustment',
                },
            ]);
        }

        // An empty minimum level now means "use the default from Stock Settings".
        Schema::table('products', function (Blueprint $table) {
            $table->decimal('reorder_level', 14, 2)->nullable()->default(null)->change();
        });

        DB::table('products')->where('reorder_level', 0)->update(['reorder_level' => null]);
    }

    public function down(): void
    {
        DB::table('products')->whereNull('reorder_level')->update(['reorder_level' => 0]);

        Schema::table('products', function (Blueprint $table) {
            $table->decimal('reorder_level', 14, 2)->default(0)->nullable(false)->change();
        });

        Schema::table('stock_movements', function (Blueprint $table) {
            $table->dropConstrainedForeignId('stock_receipt_id');
            $table->dropIndex(['type']);
            $table->dropColumn(['type', 'balance_after', 'note']);
        });

        Schema::dropIfExists('stock_receipt_items');
        Schema::dropIfExists('stock_receipts');
    }
};
