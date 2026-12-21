<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Booking;
use App\Models\MaintenanceRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StaffController extends Controller
{
    public function todaySchedule(Request $request): JsonResponse
    {
        $date = $request->query('date', now()->toDateString());

        $bookings = Booking::with(['user:id,name', 'field:id,name,type'])
            ->whereDate('booking_date', $date)
            ->orderBy('start_time')
            ->get();

        return response()->json([
            'date' => $date,
            'data' => $bookings,
        ]);
    }

    public function checkIn(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'booking_code' => ['required', 'string'],
        ]);

        $booking = Booking::where('booking_code', $validated['booking_code'])->first();

        if (! $booking) {
            return response()->json(['message' => 'Kode booking tidak ditemukan.'], 404);
        }

        if ($booking->status !== 'CONFIRMED') {
            return response()->json([
                'message' => "Booking tidak bisa check-in (status saat ini: {$booking->status}).",
            ], 409);
        }

        $booking->update([
            'status' => 'CHECKED_IN',
            'checked_in_at' => now(),
            'checked_in_by' => $request->user()->id,
        ]);

        AuditLog::create([
            'user_id' => $request->user()->id,
            'action' => 'BOOKING_CHECKED_IN',
            'entity_type' => Booking::class,
            'entity_id' => $booking->id,
            'ip_address' => $request->ip(),
            'metadata' => ['booking_code' => $booking->booking_code],
        ]);

        return response()->json([
            'message' => 'Check-in berhasil.',
            'data' => $booking->fresh(),
        ]);
    }

    public function requestMaintenance(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'field_id' => ['required', 'uuid', 'exists:fields,id'],
            'maintenance_date' => ['required', 'date'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i', 'after:start_time'],
            'reason' => ['required', 'string', 'max:255'],
        ]);

        $req = MaintenanceRequest::create([
            ...$validated,
            'requested_by' => $request->user()->id,
            'status' => 'PENDING',
        ]);

        AuditLog::create([
            'user_id' => $request->user()->id,
            'action' => 'MAINTENANCE_REQUESTED',
            'entity_type' => MaintenanceRequest::class,
            'entity_id' => $req->id,
            'ip_address' => $request->ip(),
            'metadata' => ['field_id' => $req->field_id],
        ]);

        return response()->json([
            'message' => 'Pengajuan maintenance berhasil dikirim ke Supervisor.',
            'data' => $req,
        ], 201);
    }
}