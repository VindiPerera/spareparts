<?php

use App\Http\Controllers\Admin\EmployeeController;
use App\Http\Controllers\Admin\OnlineSyncController;
use App\Http\Controllers\Admin\OverviewController;
use App\Http\Controllers\Admin\PayslipController;
use App\Http\Controllers\Admin\SettingController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CustomerController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\ItemController;
use App\Http\Controllers\PhoneAccessController;
use App\Http\Controllers\PosController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\SalesHistoryController;
use App\Http\Controllers\StockController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', fn () => Inertia::render('Home'));
Route::post('/logout', [AuthController::class, 'logout']);
Route::post('/sync-now', [OnlineSyncController::class, 'runNow'])->middleware('auth');
Route::get('/phone-access', PhoneAccessController::class)->middleware('auth');

// Separate login page for each portal and for the admin.
foreach ([...array_keys(config('portals')), 'admin'] as $area) {
    Route::get("/$area/login", [AuthController::class, 'show']);
    Route::post("/$area/login", [AuthController::class, 'login']);
}

foreach (config('portals') as $key => $portal) {
    Route::prefix($key)->middleware("portal:$key")->group(function () use ($key, $portal) {
        Route::get('/', DashboardController::class);
        Route::get('/reports', ReportController::class);

        Route::get('/customers', [CustomerController::class, 'index']);
        Route::post('/customers', [CustomerController::class, 'store']);
        Route::put('/customers/{customer}', [CustomerController::class, 'update']);
        Route::delete('/customers/{customer}', [CustomerController::class, 'destroy']);

        Route::get('/items', [ItemController::class, 'index']);
        Route::post('/items', [ItemController::class, 'store']);
        Route::put('/items/{item}', [ItemController::class, 'update']);
        Route::delete('/items/{item}', [ItemController::class, 'destroy']);

        if ($portal['tracks_stock']) {
            Route::get('/receiving', [StockController::class, 'receipts']);
            Route::get('/receiving/create', [StockController::class, 'createReceipt']);
            Route::post('/receiving', [StockController::class, 'storeReceipt']);
            Route::get('/receiving/{receipt}', [StockController::class, 'showReceipt'])->whereNumber('receipt');
            Route::get('/adjustments', [StockController::class, 'adjustments']);
            Route::post('/adjustments', [StockController::class, 'storeAdjustment']);
            Route::get('/stock-settings', [StockController::class, 'settings']);
            Route::post('/stock-settings', [StockController::class, 'updateSettings']);
            Route::get('/sales-history', SalesHistoryController::class);
            Route::get('/pos', [PosController::class, 'index']);
            Route::post('/pos', [PosController::class, 'store']);
        }

        foreach ($portal['document_types'] as $type) {
            $base = '/'.$type.'s';

            Route::get($base, [DocumentController::class, 'index']);
            Route::get("$base/{document}", [DocumentController::class, 'show'])->whereNumber('document');
            Route::get("$base/{document}/pdf", [DocumentController::class, 'pdf'])->whereNumber('document');

            // Spare parts bills are only created at the POS counter.
            if ($key !== 'spares') {
                Route::get("$base/create", [DocumentController::class, 'create']);
                Route::post($base, [DocumentController::class, 'store']);
                Route::get("$base/{document}/edit", [DocumentController::class, 'edit']);
                Route::put("$base/{document}", [DocumentController::class, 'update']);
            }

            if ($type === 'quotation') {
                Route::delete("$base/{document}", [DocumentController::class, 'destroy']);
                Route::post("$base/{document}/status", [DocumentController::class, 'status']);
                Route::post("$base/{document}/convert", [DocumentController::class, 'convert']);
            } else {
                Route::post("$base/{document}/payments", [DocumentController::class, 'payment']);
                Route::post("$base/{document}/void", [DocumentController::class, 'void']);
            }
        }
    });
}

Route::prefix('admin')->middleware('portal:admin')->group(function () {
    Route::get('/', OverviewController::class);

    Route::get('/users', [UserController::class, 'index']);
    Route::post('/users', [UserController::class, 'store']);
    Route::put('/users/{user}', [UserController::class, 'update']);
    Route::delete('/users/{user}', [UserController::class, 'destroy']);

    Route::get('/employees', [EmployeeController::class, 'index']);
    Route::post('/employees', [EmployeeController::class, 'store']);
    Route::put('/employees/{employee}', [EmployeeController::class, 'update']);
    Route::delete('/employees/{employee}', [EmployeeController::class, 'destroy']);

    Route::get('/payslips', [PayslipController::class, 'index']);
    Route::post('/payslips', [PayslipController::class, 'store']);
    Route::get('/payslips/{payslip}', [PayslipController::class, 'show']);
    Route::get('/payslips/{payslip}/pdf', [PayslipController::class, 'pdf']);
    Route::put('/payslips/{payslip}', [PayslipController::class, 'update']);
    Route::delete('/payslips/{payslip}', [PayslipController::class, 'destroy']);

    Route::get('/sync', [OnlineSyncController::class, 'show']);
    Route::post('/sync/settings', [OnlineSyncController::class, 'save']);
    Route::post('/sync/test', [OnlineSyncController::class, 'test']);
    Route::post('/sync/run', [OnlineSyncController::class, 'run']);

    Route::get('/settings', [SettingController::class, 'edit']);
    Route::post('/settings', [SettingController::class, 'update']);
});
