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

## 3. Order & Delivery Service (`/api/orders`, `/api/zones`, `/api/couriers`, `/api/reports`)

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
- `PATCH /api/couriers/:id` *(Admin)* — Ubah kurir / ketersediaan
- `DELETE /api/couriers/:id` *(Admin)* — Hapus kurir

### Orders *(Auth)*
- `GET /api/orders` — Pelanggan melihat order miliknya; Admin melihat semua order (optional `?status=...`)
- `GET /api/orders/:id` — Detail order (hanya pemilik atau Admin)
- `POST /api/orders` — Buat order baru (checkout)
  - Body:
    ```json
    {
      "serviceType": "delivery",
      "tableCode": null,
      "addressText": "Jl. Melati No. 12...",
      "zoneId": "zone-sekitar",
      "paymentMethod": "qris",
      "note": "Sambal dipisah",
      "items": [
        {
          "productId": "prod-kebab",
          "name": "Kebab",
          "image": "assets/images/products/kebab.jpg",
          "emoji": "🌯",
          "variantName": "Daging Keju",
          "unitPrice": 9000,
          "qty": 2,
          "note": ""
        }
      ]
    }
    ```
  - Ongkir (`deliveryFee`) dihitung dari `zoneId` di Order Service (untuk `delivery`), dan `items` menyimpan snapshot harga/nama saat checkout.
- `POST /api/orders/:id/payment-proof` — Upload file bukti bayar (`multipart/form-data`, field `file`), mengubah `paymentStatus` menjadi `waitingVerification`.
- `PATCH /api/orders/:id/status` *(Admin)* — Transisi status (`{ "status", "note", "rejectionReason" }`) sesuai alur valid `OrderStatus`.
- `PATCH /api/orders/:id/payment` *(Admin)* — Verifikasi pembayaran (`{ "paymentStatus": "paid" | "rejected", "note" }`).
- `PATCH /api/orders/:id/courier` *(Admin)* — Tugaskan kurir (`{ "courierId" }`).
- `POST /api/orders/:id/cancel` — Pelanggan membatalkan order selama status masih `pendingConfirmation`.

### Reports *(Admin)*
- `GET /api/reports/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` — Ringkasan omzet, jumlah pesanan selesai, dan produk terlaris.
