<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminController extends Controller
{
    public function users(): JsonResponse
    {
        $users = User::select(['id', 'name', 'email', 'role', 'created_at'])
            ->latest()
            ->get();

        return response()->json(['data' => $users]);
    }

    public function updateUserRole(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'role' => ['required', 'in:USER,STAFF,SUPERVISOR,ADMIN'],
        ]);

        $oldRole = $user->role;
        $user->update(['role' => $validated['role']]);

        AuditLog::create([
            'user_id' => $request->user()->id,
            'action' => 'USER_ROLE_UPDATED',
            'entity_type' => User::class,
            'entity_id' => $user->id,
            'ip_address' => $request->ip(),
            'metadata' => ['from' => $oldRole, 'to' => $validated['role']],
        ]);

        return response()->json([
            'message' => 'Role pengguna berhasil diperbarui.',
            'data' => $user->only(['id', 'name', 'email', 'role']),
        ]);
    }

    public function auditLogs(): JsonResponse
    {
        $logs = AuditLog::with('user:id,name,role')
            ->latest()
            ->limit(100)
            ->get();

        return response()->json(['data' => $logs]);
    }
}