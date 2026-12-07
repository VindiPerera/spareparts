<?php

namespace App\Models\Concerns;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Gives a record the same identity (uuid) on the shop computer and online, marks it as changed
 * since the last sync, and remembers deletions so the other side can delete it too.
 */
trait SyncsBothWays
{
    public static function bootSyncsBothWays(): void
    {
        static::saving(function ($model) {
            $model->uuid ??= (string) Str::uuid();
            $model->changed_online = true;
        });

        static::deleted(function ($model) {
            if ($model->uuid) {
                DB::table('sync_deletions')->insert(['table' => $model->getTable(), 'uuid' => $model->uuid]);
            }
        });
    }
}
