<?php

use App\Http\Controllers\Api\SyncController;
use App\Http\Middleware\VerifySyncKey;
use Illuminate\Support\Facades\Route;

// One-way sync from the shop computer. See SYNC.md.
Route::prefix('sync')->middleware(['throttle:600,1', VerifySyncKey::class])->group(function () {
    Route::get('/', [SyncController::class, 'status']);
    Route::post('/{upload}/parts/{number}', [SyncController::class, 'part'])
        ->where(['upload' => '[a-f0-9]{32}', 'number' => '[0-9]{1,4}']);
    Route::post('/{upload}/apply', [SyncController::class, 'apply'])->where('upload', '[a-f0-9]{32}');
});
