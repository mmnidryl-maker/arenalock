# ArenaLock

Sistem booking arena olahraga berbasis **API-First MVP** yang dirancang dengan fokus pada keamanan tingkat lanjut, integritas data, dan pencegahan *double-booking* maupun *double-charge* pada level database.

## Tech Stack
- **Backend:** Laravel 12 (REST API)
- **Database:** PostgreSQL (ekstensi `btree_gist`)
- **Authentication:** Laravel Sanctum (Bearer Token) & **Argon2id** password hashing
- **Architecture:** API-First MVP dengan UUID (`HasUuids` & `uuidMorphs`)

## Skema Database Inti (Fase 1 — 6 Tabel)
1. `users` — Manajemen pengguna dengan peran `USER` dan `ADMIN` (RBAC).
2. `refresh_tokens` — Penyimpanan token sesi (skema disiapkan di database).
3. `fields` — Master data lapangan olahraga (harga per jam, tipe, status aktif).
4. `bookings` — Data pemesanan dengan **PostgreSQL Exclusion Constraint (`bookings_no_overlap`)** untuk mencegah jadwal bentrok secara atomik.
5. `payments` — Transaksi pembayaran dengan validasi **`Idempotency-Key`**.
6. `audit_logs` — Pencatatan jejak aktivitas penting (`BOOKING_CREATED`, `BOOKING_CANCELLED`, `PAYMENT_COMPLETED`, beserta IP address).

## Fitur Keamanan & Integritas Data
- **Argon2id & Rate Limiting:** Hash password standar industri dan pembatasan endpoint autentikasi (`throttle:5,1` → `429 Too Many Requests`).
- **Role-Based Access Control (RBAC):** Custom middleware `EnsureRole` (`role:ADMIN`) untuk membatasi manajemen master data lapangan.
- **Anti Double-Booking (Level DB):** Menggunakan ekstensi `btree_gist` dan *Exclusion Constraint* (`bookings_no_overlap`). Error PostgreSQL `SQLSTATE 23P01` ditangkap dan dikembalikan sebagai `409 Conflict`.
- **Server-Side Price Calculation:** Total harga dan validasi durasi (minimal 1 jam, kelipatan jam penuh) dihitung sepenuhnya di server.
- **Anti Double-Charge (Idempotency):** Endpoint pembayaran menggunakan *row-level lock* (`lockForUpdate()`) di dalam transaksi database serta mewajibkan header `Idempotency-Key`. Request berulang dengan key yang sama tidak membuat transaksi ganda.
- **UUID Primary Keys:** Menghindari enumerasi ID berurutan (mitigasi IDOR dasar).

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

## Endpoint API Utama (Fase 1)
| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Publik (`throttle:5,1`) | Registrasi akun baru |
| `POST` | `/api/auth/login` | Publik (`throttle:5,1`) | Login & mendapatkan Sanctum Bearer Token |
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

## Hasil Pengujian (Fase 1 Verification)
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
- [x] **Fase 1 (Backend API-First MVP):** Database schema, Auth (Argon2id + Sanctum), RBAC, Fields CRUD, Bookings (Exclusion Constraint), Payments (Idempotency-Key), Audit Log, & uji konkurensi.
- [ ] **Fase 2 (Frontend MVP):** Antarmuka web (login/register, katalog lapangan, pemilihan slot waktu, & checkout pembayaran).
- [ ] **Fase 3 (Security & Production Hardening):** Uji IDOR/keamanan lanjutan, konfigurasi CORS, *scheduled job* auto-expire booking `PENDING`, dan deployment.