# Kedai Ummi — Microservices Workspace (PBL)

Workspace multi-service untuk aplikasi **Kedai Ummi** (`warung-ummi`). Arsitektur dibagi menjadi **3 backend microservice (Node.js/Express + PostgreSQL terpisah)**, **1 API Gateway (Nginx)**, dan **1 aplikasi Flutter** agar tim dapat membagi tugas secara paralel tanpa sering terjadi konflik kode.

## Arsitektur

```
Flutter App (warung-ummi)
         │
         ▼
API Gateway (Nginx :8080)
  ├── /api/auth, /api/addresses          ──▶ auth-service (:3001)     ──▶ auth_db (PostgreSQL :5433)
  ├── /api/categories, /api/products,
  │   /api/tables, /api/settings         ──▶ catalog-service (:3002)  ──▶ catalog_db (PostgreSQL :5434)
  └── /api/orders, /api/zones,
      /api/couriers, /api/reports,
      /uploads                           ──▶ order-service (:3003)    ──▶ order_db (PostgreSQL :5435)
```

## Pembagian Tugas Tim

| Modul | Folder | Tanggung Jawab |
|---|---|---|
| **Tim Auth** | `services/auth-service/` | Register, login JWT, profil, CRUD alamat pengiriman |
| **Tim Catalog** | `services/catalog-service/` | CRUD kategori, produk & varian, meja dine-in, pengaturan kedai |
| **Tim Order & Delivery** | `services/order-service/` | Checkout, transisi status order, verifikasi & upload bukti bayar, zona ongkir, kurir, laporan penjualan |
| **Tim Gateway / DevOps** | `gateway/`, `docker-compose.yml` | Routing API Gateway, CORS, environment, Docker setup |
| **Tim Mobile / Frontend** | `warung-ummi/` | Integrasi client REST API (`lib/data/` & `lib/state/providers.dart`) dengan kontrak di `docs/API_CONTRACT.md` |

## Menjalankan Seluruh Stack (Docker)

1. Salin environment template:
   ```bash
   cp .env.example .env
   ```
2. Jalankan semua database, microservice, dan API Gateway:
   ```bash
   docker compose up --build
   ```
3. Cek gateway & kesehatan masing-masing service:
   - Gateway health: `http://localhost:8080/health`
   - Auth health: `http://localhost:8080/api/auth/health`
   - Catalog health: `http://localhost:8080/api/catalog/health`
   - Order health: `http://localhost:8080/api/orders/health`

Setiap service otomatis membuat tabel (`initDb`) dan mengisi data awal (`seedIfEmpty`) saat pertama kali menyala, sesuai data awal di `warung-ummi/lib/data/seed_data.dart`.

## Akun Bawaan (Seed Data)

| Peran | Email | Kata Sandi |
|---|---|---|
| Admin | `admin@kedaiummi.id` | `admin123` |
| Pelanggan | `budi@mail.com` | `123456` |
| Pelanggan | `siti@mail.com` | `123456` |
| Pelanggan | `andi@mail.com` | `123456` |

## Menjalankan Satu Service Secara Lokal (Tanpa Docker untuk Node.js)

Misalnya anggota tim Auth ingin development lokal dengan hot-reload:

1. Nyalakan database-nya saja lewat Docker:
   ```bash
   docker compose up -d auth_db
   ```
2. Masuk ke folder service, install dependency, dan jalankan:
   ```bash
   cd services/auth-service
   npm install
   npm run dev
   ```

## Dokumentasi Terkait

- Kontrak API lengkap (endpoint, header, payload JSON): [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md)
- Dokumentasi aplikasi Flutter: [`warung-ummi/README.md`](warung-ummi/README.md)
