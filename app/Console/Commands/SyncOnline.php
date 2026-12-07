<?php

namespace App\Console\Commands;

use App\Services\OnlineSync;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Throwable;

/**
 * Run every few minutes by the Windows scheduled task. Does nothing, quietly, when sync is switched
 * off or there is no internet, so the shop never has to think about it.
 */
class SyncOnline extends Command
{
    protected $signature = 'sync:online';

    protected $description = 'Two-way sync with the online system when it can be reached';

    public function handle(OnlineSync $sync): int
    {
        if (! $sync->isAutomatic()) {
            return self::SUCCESS;
        }

        $lock = Cache::lock('online-sync', 900);

        // A manual sync is already running.
        if (! $lock->get()) {
            return self::SUCCESS;
        }

        try {
            $sync->remember($sync->sync(), 'automatic sync');
            $this->info('Synced.');
        } catch (Throwable $e) {
            report($e);
            $offline = str_starts_with($e->getMessage(), 'Could not reach the website');
            $sync->recordFailure($offline ? 'No internet connection. Will try again automatically.' : mb_strimwidth($e->getMessage(), 0, 400, '...'));
            $this->warn($e->getMessage());
        } finally {
            $lock->release();
        }

        return self::SUCCESS;
    }
}
