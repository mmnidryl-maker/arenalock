<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Booking;
use App\Models\Complaint;
use App\Models\MaintenanceRequest;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SupervisorController extends Controller
{
    public function maintenanceRequests(): JsonResponse
    {
        $items = MaintenanceRequest::with(['field:id,name', 'requester:id,name', 'reviewer:id,name'])
            ->latest()
            ->get();

        return response()->json(['data' => $items]);
    }

    public function reviewMaintenance(Request $request, MaintenanceRequest $maintenanceRequest): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:APPROVED,REJECTED'],
            'review_note' => ['nullable', 'string', 'max:500'],
        ]);

        if ($maintenanceRequest->status !== 'PENDING') {
            return response()->json(['message' => 'Pengajuan ini sudah diproses sebelumnya.'], 409);
        }

        try {
            $result = DB::transaction(function () use ($request, $maintenanceRequest, $validated) {
                $maintenanceRequest->update([
                    'status' => $validated['status'],
                    'reviewed_by' => $request->user()->id,
                    'review_note' => $validated['review_note'] ?? null,
                ]);

                $blockedBooking = null;
                if ($validated['status'] === 'APPROVED') {
                    $blockedBooking = Booking::create([
                        'booking_code' => 'MNT-' . strtoupper(Str::random(8)),
                        'user_id' => $request->user()->id,
                        'field_id' => $maintenanceRequest->field_id,
                        'booking_date' => $maintenanceRequest->maintenance_date,
                        'start_time' => $maintenanceRequest->start_time,
                        'end_time' => $maintenanceRequest->end_time,
                        'total_price' => 0,
                        'status' => 'BLOCKED',
                        'expires_at' => now()->addYear(),
                        'block_reason' => 'MAINTENANCE: ' . $maintenanceRequest->reason,
                    ]);
                }

                AuditLog::create([
                    'user_id' => $request->user()->id,
                    'action' => 'MAINTENANCE_' . $validated['status'],
                    'entity_type' => MaintenanceRequest::class,
                    'entity_id' => $maintenanceRequest->id,
                    'ip_address' => $request->ip(),
                ]);

                return [
                    'maintenance_request' => $maintenanceRequest->fresh(),
                    'blocked_booking' => $blockedBooking,
                ];
            });
        } catch (QueryException $e) {
            if ($e->getCode() === '23P01') {
                return response()->json([
                    'message' => 'Tidak bisa menyetujui maintenance karena slot bertabrakan dengan booking aktif.',
                ], 409);
            }
            throw $e;
        }

        return response()->json([
            'message' => "Pengajuan maintenance {$validated['status']}.",
            'data' => $result,
        ]);
    }

    public function blockSlot(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'field_id' => ['required', 'uuid', 'exists:fields,id'],
            'booking_date' => ['required', 'date'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i', 'after:start_time'],
            'block_reason' => ['required', 'string', 'max:255'],
        ]);

        try {
            $booking = Booking::create([
                'booking_code' => 'BLK-' . strtoupper(Str::random(8)),
                'user_id' => $request->user()->id,
                'field_id' => $validated['field_id'],
                'booking_date' => $validated['booking_date'],
                'start_time' => $validated['start_time'],
                'end_time' => $validated['end_time'],
                'total_price' => 0,
                'status' => 'BLOCKED',
                'expires_at' => now()->addYear(),
                'block_reason' => $validated['block_reason'],
            ]);
        } catch (QueryException $e) {
            if ($e->getCode() === '23P01') {
                return response()->json([
                    'message' => 'Slot gagal diblokir karena bertabrakan dengan jadwal lain.',
                ], 409);
            }
            throw $e;
        }

        AuditLog::create([
            'user_id' => $request->user()->id,
            'action' => 'SLOT_BLOCKED',
            'entity_type' => Booking::class,
            'entity_id' => $booking->id,
            'ip_address' => $request->ip(),
            'metadata' => ['reason' => $validated['block_reason']],
        ]);

        return response()->json([
            'message' => 'Slot berhasil diblokir.',
            'data' => $booking,
        ], 201);
    }

    public function overview(): JsonResponse
    {
        return response()->json([
            'data' => [
                'today_bookings' => Booking::whereDate('booking_date', now()->toDateString())->count(),
                'open_complaints' => Complaint::whereIn('status', ['OPEN', 'IN_PROGRESS'])->count(),
                'escalated_complaints' => Complaint::where('status', 'ESCALATED')->count(),
                'pending_maintenance' => MaintenanceRequest::where('status', 'PENDING')->count(),
            ],
        ]);
    }
}