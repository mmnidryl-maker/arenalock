<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Booking;
use App\Models\Payment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PaymentController extends Controller
{
    // Simulasi pembayaran booking dengan perlindungan Idempotency-Key
    public function store(Request $request): JsonResponse
    {
        $idempotencyKey = $request->header('Idempotency-Key');

        if (! $idempotencyKey || strlen($idempotencyKey) > 100) {
            return response()->json([
                'message' => 'Header Idempotency-Key wajib diisi (maksimal 100 karakter).',
            ], 422);
        }

        $validated = $request->validate([
            'booking_id' => ['required', 'uuid', 'exists:bookings,id'],
            'method' => ['required', 'string', 'in:QRIS,TRANSFER_BANK,EWALLET'],
        ]);

        $user = $request->user();

        // 1. Cek apakah Idempotency-Key sudah pernah dipakai sebelumnya
        $existingPayment = Payment::with('booking')->where('idempotency_key', $idempotencyKey)->first();

        if ($existingPayment) {
            // Cegah kebocoran data / penyalahgunaan key milik booking atau user lain
            if (
                $existingPayment->booking_id !== $validated['booking_id'] ||
                ($user->role !== 'ADMIN' && $existingPayment->booking->user_id !== $user->id)
            ) {
                return response()->json([
                    'message' => 'Idempotency-Key sudah digunakan untuk transaksi lain.',
                ], 409);
            }

            return response()->json([
                'message' => 'Pembayaran sudah diproses sebelumnya (idempotent replay).',
                'idempotent_replay' => true,
                'data' => $existingPayment,
            ], 200);
        }

        // 2. Proses transaksi pembayaran secara atomik dengan row-level lock
        return DB::transaction(function () use ($validated, $idempotencyKey, $user, $request) {
            $booking = Booking::where('id', $validated['booking_id'])
                ->lockForUpdate()
                ->first();

            if ($user->role !== 'ADMIN' && $booking->user_id !== $user->id) {
                return response()->json([
                    'message' => 'Akses ditolak.',
                ], 403);
            }

            if ($booking->status !== 'PENDING') {
                return response()->json([
                    'message' => 'Booking dengan status ' . $booking->status . ' tidak dapat dibayar.',
                ], 409);
            }

            if ($booking->expires_at->isPast()) {
                $booking->update(['status' => 'EXPIRED']);

                return response()->json([
                    'message' => 'Waktu pembayaran telah habis. Silakan buat booking baru.',
                ], 409);
            }

            if (Payment::where('booking_id', $booking->id)->exists()) {
                return response()->json([
                    'message' => 'Pembayaran untuk booking ini sudah pernah tercatat.',
                ], 409);
            }

            $payment = Payment::create([
                'booking_id' => $booking->id,
                'amount' => $booking->total_price, // Selalu ambil dari database, bukan dari client
                'method' => $validated['method'],
                'status' => 'PAID',
                'idempotency_key' => $idempotencyKey,
                'paid_at' => now(),
            ]);

            $booking->update(['status' => 'CONFIRMED']);

            AuditLog::create([
                'user_id' => $user->id,
                'action' => 'PAYMENT_COMPLETED',
                'entity_type' => 'Payment',
                'entity_id' => $payment->id,
                'ip_address' => $request->ip(),
            ]);

            return response()->json([
                'message' => 'Pembayaran berhasil. Booking telah dikonfirmasi.',
                'idempotent_replay' => false,
                'data' => $payment->load('booking'),
            ], 201);
        });
    }

    // Lihat detail pembayaran (hanya pemilik booking atau ADMIN)
    public function show(Request $request, Payment $payment): JsonResponse
    {
        $user = $request->user();
        $payment->load('booking');

        if ($user->role !== 'ADMIN' && $payment->booking->user_id !== $user->id) {
            return response()->json([
                'message' => 'Akses ditolak.',
            ], 403);
        }

        return response()->json([
            'data' => $payment,
        ]);
    }
}