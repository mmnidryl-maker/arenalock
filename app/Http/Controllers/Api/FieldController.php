<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Field;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FieldController extends Controller
{
    // Publik: hanya tampilkan lapangan yang aktif
    public function index(): JsonResponse
    {
        $fields = Field::where('is_active', true)
            ->orderBy('name')
            ->get();

        return response()->json([
            'data' => $fields,
        ]);
    }

    // Publik: detail satu lapangan
    public function show(Field $field): JsonResponse
    {
        return response()->json([
            'data' => $field,
        ]);
    }

    // Khusus ADMIN: tambah lapangan baru
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'type' => ['required', 'string', 'max:50'],
            'hourly_rate' => ['required', 'integer', 'min:10000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $field = Field::create($validated);

        AuditLog::create([
            'user_id' => $request->user()->id,
            'action' => 'FIELD_CREATED',
            'entity_type' => 'Field',
            'entity_id' => $field->id,
            'ip_address' => $request->ip(),
        ]);

        return response()->json([
            'message' => 'Lapangan berhasil ditambahkan.',
            'data' => $field,
        ], 201);
    }

    // Khusus ADMIN: update data lapangan
    public function update(Request $request, Field $field): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:100'],
            'type' => ['sometimes', 'string', 'max:50'],
            'hourly_rate' => ['sometimes', 'integer', 'min:10000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $field->update($validated);

        AuditLog::create([
            'user_id' => $request->user()->id,
            'action' => 'FIELD_UPDATED',
            'entity_type' => 'Field',
            'entity_id' => $field->id,
            'ip_address' => $request->ip(),
        ]);

        return response()->json([
            'message' => 'Lapangan berhasil diperbarui.',
            'data' => $field,
        ]);
    }

    // Khusus ADMIN: nonaktifkan lapangan (lebih aman daripada hard delete)
    public function destroy(Request $request, Field $field): JsonResponse
    {
        $field->update(['is_active' => false]);

        AuditLog::create([
            'user_id' => $request->user()->id,
            'action' => 'FIELD_DEACTIVATED',
            'entity_type' => 'Field',
            'entity_id' => $field->id,
            'ip_address' => $request->ip(),
        ]);

        return response()->json([
            'message' => 'Lapangan berhasil dinonaktifkan.',
        ]);
    }
}