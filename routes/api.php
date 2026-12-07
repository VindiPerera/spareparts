<?php

use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DocumentPdfController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\ItemController;
use App\Http\Controllers\Api\MobileAuthController;
use App\Http\Controllers\Api\QuotationController;
use App\Http\Controllers\Api\SnapshotController;
use App\Http\Controllers\Api\SyncController;
use App\Http\Middleware\VerifySyncKey;
use Illuminate\Support\Facades\Route;

// One-way sync from the shop computer. See SYNC.md.
Route::prefix('sync')->middleware(['throttle:600,1', VerifySyncKey::class])->group(function () {
    Route::get('/', [SyncController::class, 'status']);
    Route::get('/changes', [SyncController::class, 'changes']);
    Route::post('/{upload}/parts/{number}', [SyncController::class, 'part'])
        ->where(['upload' => '[a-f0-9]{32}', 'number' => '[0-9]{1,4}']);
    Route::post('/{upload}/apply', [SyncController::class, 'apply'])->where('upload', '[a-f0-9]{32}');
});

// Mobile app: token login, then sales quotations.
Route::prefix('v1')->group(function () {
    Route::post('/login', [MobileAuthController::class, 'login'])->middleware('throttle:30,1');

    // Opened by a browser, so it is protected by the signature in the link instead of a token.
    Route::get('/documents/{document}/pdf', [DocumentPdfController::class, 'show'])
        ->middleware('signed')->name('api.documents.pdf')->whereNumber('document');

    Route::get('/ping', fn () => response()->json(['ok' => true]));

    Route::middleware(['auth:sanctum', 'sales.api', 'idempotent'])->group(function () {
        Route::get('/snapshot', SnapshotController::class);
        Route::get('/dashboard', [DashboardController::class, 'dashboard']);
        Route::get('/report', [DashboardController::class, 'report']);
        Route::get('/documents/{document}/pdf-link', [DocumentPdfController::class, 'link'])->whereNumber('document');

        Route::apiResource('customers', CustomerController::class)->except('show');
        // Items are read-only here: they have no sync identity, so an online edit would be lost at the next sync.
        Route::get('/items', [ItemController::class, 'index']);

        Route::apiResource('invoices', InvoiceController::class)->except('destroy')->parameters(['invoices' => 'document']);
        Route::post('/invoices/{document}/payments', [InvoiceController::class, 'payment']);
        Route::post('/invoices/{document}/void', [InvoiceController::class, 'void']);

        Route::get('/me', [MobileAuthController::class, 'me']);
        Route::post('/logout', [MobileAuthController::class, 'logout']);

        Route::get('/quotations/form-data', [QuotationController::class, 'formData']);
        Route::apiResource('quotations', QuotationController::class)->parameters(['quotations' => 'document']);
        Route::post('/quotations/{document}/status', [QuotationController::class, 'status']);
        Route::post('/quotations/{document}/convert', [QuotationController::class, 'convert']);
    });
});
