  # ArenaLock

Sistem booking dan operasional arena olahraga berbasis **API-First MVP** yang dirancang dengan fokus pada keamanan tingkat lanjut, integritas data, dan pencegahan *double-booking* maupun *double-charge* pada level database, lengkap dengan arsitektur **4-tier RBAC**.

## Tech Stack
- **Backend:** Laravel 12 (REST API)
- **Database:** PostgreSQL (ekstensi `btree_gist`)
- **Authentication:** Laravel Sanctum (Bearer Token / `access_token`) & **Argon2id** password hashing
- **Authorization:** Custom Middleware `EnsureRole` (4 Role: `USER`, `STAFF`, `SUPERVISOR`, `ADMIN`)
- **Architecture:** API-First MVP dengan UUID (`HasUuids` & `uuidMorphs`)

## Arsitektur 4 Role (RBAC)
Sistem membagi hak akses secara berlapis di backend melalui middleware `EnsureRole`—bukan sekadar menyembunyikan menu di frontend.

| Role | Wewenang Utama |
| :--- | :--- |
| **`USER`** | Registrasi/login, lihat lapangan, buat/batalkan booking milik sendiri, pembayaran, serta ajukan & pantau komplain miliknya sendiri. |
| **`STAFF`** | Melihat jadwal operasional harian, melakukan *check-in* kode booking (`AL-XXXX`), dan mengajukan permintaan *maintenance* lapangan. |
| **`SUPERVISOR`** | Memantau ringkasan operasional, mengelola & mengeskalasi komplain ke Admin, *approve/reject* pengajuan *maintenance* (otomatis memblokir slot), dan memblokir slot jadwal (event/turnamen). |
| **`ADMIN`** | Otoritas penuh: CRUD master data lapangan, manajemen akun & perubahan role pengguna, keputusan akhir eskalasi komplain (`RESOLVED`/`REJECTED`), dan pemantauan penuh `audit_logs`. |

## Skema Database (Fase 1 & Fase 1.5 — 8 Tabel)
1. `users` — Manajemen pengguna dengan 4 peran: `USER`, `STAFF`, `SUPERVISOR`, dan `ADMIN`.
2. `refresh_tokens` — Penyimpanan token sesi (skema disiapkan di database).
3. `fields` — Master data lapangan olahraga (harga per jam, tipe, status aktif).
4. `bookings` — Data pemesanan dengan status `PENDING`, `CONFIRMED`, `CHECKED_IN`, `BLOCKED`, `COMPLETED`, `CANCELLED`, dan `EXPIRED`, kolom `checked_in_at`, `checked_in_by`, `block_reason`, serta **PostgreSQL Exclusion Constraint (`bookings_no_overlap`)**.
5. `payments` — Transaksi pembayaran dengan validasi **`Idempotency-Key`**.
6. `complaints` — Pengajuan komplain pelanggan dengan status `OPEN`, `IN_PROGRESS`, `ESCALATED`, `RESOLVED`, dan `REJECTED`, catatan resolusi, serta penangan (`handled_by`).
7. `maintenance_requests` — Pengajuan pemeliharaan lapangan dari `STAFF` (`PENDING`, `APPROVED`, `REJECTED`, `COMPLETED`) yang ditinjau oleh `SUPERVISOR`/`ADMIN`.
8. `audit_logs` — Pencatatan jejak aktivitas penting lintas role beserta `user_id`, `action`, `entity_type`, `entity_id`, `ip_address`, dan `metadata`.

## Fitur Keamanan & Integritas Data
- **Argon2id & Rate Limiting:** Hash password standar industri dan pembatasan endpoint autentikasi (`throttle:5,1` → `429 Too Many Requests`).
- **Role-Based Access Control (RBAC):** Custom middleware `EnsureRole` dengan *strict comparison* (`in_array($user->role, $roles, true)`) untuk membatasi endpoint sesuai role (`403 Forbidden` jika tidak berwenang).
- **Anti Double-Booking (Level DB):** Menggunakan ekstensi `btree_gist` dan *Exclusion Constraint* (`bookings_no_overlap`) yang mengunci status `PENDING`, `CONFIRMED`, `CHECKED_IN`, dan `BLOCKED`:
  ```sql
  EXCLUDE USING gist (
      field_id WITH =,
      tsrange((booking_date + start_time), (booking_date + end_time)) WITH &&
  )
  WHERE (status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'BLOCKED'))
  ```
  Error PostgreSQL `SQLSTATE 23P01` ditangkap dan dikembalikan sebagai `409 Conflict`.
- **Atomic Maintenance & Slot Blocking:** Persetujuan *maintenance* oleh `SUPERVISOR` dan pembuatan baris `BLOCKED` di tabel `bookings` dijalankan dalam **`DB::transaction()`**. Bila slot bertabrakan dengan booking aktif, transaksi otomatis di-*rollback* (`409 Conflict`).
- **Server-Side Price Calculation:** Total harga dan validasi durasi (minimal 1 jam, kelipatan jam penuh) dihitung sepenuhnya di server.
- **Anti Double-Charge (Idempotency):** Endpoint pembayaran menggunakan *row-level lock* (`lockForUpdate()`) di dalam transaksi database serta mewajibkan header `Idempotency-Key`. Request berulang dengan key yang sama tidak membuat transaksi ganda.
- **UUID Primary Keys:** Menghindari enumerasi ID berurutan (mitigasi IDOR dasar).
- **Comprehensive Audit Trail:** Mencatat aksi penting seperti `BOOKING_CREATED`, `BOOKING_CANCELLED`, `BOOKING_CHECKED_IN`, `PAYMENT_COMPLETED`, `COMPLAINT_CREATED`, `COMPLAINT_ESCALATED`, `COMPLAINT_RESOLVED`, `MAINTENANCE_REQUESTED`, `MAINTENANCE_APPROVED`, `SLOT_BLOCKED`, dan `USER_ROLE_UPDATED`.

## Alur Booking & Idempotency Pembayaran

```mermaid
sequenceDiagram
    actor User
    participant API as Laravel API
    participant DB as PostgreSQL

    User->>API: POST /api/bookings (Bearer Token)
    API->>DB: INSERT bookings (PENDING, expires +15m)
    alt Slot waktu bentrok (bookings_no_overlap)
        DB-->>API: SQLSTATE 23P01
        API-->>User: 409 Conflict
    else Slot tersedia
        DB-->>API: OK
        API->>DB: INSERT audit_logs (BOOKING_CREATED)
        API-->>User: 201 Created (booking_id)
    end

    User->>API: POST /api/payments (Idempotency-Key)
    API->>DB: Cek idempotency_key
    alt Key sudah ada
        DB-->>API: Existing Payment
        API-->>User: 200 OK (idempotent_replay: true)
    else Transaksi baru
        API->>DB: lockForUpdate() + INSERT payments + UPDATE bookings -> CONFIRMED
        API->>DB: INSERT audit_logs (PAYMENT_COMPLETED)
        API-->>User: 201 Created (idempotent_replay: false)
    end
```

## Contoh Request & Response Nyata

### `POST /api/bookings` (`201 Created`)
**Request:**
```json
{
  "field_id": "01a29705-9da6-7a18-872f-ac6629181a69",
  "booking_date": "2026-12-26",
  "start_time": "21:00",
  "end_time": "23:00"
}
```

**Response:**
```json
{
  "message": "Booking berhasil dibuat. Selesaikan pembayaran sebelum batas waktu.",
  "data": {
    "booking_code": "AL-NXM2JFCH",
    "user_id": "01a29731-fe66-7953-b12c-445f02198ce1",
    "field_id": "01a29705-9da6-7a18-872f-ac6629181a69",
    "booking_date": "2026-12-26",
    "start_time": "21:00",
    "end_time": "23:00",
    "total_price": 240000,
    "status": "PENDING",
    "expires_at": "2026-12-21T06:18:02.000000Z",
    "id": "01a29732-409a-725e-b18a-eabb72a3aad7"
  }
}
```

### `POST /api/bookings` — Slot Bentrok (`409 Conflict`)
```json
{
  "message": "Jadwal bentrok. Slot waktu tersebut sudah dipesan oleh pengguna lain."
}
```

## Endpoint API Utama (Fase 1 & Fase 1.5 — 28 Routes)

| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Publik (`throttle:5,1`) | Registrasi akun baru (`USER`) |
| `POST` | `/api/auth/login` | Publik (`throttle:5,1`) | Login & mendapatkan Sanctum `access_token` |
| `GET` | `/api/auth/me` | Auth | Melihat profil user yang sedang login |
| `POST` | `/api/auth/logout` | Auth | Logout & cabut token |
| `GET` | `/api/fields` | Publik | Daftar lapangan aktif |
| `GET` | `/api/fields/{field}` | Publik | Detail lapangan |
| `POST` | `/api/fields` | `ADMIN` | Tambah lapangan baru |
| `PATCH` | `/api/fields/{field}` | `ADMIN` | Ubah data lapangan |
| `DELETE` | `/api/fields/{field}` | `ADMIN` | Hapus lapangan |
| `GET` | `/api/bookings` | Auth | Daftar booking milik user (`ADMIN`: semua) |
| `POST` | `/api/bookings` | Auth | Buat booking baru (status awal `PENDING`, batas bayar 15 menit) |
| `GET` | `/api/bookings/{booking}` | Auth | Detail booking (pemilik atau `ADMIN`) |
| `PATCH` | `/api/bookings/{booking}/cancel` | Auth | Batalkan booking |
| `POST` | `/api/payments` | Auth | Proses pembayaran (wajib header `Idempotency-Key`) |
| `GET` | `/api/payments/{payment}` | Auth | Detail pembayaran (pemilik atau `ADMIN`) |
| `GET` | `/api/complaints` | Auth | `USER`: komplain milik sendiri; `SUPERVISOR`/`ADMIN`: semua |
| `POST` | `/api/complaints` | Auth | Ajukan komplain baru |
| `PATCH` | `/api/complaints/{complaint}/status` | `SUPERVISOR`, `ADMIN` | Perbarui status (`ESCALATED`, `IN_PROGRESS`, `RESOLVED`, `REJECTED` khusus Admin) |
| `GET` | `/api/staff/schedule` | `STAFF`, `SUPERVISOR`, `ADMIN` | Jadwal operasional harian (`?date=YYYY-MM-DD`) |
| `POST` | `/api/staff/check-in` | `STAFF`, `SUPERVISOR`, `ADMIN` | *Check-in* pelanggan berdasarkan `booking_code` |
| `POST` | `/api/staff/maintenance-requests` | `STAFF`, `SUPERVISOR`, `ADMIN` | Ajukan permintaan *maintenance* lapangan |
| `GET` | `/api/supervisor/overview` | `SUPERVISOR`, `ADMIN` | Ringkasan operasional harian & komplain |
| `GET` | `/api/supervisor/maintenance-requests` | `SUPERVISOR`, `ADMIN` | Daftar seluruh pengajuan *maintenance* |
| `PATCH` | `/api/supervisor/maintenance-requests/{maintenanceRequest}` | `SUPERVISOR`, `ADMIN` | Setujui/tolak *maintenance* (otomatis blokir slot saat `APPROVED`) |
| `POST` | `/api/supervisor/block-slot` | `SUPERVISOR`, `ADMIN` | Blokir slot jadwal untuk event/turnamen |
| `GET` | `/api/admin/users` | `ADMIN` | Daftar seluruh pengguna |
| `PATCH` | `/api/admin/users/{user}/role` | `ADMIN` | Ubah role pengguna (`USER`/`STAFF`/`SUPERVISOR`/`ADMIN`) |
| `GET` | `/api/admin/audit-logs` | `ADMIN` | Melihat 100 aktivitas audit log terbaru |

## Hasil Pengujian

### Fase 1 Verification
- **Authentication & Rate Limiting:** Berhasil register/login menggunakan Argon2id dan akses endpoint terlindungi via Bearer Token; endpoint auth mengembalikan `401 Unauthorized` saat token tidak valid.
- **RBAC (`POST /api/fields`):** Berhasil `201 Created` menggunakan akun `ADMIN`.
- **Anti Double-Booking (`POST /api/bookings`):** Request pertama mengembalikan `201 Created`; request dengan slot waktu yang sama/beririsan langsung ditolak PostgreSQL `Exclusion Constraint` menjadi `409 Conflict`.
- **Idempotency Pembayaran (`POST /api/payments`):**
  - Request ke-1: `201 Created` (`idempotent_replay: false`), status booking otomatis berubah dari `PENDING` menjadi `CONFIRMED`.
  - Request ke-2 (dengan `Idempotency-Key` yang sama): `200 OK` (`idempotent_replay: true`), tanpa membuat baris pembayaran ganda.
- **Uji Konkurensi / Race Condition (10 Request Paralel):**
  Menembak 10 request booking bersamaan via PowerShell ke slot yang sama (`2026-12-30`, `19:00–21:00`):
  - **`201 Created`:** **1** request
  - **`409 Conflict`:** **9** request

### Fase 1.5 Verification (RBAC 4 Role & Lintas Role)
- **Blokir RBAC (`403 Forbidden`):** Akun `USER` otomatis ditolak saat mengakses `/api/staff/schedule`, `/api/supervisor/overview`, dan `/api/admin/audit-logs`.
- **Alur Komplain & Eskalasi:** `USER` membuat komplain → `SUPERVISOR` melakukan eskalasi ke `ESCALATED` (tercermin pada `/api/supervisor/overview`) → `ADMIN` menyelesaikan menjadi `RESOLVED`.
- **Operasional & Audit Trail:** Akses jadwal oleh `STAFF` berjalan normal dan seluruh aksi lintas role tercatat otomatis di `audit_logs`.

## Akun Uji (Development)
Password default untuk semua akun uji: **`password123`**

| Email | Role |
| :--- | :--- |
| `admin@arenalock.test` | `ADMIN` |
| `supervisor@arenalock.test` | `SUPERVISOR` |
| `staff@arenalock.test` | `STAFF` |
| `user@arenalock.test` | `USER` |

## Menjalankan Proyek Secara Lokal
```bash
# 1. Install dependencies
composer install

# 2. Konfigurasi .env untuk PostgreSQL lokal
cp .env.example .env
php artisan key:generate

# 3. Jalankan migration
php artisan migrate

# 4. Jalankan server lokal
php artisan serve
```

## Roadmap
- [x] **Fase 1 (Backend API-First MVP):** Database schema, Auth (Argon2id + Sanctum), RBAC dasar, Fields CRUD, Bookings (Exclusion Constraint), Payments (Idempotency-Key), Audit Log, & uji konkurensi.
- [x] **Fase 1.5 (Ekspansi 4-Role RBAC & Operasional):** Role `USER`, `STAFF`, `SUPERVISOR`, `ADMIN`, tabel `complaints` & `maintenance_requests`, status `CHECKED_IN` & `BLOCKED`, pembaruan `bookings_no_overlap`, serta uji lintas role.
- [ ] **Fase 2 (Frontend MVP):** 4 Dashboard berbasis 1 *Reusable Layout Shell* (pelanggan, staff, supervisor, admin).
- [ ] **Fase 3 (Security & Production Hardening):** Uji IDOR/keamanan lanjutan, konfigurasi CORS, *scheduled job* auto-expire booking `PENDING`, dan deployment.