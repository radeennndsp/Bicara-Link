<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\BicaraController;

/*
|--------------------------------------------------------------------------
| BicaraLink Web Routes
|--------------------------------------------------------------------------
*/

// Health check (Cloud Run requirement)
Route::get('/health', [BicaraController::class, 'health'])->name('health');

// API proxy routes (BigQuery — server-side only)
Route::prefix('api/dashboard')->group(function () {
    Route::get('/metrics',   [BicaraController::class, 'metrics'])->name('dashboard.metrics');
    Route::get('/activity',  [BicaraController::class, 'activity'])->name('dashboard.activity');
    Route::get('/chart',     [BicaraController::class, 'chartData'])->name('dashboard.chart');
});

// Main SPA — catch-all serves the React app
Route::get('/{any?}', [BicaraController::class, 'index'])
    ->where('any', '.*')
    ->name('app');
