# ERD Database `order_db` — Order & Delivery Service

Database `order_db` (PostgreSQL, port `5435`) mengelola seluruh siklus pesanan, item & kustomisasi Racik Pesanan, pembayaran, zona ongkir, serta penugasan kurir.

## Diagram Relasi Entitas (ERD)

```mermaid
erDiagram
    delivery_zones ||--o{ orders : "zone_id"
    delivery_zones ||--o{ delivery_assignments : "zone_id"
    orders ||--|{ order_items : "order_id"
    order_items ||--o{ order_item_customizations : "order_item_id"
    orders ||--|| payments : "order_id"
    orders ||--o| delivery_assignments : "order_id"
    couriers ||--o{ delivery_assignments : "courier_id"

    delivery_zones {
        text id PK
        text name
        int fee
        boolean active
        timestamptz created_at
        timestamptz updated_at
    }

    couriers {
        text id PK
        text name
        text phone
        boolean active
        boolean available
        timestamptz created_at
        timestamptz updated_at
    }

    orders {
        text id PK
        text order_number UK
        text user_id
        text customer_name
        text customer_phone
        text service_type "dineIn | takeaway | delivery"
        text table_code
        text address_text
        text zone_id FK
        text zone_name
        int subtotal
        int delivery_fee
        int total
        text status
        text payment_method "cash | transfer | qris"
        text note
        text rejection_reason
        jsonb timeline
        timestamptz created_at
        timestamptz updated_at
    }

    order_items {
        text id PK
        text order_id FK
        text product_id
        text name
        text image
        text emoji
        text variant_id
        text variant_name
        int unit_price
        int qty
        int line_total
        text note
        text customization_summary
        text service_type
        timestamptz created_at
    }

    order_item_customizations {
        text id PK
        text order_item_id FK
        text ingredient_id
        text ingredient_name
        text ingredient_group
        int unit_price
        boolean included_in_variant
        timestamptz created_at
    }

    payments {
        text id PK
        text order_id UK,FK
        text method "cash | transfer | qris"
        text status "pending | waitingVerification | paid | rejected | unpaid"
        int amount
        text proof_path
        text bank_name
        text bank_number
        text bank_holder
        text qris_note
        text verified_by
        timestamptz verified_at
        text verification_note
        timestamptz uploaded_at
        timestamptz created_at
        timestamptz updated_at
    }

    delivery_assignments {
        text id PK
        text order_id UK,FK
        text courier_id FK
        text courier_name
        text courier_phone
        text zone_id FK
        text zone_name
        int delivery_fee
        text address_text
        text status "assigned | pickedUp | onTheWay | delivered | failed | cancelled"
        text note
        timestamptz assigned_at
        timestamptz picked_up_at
        timestamptz delivered_at
        timestamptz created_at
        timestamptz updated_at
    }
```

## Ringkasan Tabel & Relasi

| Tabel | Peran | Relasi Utama |
|---|---|---|
| `orders` | Header pesanan (`dineIn`, `takeaway`, `delivery`), subtotal, ongkir, total, status, dan timeline | `zone_id -> delivery_zones(id)` |
| `order_items` | Snapshot item produk/varian yang dipesan pada saat checkout | `order_id -> orders(id) ON DELETE CASCADE` |
| `order_item_customizations` | Detail bahan tambahan / Racik Pesanan per item pesanan | `order_item_id -> order_items(id) ON DELETE CASCADE` |
| `payments` | Data pembayaran, bukti bayar, snapshot info rekening/QRIS, dan status verifikasi Admin | `order_id -> orders(id) ON DELETE CASCADE` (1-to-1) |
| `delivery_zones` | Master zona pengiriman dan tarif ongkir | Direferensikan oleh `orders` & `delivery_assignments` |
| `couriers` | Master data kurir dan status ketersediaan (`available`) | Direferensikan oleh `delivery_assignments` |
| `delivery_assignments` | Penugasan kurir dan pelacakan status pengiriman untuk pesanan `delivery` | `order_id -> orders(id)`, `courier_id -> couriers(id)`, `zone_id -> delivery_zones(id)` |
