<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Booking;
use App\Models\Field;
use Carbon\Carbon;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BookingController extends Controller
{
    // Daftar booking milik user yang sedang login (ADMIN bisa melihat semua)
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $query = Booking::with(['field', 'payment'])->latest();

        if ($user->role !== 'ADMIN') {
            $query->where('user_id', $user->id);
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    // Detail satu booking (hanya pemilik atau ADMIN)
    public function show(Request $request, Booking $booking): JsonResponse
    {
        $user = $request->user();

        if ($user->role !== 'ADMIN' && $booking->user_id !== $user->id) {
            return response()->json([
                'message' => 'Akses ditolak.',
            ], 403);
        }

        return response()->json([
            'data' => $booking->load(['field', 'payment']),
        ]);
    }

    // Buat booking baru (Anti Race Condition via PostgreSQL Exclusion Constraint)
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'field_id' => ['required', 'uuid', 'exists:fields,id'],
            'booking_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i', 'after:start_time'],
        ]);

        $field = Field::where('id', $validated['field_id'])
            ->where('is_active', true)
            ->first();

        if (! $field) {
            return response()->json([
                'message' => 'Lapangan tidak tersedia atau sedang dinonaktifkan.',
            ], 404);
        }

        // Hitung durasi dan total harga di server (jangan pernah percaya harga dari client)
        $start = Carbon::createFromFormat('H:i', $validated['start_time']);
        $end = Carbon::createFromFormat('H:i', $validated['end_time']);
        $minutes = $start->diffInMinutes($end);

        if ($minutes < 60 || $minutes % 60 !== 0) {
            return response()->json([
                'message' => 'Durasi booking minimal 1 jam dan harus kelipatan jam penuh.',
            ], 422);
        }

        $hours = intdiv($minutes, 60);
        $totalPrice = $hours * $field->hourly_rate;
        $user = $request->user();

        try {
            $booking = DB::transaction(function () use ($validated, $field, $totalPrice, $user, $request) {
                $booking = Booking::create([
                    'booking_code' => 'AL-' . strtoupper(Str::random(8)),
                    'user_id' => $user->id,
                    'field_id' => $field->id,
                    'booking_date' => $validated['booking_date'],
                    'start_time' => $validated['start_time'],
                    'end_time' => $validated['end_time'],
                    'total_price' => $totalPrice,
                    'status' => 'PENDING',
                    'expires_at' => now()->addMinutes(15), // Waktu bayar 15 menit
                ]);

                AuditLog::create([
                    'user_id' => $user->id,
                    'action' => 'BOOKING_CREATED',
                    'entity_type' => 'Booking',
                    'entity_id' => $booking->id,
                    'ip_address' => $request->ip(),
                ]);

                return $booking;
            });
        } catch (QueryException $e) {
            // SQLSTATE 23P01 = exclusion_violation di PostgreSQL (jadwal bentrok)
            if ($e->getCode() === '23P01' || str_contains($e->getMessage(), 'bookings_no_overlap')) {
                return response()->json([
                    'message' => 'Jadwal bentrok. Slot waktu tersebut sudah dipesan oleh pengguna lain.',
                ], 409);
            }

            throw $e;
        }

        return response()->json([
            'message' => 'Booking berhasil dibuat. Selesaikan pembayaran sebelum batas waktu.',
            'data' => $booking->load('field'),
        ], 201);
    }

    // Batalkan booking milik sendiri (atau ADMIN)
    public function cancel(Request $request, Booking $booking): JsonResponse
    {
        $user = $request->user();

        if ($user->role !== 'ADMIN' && $booking->user_id !== $user->id) {
            return response()->json([
                'message' => 'Akses ditolak.',
            ], 403);
        }

        if (! in_array($booking->status, ['PENDING', 'CONFIRMED'], true)) {
            return response()->json([
                'message' => 'Booking dengan status ' . $booking->status . ' tidak dapat dibatalkan.',
            ], 409);
        }

        $booking->update(['status' => 'CANCELLED']);

        AuditLog::create([
            'user_id' => $user->id,
            'action' => 'BOOKING_CANCELLED',
            'entity_type' => 'Booking',
            'entity_id' => $booking->id,
            'ip_address' => $request->ip(),
        ]);

        return response()->json([
            'message' => 'Booking berhasil dibatalkan.',
            'data' => $booking,
        ]);
    }
}