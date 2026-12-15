# Kontrak API Microservices — Kedai Ummi

Base URL melalui API Gateway: `http://localhost:8080`
(Untuk emulator Android gunakan `http://10.0.2.2:8080`).

Seluruh format field JSON menggunakan **camelCase** agar kompatibel langsung dengan `fromJson` / `toJson` pada `warung-ummi/lib/data/models.dart`.

## Konvensi Umum

- **Auth Header**: `Authorization: Bearer <jwt_token>`
- **Format Error**:
  ```json
  { "error": "Pesan kesalahan yang ramah pengguna" }
  ```
- **Enum**:
  - `role`: `customer` | `admin`
  - `serviceType`: `dineIn` | `takeaway` | `delivery`
  - `status`: `pendingConfirmation` | `confirmed` | `preparing` | `readyForPickup` | `outForDelivery` | `completed` | `rejected` | `cancelled`
  - `paymentMethod`: `cash` | `transfer` | `qris`
  - `paymentStatus`: `pending` | `waitingVerification` | `paid` | `rejected` | `unpaid`

---

## 1. Auth Service (`/api/auth`, `/api/addresses`)

### Auth
- `GET /api/auth/health` — Cek status service & database
- `POST /api/auth/register` — Daftar akun pelanggan baru (`role` selalu `customer`)
  - Body: `{ "name", "email", "phone", "password" }`
  - Response `201`: `{ "token", "user" }`
- `POST /api/auth/login` — Login menggunakan `identifier` (email atau nomor telepon) + `password`
  - Body: `{ "identifier", "password" }`
  - Response `200`: `{ "token", "user" }`
- `POST /api/auth/guest` — Login cepat sebagai akun tamu (`tamu@kedaiummi.local`)
  - Response `200`: `{ "token", "user" }`
- `GET /api/auth/me` *(Auth)* — Ambil profil user yang sedang login
- `PATCH /api/auth/me` *(Auth)* — Update `{ "name", "phone" }` profil user

### Addresses *(Auth)*
- `GET /api/addresses` — Daftar alamat milik user login
- `POST /api/addresses` — Tambah alamat (`{ "label", "recipient", "phone", "detail", "zoneId", "isPrimary" }`)
- `PATCH /api/addresses/:id` — Ubah alamat / set `isPrimary: true`
- `DELETE /api/addresses/:id` — Hapus alamat milik user login

---

## 2. Catalog Service (`/api/categories`, `/api/products`, `/api/tables`, `/api/settings`)

### Health
- `GET /api/catalog/health` — Cek status service & database

### Categories
- `GET /api/categories` — Daftar kategori (urut `sortOrder`, optional `?active=true`)
- `POST /api/categories` *(Admin)* — Tambah kategori (`{ "name", "emoji", "sortOrder", "active" }`)
- `PATCH /api/categories/:id` *(Admin)* — Ubah kategori
- `DELETE /api/categories/:id` *(Admin)* — Hapus kategori

### Products
- `GET /api/products` — Daftar produk beserta `variants` (optional `?categoryId=...&q=...&available=true`)
- `GET /api/products/:id` — Detail satu produk
- `POST /api/products` *(Admin)* — Tambah produk + array `variants: [{ "id"?, "name", "priceDelta" }]`
- `PATCH /api/products/:id` *(Admin)* — Ubah produk / ketersediaan / varian
- `DELETE /api/products/:id` *(Admin)* — Hapus produk

### Tables (Meja Dine-In)
- `GET /api/tables` — Daftar meja (optional `?active=true`)
- `POST /api/tables` *(Admin)* — Tambah meja (`{ "code", "label", "active" }`)
- `PATCH /api/tables/:id` *(Admin)* — Ubah meja
- `DELETE /api/tables/:id` *(Admin)* — Hapus meja

### Store Settings
- `GET /api/settings` — Ambil pengaturan kedai (status buka/tutup, jam buka, info rekening, catatan QRIS)
- `PATCH /api/settings` *(Admin)* — Update pengaturan kedai

---

## 3. Order & Delivery Service (`/api/orders`, `/api/payments`, `/api/deliveries`, `/api/zones`, `/api/couriers`, `/api/reports`)

### Health
- `GET /api/orders/health` — Cek status service & database

### Delivery Zones
- `GET /api/zones` — Daftar zona ongkir (optional `?active=true`)
- `POST /api/zones` *(Admin)* — Tambah zona (`{ "name", "fee", "active" }`)
- `PATCH /api/zones/:id` *(Admin)* — Ubah zona
- `DELETE /api/zones/:id` *(Admin)* — Hapus zona

### Couriers
- `GET /api/couriers` — Daftar kurir (optional `?active=true`)
- `POST /api/couriers` *(Admin)* — Tambah kurir (`{ "name", "phone", "active", "available" }`)
- `PATCH /api/couriers/:id` *(Admin)* — Ubah kurir / ketersediaan (`available` otomatis `false` saat sedang mengantar)
- `DELETE /api/couriers/:id` *(Admin)* — Hapus kurir

### Orders *(Auth)*
- `GET /api/orders` — Pelanggan melihat order miliknya; Admin melihat semua order (optional `?status=...&serviceType=...&paymentStatus=...&from=...&to=...&q=...`)
- `GET /api/orders/:id` — Detail order (hanya pemilik atau Admin)
- `POST /api/orders` — Buat order baru (checkout). Harga produk/varian divalidasi ke Catalog Service dan bahan Racik Pesanan dihitung dari `assembly-prices.json`.
- `POST /api/orders/:id/payment-proof` — Upload file bukti bayar (`multipart/form-data`, field `file`), mengubah `paymentStatus` menjadi `waitingVerification`.
- `PATCH /api/orders/:id/status` *(Admin)* — Transisi status (`{ "status", "note", "rejectionReason", "courierId" }`) sesuai alur valid `OrderStatus`.
- `PATCH /api/orders/:id/payment` *(Admin)* — Verifikasi pembayaran (`{ "paymentStatus": "paid" | "rejected", "note" }`).
- `PATCH /api/orders/:id/courier` *(Admin)* — Tugaskan kurir (`{ "courierId" }`).
- `POST /api/orders/:id/cancel` — Pelanggan membatalkan order selama status masih `pendingConfirmation`.

### Payment Management (`/api/payments`)
- `GET /api/payments/info` — Info rekening bank & catatan QRIS dari Catalog Service (`store_settings`).
- `GET /api/payments` *(Admin)* — Daftar semua data pembayaran (`?status=...&method=...&from=...&to=...`).
- `GET /api/payments/:orderId` *(Auth)* — Detail pembayaran satu pesanan (pemilik atau Admin).
- `POST /api/payments/:orderId/proof` *(Auth)* — Upload bukti pembayaran (`multipart/form-data`, field `file`).
- `PATCH /api/payments/:orderId/verify` *(Admin)* — Verifikasi pembayaran (`{ "paymentStatus": "paid" | "rejected", "note" }`).

### Delivery Management (`/api/deliveries`) *(Auth)*
- `GET /api/deliveries` *(Admin)* — Daftar penugasan pengiriman (`?status=...&courierId=...`).
- `GET /api/deliveries/:orderId` *(Auth)* — Status pengiriman satu pesanan (pemilik atau Admin).
- `PATCH /api/deliveries/:orderId/assign` *(Admin)* — Tugaskan kurir (`{ "courierId" }`).
- `PATCH /api/deliveries/:orderId/status` *(Admin)* — Update status pengiriman (`assigned` | `pickedUp` | `onTheWay` | `delivered` | `failed` | `cancelled`), otomatis sinkron dengan status pesanan & ketersediaan kurir.

### Reports
- `GET /api/reports/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` *(Admin)* — Ringkasan omzet, rata-rata transaksi, metode layanan, tren harian, dan produk terlaris (default: `paymentStatus=paid` dan bukan `rejected`/`cancelled`, dapat dioverride dengan `?status=...` / `?paymentStatus=...`).
- `GET /api/reports/transactions?from=...&to=...&limit=50&offset=0` *(Admin)* — Daftar transaksi rinci untuk laporan Admin.
- `GET /api/reports/history?status=...&serviceType=...&from=...&to=...` *(Auth)* — Riwayat pesanan (milik pelanggan atau semua untuk Admin).
