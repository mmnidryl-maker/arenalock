<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Perluas role di tabel users menjadi 4 role
        DB::statement('ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check');
        DB::statement("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role::text = ANY (ARRAY['USER', 'STAFF', 'SUPERVISOR', 'ADMIN']::text[]))");

        // 2. Perluas status di tabel bookings (+ CHECKED_IN dan BLOCKED)
        DB::statement('ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_status_check');
        DB::statement("ALTER TABLE bookings ADD CONSTRAINT bookings_status_check CHECK (status::text = ANY (ARRAY['PENDING', 'CONFIRMED', 'CHECKED_IN', 'BLOCKED', 'COMPLETED', 'CANCELLED', 'EXPIRED']::text[]))");

        // 3. Tambah kolom pendukung check-in & alasan blokir slot
        Schema::table('bookings', function (Blueprint $table) {
            $table->timestamp('checked_in_at')->nullable()->after('expires_at');
            $table->foreignUuid('checked_in_by')->nullable()->after('checked_in_at')->constrained('users')->nullOnDelete();
            $table->string('block_reason')->nullable()->after('checked_in_by');
        });

        // 4. Perbarui Exclusion Constraint agar ikut mengunci CHECKED_IN & BLOCKED
        DB::statement('ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_no_overlap');
        DB::statement("
            ALTER TABLE bookings
            ADD CONSTRAINT bookings_no_overlap
            EXCLUDE USING gist (
                field_id WITH =,
                tsrange((booking_date + start_time), (booking_date + end_time)) WITH &&
            )
            WHERE (status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'BLOCKED'))
        ");
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_no_overlap');
        DB::statement("
            ALTER TABLE bookings
            ADD CONSTRAINT bookings_no_overlap
            EXCLUDE USING gist (
                field_id WITH =,
                tsrange((booking_date + start_time), (booking_date + end_time)) WITH &&
            )
            WHERE (status IN ('PENDING', 'CONFIRMED'))
        ");

        Schema::table('bookings', function (Blueprint $table) {
            $table->dropConstrainedForeignId('checked_in_by');
            $table->dropColumn(['checked_in_at', 'block_reason']);
        });

        DB::statement('ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_status_check');
        DB::statement("ALTER TABLE bookings ADD CONSTRAINT bookings_status_check CHECK (status::text = ANY (ARRAY['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'EXPIRED']::text[]))");

        DB::statement('ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check');
        DB::statement("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role::text = ANY (ARRAY['USER', 'ADMIN']::text[]))");
    }
};