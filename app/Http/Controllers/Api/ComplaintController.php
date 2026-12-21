<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Booking;
use App\Models\Complaint;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ComplaintController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Complaint::with(['user:id,name,email,role', 'booking:id,booking_code,status', 'handler:id,name,role'])
            ->latest();

        if ($user->role === 'USER') {
            $query->where('user_id', $user->id);
        }

        return response()->json(['data' => $query->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'booking_id' => ['nullable', 'uuid', 'exists:bookings,id'],
            'subject' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string', 'max:2000'],
        ]);

        if (! empty($validated['booking_id'])) {
            $booking = Booking::findOrFail($validated['booking_id']);
            if ($booking->user_id !== $request->user()->id) {
                return response()->json(['message' => 'Booking bukan milik Anda.'], 403);
            }
        }

        $complaint = Complaint::create([
            'user_id' => $request->user()->id,
            'booking_id' => $validated['booking_id'] ?? null,
            'subject' => $validated['subject'],
            'description' => $validated['description'],
            'status' => 'OPEN',
        ]);

        AuditLog::create([
            'user_id' => $request->user()->id,
            'action' => 'COMPLAINT_CREATED',
            'entity_type' => Complaint::class,
            'entity_id' => $complaint->id,
            'ip_address' => $request->ip(),
            'metadata' => ['subject' => $complaint->subject],
        ]);

        return response()->json([
            'message' => 'Komplain berhasil dikirim.',
            'data' => $complaint,
        ], 201);
    }

    public function updateStatus(Request $request, Complaint $complaint): JsonResponse
    {
        $user = $request->user();

        $allowedStatuses = $user->role === 'ADMIN'
            ? 'IN_PROGRESS,ESCALATED,RESOLVED,REJECTED'
            : 'IN_PROGRESS,ESCALATED,RESOLVED';

        $validated = $request->validate([
            'status' => ['required', 'in:' . $allowedStatuses],
            'resolution_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $complaint->update([
            'status' => $validated['status'],
            'resolution_note' => $validated['resolution_note'] ?? $complaint->resolution_note,
            'handled_by' => $user->id,
            'resolved_at' => in_array($validated['status'], ['RESOLVED', 'REJECTED'], true) ? now() : null,
        ]);

        AuditLog::create([
            'user_id' => $user->id,
            'action' => 'COMPLAINT_' . $validated['status'],
            'entity_type' => Complaint::class,
            'entity_id' => $complaint->id,
            'ip_address' => $request->ip(),
            'metadata' => ['role' => $user->role],
        ]);

        return response()->json([
            'message' => 'Status komplain berhasil diperbarui.',
            'data' => $complaint->fresh(),
        ]);
    }
}