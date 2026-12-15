# Kedai Ummi — Web

Versi web dari aplikasi **Kedai Ummi**, dirancang ulang dengan tampilan minimalis: kertas hangat, tipografi serif, dan scene 3D prosedural. Aplikasi Flutter asli tetap utuh; proyek ini berdiri sendiri di folder `kedai-ummi-web/`.

## Menjalankan

```bash
cd kedai-ummi-web
npm install
npm run dev
```

Buka alamat yang ditampilkan Vite (default `http://localhost:5173`).

Build produksi:

```bash
npm run build
npm run preview
```

## Akun demo

| Peran      | Email                  | Kata sandi |
| ---------- | ---------------------- | ---------- |
| Admin      | `admin@kedaiummi.id`   | `admin123` |
| Pelanggan  | `budi@mail.com`        | `123456`   |

Tombol akun demo juga tersedia di halaman masuk.

## Fitur

**Toko**
- Beranda dengan hero 3D (mangkuk, mie, topping, uap) dan kamera sinematik.
- Menu lengkap dengan pencarian, filter kategori, dan status ketersediaan — bebas dilihat tanpa masuk.
- Detail produk: varian, topping, level pedas, jumlah, catatan.
- Keranjang drawer dengan ubah jumlah dan hapus item.
- Checkout 3 langkah: detail pemesan, cara menikmati (dine-in/takeaway/delivery), dan pembayaran (tunai/transfer/QRIS).
- Pesanan saya + detail pesanan dengan linimasa status dan instruksi pembayaran.
- Profil, ubah data, dan masuk/daftar.

**Aturan tamu**
- Tamu bisa membuka beranda, menu, dan detail menu.
- Keranjang, checkout, pesanan, dan profil memerlukan akun. Aksi tamu diarahkan ke halaman masuk, lalu dikembalikan ke halaman asal setelah berhasil masuk.

**Admin**
- Dashboard: KPI, grafik penjualan 7 hari, antrean pesanan, dan tabel terbaru.
- Pesanan: filter status/pencarian, drawer detail, serta aksi ubah status dan pembayaran.
- Produk: pencarian, filter kategori, dan toggle ketersediaan.
- Pengaturan: identitas kedai, jam buka, status buka/tutup, dan reset data demo.

## Stack

- **React 19** + **TypeScript** + **Vite**
- **Three.js** via `@react-three/fiber` dan `@react-three/drei` untuk scene 3D
- **React Router** untuk routing
- **Framer Motion** untuk animasi masuk dan transisi
- **Lucide** untuk ikon
- CSS murni di `src/index.css` (tanpa framework UI)

## Struktur

```
src/
  App.tsx              # routing, judul halaman, scroll manager
  index.css            # seluruh desain & responsif
  components/          # layout, kartu produk, keranjang, toast, dll.
  data/
    seed.ts            # data awal: produk, kategori, pesanan, akun demo
    store.tsx          # state global + persistensi localStorage
    types.ts           # tipe domain
  pages/               # halaman toko
  pages/admin/         # halaman admin
  three/BowlScene.tsx  # scene Three.js
public/products/       # foto produk
```

## Penyimpanan data

Semua data (produk, pesanan, keranjang, sesi masuk) disimpan di `localStorage` dengan kunci `kedai-ummi-web-v1`, sehingga aplikasi berjalan tanpa backend. Untuk mengembalikan data contoh, gunakan **Reset data demo** di halaman Profil atau Pengaturan Admin, atau hapus kunci tersebut dari DevTools.

## Catatan deploy

Karena memakai `BrowserRouter`, host statis perlu fallback SPA ke `index.html` (misalnya rewrite `/*` → `/index.html` di Netlify/Vercel). Build menghasilkan bundel Three.js yang cukup besar; pemuatan awal bisa dioptimalkan dengan code-splitting jika diperlukan.
