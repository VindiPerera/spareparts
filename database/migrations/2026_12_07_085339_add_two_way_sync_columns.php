<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Two-way sync: customers and documents get an identity that is the same on every computer,
 * and the online copy remembers what was changed online since the shop last pulled.
 */
return new class extends Migration
{
    public function up(): void
    {
        foreach (['customers', 'documents'] as $table) {
            Schema::table($table, function (Blueprint $table) {
                $table->uuid('uuid')->nullable()->unique();
                $table->boolean('changed_online')->default(false);
            });

            DB::table($table)->whereNull('uuid')->orderBy('id')->each(
                fn ($row) => DB::table($table)->where('id', $row->id)->update(['uuid' => (string) Str::uuid()])
            );
        }

        Schema::create('sync_deletions', function (Blueprint $table) {
            $table->id();
            $table->string('table', 30);
            $table->uuid('uuid');
            $table->timestamp('deleted_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sync_deletions');

        foreach (['customers', 'documents'] as $table) {
            Schema::table($table, function (Blueprint $table) {
                $table->dropUnique(['uuid']);
                $table->dropColumn(['uuid', 'changed_online']);
            });
        }
    }
};
