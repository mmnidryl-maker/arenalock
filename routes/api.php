<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\FieldController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\ComplaintController;
use App\Http\Controllers\Api\StaffController;
use App\Http\Controllers\Api\SupervisorController;

// Public auth routes (ketat: max 5x/menit)
Route::prefix('auth')->middleware('throttle:5,1')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
});

// Public fields routes
Route::get('/fields', [FieldController::class, 'index']);
Route::get('/fields/{field}', [FieldController::class, 'show']);

// Protected routes
Route::middleware('auth:sanctum')->group(function () {
    Route::prefix('auth')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });

    // Khusus ADMIN
    Route::middleware('role:ADMIN')->prefix('fields')->group(function () {
        Route::post('/', [FieldController::class, 'store']);
        Route::patch('/{field}', [FieldController::class, 'update']);
        Route::delete('/{field}', [FieldController::class, 'destroy']);
    });

    // Bookings (USER & ADMIN)
    Route::prefix('bookings')->group(function () {
        Route::get('/', [BookingController::class, 'index']);
        Route::post('/', [BookingController::class, 'store']);
        Route::get('/{booking}', [BookingController::class, 'show']);
        Route::patch('/{booking}/cancel', [BookingController::class, 'cancel']);
    });

    // Payments (USER & ADMIN)
    Route::prefix('payments')->group(function () {
        Route::post('/', [PaymentController::class, 'store']);
        Route::get('/{payment}', [PaymentController::class, 'show']);
    });

    // Complaints (USER: ajukan & lihat milik sendiri; SUPERVISOR/ADMIN: lihat semua & update status)
    Route::get('/complaints', [ComplaintController::class, 'index']);
    Route::post('/complaints', [ComplaintController::class, 'store']);
    Route::patch('/complaints/{complaint}/status', [ComplaintController::class, 'updateStatus'])
        ->middleware('role:SUPERVISOR,ADMIN');

    // STAFF (dan boleh diakses SUPERVISOR/ADMIN untuk monitoring)
    Route::middleware('role:STAFF,SUPERVISOR,ADMIN')->prefix('staff')->group(function () {
        Route::get('/schedule', [StaffController::class, 'todaySchedule']);
        Route::post('/check-in', [StaffController::class, 'checkIn']);
        Route::post('/maintenance-requests', [StaffController::class, 'requestMaintenance']);
    });

    // SUPERVISOR (dan ADMIN sebagai otoritas tertinggi)
    Route::middleware('role:SUPERVISOR,ADMIN')->prefix('supervisor')->group(function () {
        Route::get('/overview', [SupervisorController::class, 'overview']);
        Route::get('/maintenance-requests', [SupervisorController::class, 'maintenanceRequests']);
        Route::patch('/maintenance-requests/{maintenanceRequest}', [SupervisorController::class, 'reviewMaintenance']);
        Route::post('/block-slot', [SupervisorController::class, 'blockSlot']);
    });

    // ADMIN only
    Route::middleware('role:ADMIN')->prefix('admin')->group(function () {
        Route::get('/users', [AdminController::class, 'users']);
        Route::patch('/users/{user}/role', [AdminController::class, 'updateUserRole']);
        Route::get('/audit-logs', [AdminController::class, 'auditLogs']);
    });
});

