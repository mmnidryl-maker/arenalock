<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('bookings', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('booking_code')->unique();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignUuid('field_id')->constrained('fields')->restrictOnDelete();
            $table->date('booking_date');
            $table->time('start_time');
            $table->time('end_time');
            $table->unsignedInteger('total_price');
            $table->enum('status', ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'EXPIRED'])
                ->default('PENDING');
            $table->timestamp('expires_at');
            $table->timestamps();

            $table->index(['field_id', 'booking_date']);
            $table->index(['status', 'expires_at']);
        });

        // Constraint level database: jam selesai harus lebih besar dari jam mulai
        DB::statement('ALTER TABLE bookings ADD CONSTRAINT chk_booking_time CHECK (end_time > start_time)');

        // Aktifkan ekstensi btree_gist & kunci jadwal agar tidak bisa bentrok (anti race condition)
        DB::statement('CREATE EXTENSION IF NOT EXISTS btree_gist');
        DB::statement("
            ALTER TABLE bookings
            ADD CONSTRAINT bookings_no_overlap
            EXCLUDE USING gist (
                field_id WITH =,
                tsrange((booking_date + start_time), (booking_date + end_time)) WITH &&
            )
            WHERE (status IN ('PENDING', 'CONFIRMED'))
        ");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('bookings');
    }
};
