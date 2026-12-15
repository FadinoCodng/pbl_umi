import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Banknote,
  Bike,
  Check,
  ClipboardList,
  Landmark,
  MapPin,
  QrCode,
  Search,
  ShoppingBag,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useStore } from "../../data/store";
import type { OrderStatus, ServiceType } from "../../data/types";
import {
  cn,
  formatDateTime,
  formatRupiah,
  isFinishedStatus,
  paymentMethodMeta,
  serviceMeta,
  statusMeta,
  timeAgo,
} from "../../data/utils";
import { OrderStatusPill, PaymentPill } from "../../components/StatusPill";
import { ProductImage } from "../../components/ProductImage";
import { useToast } from "../../components/Toast";

type Filter = "all" | "new" | "process" | "ready" | "done";

const serviceIcons: Record<ServiceType, typeof ShoppingBag> = {
  dineIn: UtensilsCrossed,
  takeaway: ShoppingBag,
  delivery: Bike,
};

const paymentIcons = {
  cash: Banknote,
  transfer: Landmark,
  qris: QrCode,
};

function nextAction(status: OrderStatus, serviceType: ServiceType) {
  switch (status) {
    case "pending":
      return { label: "Terima pesanan", status: "confirmed" as OrderStatus };
    case "confirmed":
      return { label: "Mulai siapkan", status: "preparing" as OrderStatus };
    case "preparing":
      return serviceType === "delivery"
        ? { label: "Serahkan ke kurir", status: "delivering" as OrderStatus }
        : { label: "Siap diambil", status: "ready" as OrderStatus };
    case "ready":
    case "delivering":
      return { label: "Selesaikan", status: "completed" as OrderStatus };
    default:
      return null;
  }
}

export function AdminOrdersPage() {
  const { data, updateOrderStatus, setPaymentStatus } = useStore();
  const { toast } = useToast();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const orders = useMemo(
    () =>
      [...data.orders].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [data.orders],
  );

  const filtered = orders.filter((order) => {
    if (filter === "new" && order.status !== "pending") return false;
    if (
      filter === "process" &&
      !["confirmed", "preparing"].includes(order.status)
    )
      return false;
    if (filter === "ready" && !["ready", "delivering"].includes(order.status))
      return false;
    if (filter === "done" && !isFinishedStatus(order.status)) return false;
    const normalized = query.trim().toLowerCase();
    if (!normalized) return true;
    return (
      order.code.toLowerCase().includes(normalized) ||
      order.customerName.toLowerCase().includes(normalized) ||
      order.phone.toLowerCase().includes(normalized)
    );
  });

  const counts = {
    all: orders.length,
    new: orders.filter((order) => order.status === "pending").length,
    process: orders.filter((order) =>
      ["confirmed", "preparing"].includes(order.status),
    ).length,
    ready: orders.filter((order) =>
      ["ready", "delivering"].includes(order.status),
    ).length,
    done: orders.filter((order) => isFinishedStatus(order.status)).length,
  };

  const selected = orders.find((order) => order.id === selectedId) ?? null;

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <span className="eyebrow">Operasional</span>
          <h1>
            Pesanan <em>masuk.</em>
          </h1>
          <p>Kelola antrean, verifikasi pembayaran, dan perbarui status.</p>
        </div>
        <Link to="/admin" className="btn btn-ghost btn-sm">
          Kembali ke dashboard
          <ArrowUpRight size={15} />
        </Link>
      </header>

      <div className="admin-toolbar">
        <div className="search-field compact">
          <Search size={15} />
          <input
            type="search"
            placeholder="Cari kode, nama, atau telepon…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Cari pesanan"
          />
        </div>
        <div className="segmented admin-segmented">
          {(
            [
              ["all", "Semua"],
              ["new", "Baru"],
              ["process", "Diproses"],
              ["ready", "Siap/Diantar"],
              ["done", "Selesai"],
            ] as [Filter, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={cn("segment", filter === value && "active")}
              onClick={() => setFilter(value)}
            >
              {label}
              <span>{counts[value]}</span>
            </button>
          ))}
        </div>
      </div>

      <section className="panel admin-table-panel">
        <div className="table-wrap">
          <table className="data-table admin-orders-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Pelanggan</th>
                <th>Layanan</th>
                <th>Total</th>
                <th>Pembayaran</th>
                <th>Status</th>
                <th>Waktu</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((order) => {
                const ServiceIcon = serviceIcons[order.serviceType];
                return (
                  <tr
                    key={order.id}
                    className="clickable-row"
                    onClick={() => setSelectedId(order.id)}
                  >
                    <td>
                      <span className="mono">{order.code}</span>
                    </td>
                    <td>
                      <div className="table-customer">
                        <strong>{order.customerName}</strong>
                        <span>{order.phone}</span>
                      </div>
                    </td>
                    <td>
                      <span className="table-service">
                        <ServiceIcon size={14} />
                        {serviceMeta[order.serviceType].label}
                        {order.tableCode ? ` · ${order.tableCode}` : ""}
                      </span>
                    </td>
                    <td>{formatRupiah(order.total)}</td>
                    <td>
                      <PaymentPill status={order.paymentStatus} />
                    </td>
                    <td>
                      <OrderStatusPill status={order.status} />
                    </td>
                    <td className="muted-cell">{timeAgo(order.createdAt)}</td>
                    <td>
                      <button
                        type="button"
                        className="table-link"
                        aria-label={`Buka ${order.code}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedId(order.id);
                        }}
                      >
                        <ArrowUpRight size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="empty-state small">
            <ClipboardList size={22} strokeWidth={1.4} />
            <h3>Tidak ada pesanan</h3>
            <p>Coba ubah filter atau kata kunci pencarian.</p>
          </div>
        )}
      </section>

      <AnimatePresence>
        {selected && (
          <>
            <motion.button
              type="button"
              className="drawer-overlay"
              aria-label="Tutup detail"
              onClick={() => setSelectedId(null)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.aside
              className="admin-drawer"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
            >
              <div className="drawer-head">
                <div>
                  <span className="eyebrow">{selected.code}</span>
                  <h2>{selected.customerName}</h2>
                  <span className="drawer-sub">
                    {formatDateTime(selected.createdAt)}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setSelectedId(null)}
                  aria-label="Tutup"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="drawer-status-row">
                <OrderStatusPill status={selected.status} />
                <PaymentPill status={selected.paymentStatus} />
              </div>

              <div className="admin-drawer-body">
                <div className="admin-drawer-section">
                  <span className="option-label">Item pesanan</span>
                  {selected.items.map((item, index) => (
                    <div className="drawer-item" key={index}>
                      <ProductImage
                        src={item.image}
                        alt={item.name}
                        emoji={item.emoji}
                        className="drawer-item-image"
                      />
                      <div>
                        <strong>
                          {item.qty}× {item.name}
                        </strong>
                        <span>{item.variantName ?? "Pilihan kedai"}</span>
                        {item.note && <small>{item.note}</small>}
                      </div>
                      <span>{formatRupiah(item.unitPrice * item.qty)}</span>
                    </div>
                  ))}
                </div>

                <div className="admin-drawer-section">
                  <span className="option-label">Pengantaran</span>
                  <div className="detail-list">
                    <div>
                      <span className="detail-icon">
                        {selected.serviceType === "delivery" ? (
                          <MapPin size={15} />
                        ) : (
                          <UtensilsCrossed size={15} />
                        )}
                      </span>
                      <div>
                        <small>{serviceMeta[selected.serviceType].label}</small>
                        <strong>
                          {selected.tableCode
                            ? `Meja ${selected.tableCode}`
                            : selected.address ?? "Ambil di kedai"}
                        </strong>
                        {selected.zoneName && <span>{selected.zoneName}</span>}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="admin-drawer-section">
                  <span className="option-label">Pembayaran</span>
                  <div className="payment-detail">
                    <span className="detail-icon">
                      {(() => {
                        const Icon = paymentIcons[selected.paymentMethod];
                        return <Icon size={15} />;
                      })()}
                    </span>
                    <div>
                      <strong>
                        {paymentMethodMeta[selected.paymentMethod].label}
                      </strong>
                      <span>{formatRupiah(selected.total)}</span>
                    </div>
                  </div>
                  {selected.paymentStatus === "waiting" && (
                    <div className="admin-actions">
                      <button
                        type="button"
                        className="btn btn-dark btn-sm"
                        onClick={() => {
                          setPaymentStatus(selected.id, "paid");
                          toast("Pembayaran diverifikasi");
                        }}
                      >
                        <Check size={14} /> Verifikasi
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setPaymentStatus(selected.id, "rejected");
                          toast("Pembayaran ditolak");
                        }}
                      >
                        <X size={14} /> Tolak
                      </button>
                    </div>
                  )}
                </div>

                {selected.note && (
                  <div className="admin-drawer-section">
                    <span className="option-label">Catatan pelanggan</span>
                    <p className="panel-copy small">{selected.note}</p>
                  </div>
                )}

                <div className="drawer-total">
                  <span>Total</span>
                  <strong>{formatRupiah(selected.total)}</strong>
                </div>
              </div>

              <div className="admin-drawer-foot">
                {(() => {
                  const action = nextAction(
                    selected.status,
                    selected.serviceType,
                  );
                  if (!action) {
                    return (
                      <Link
                        to={`/orders/${selected.id}`}
                        className="btn btn-ghost btn-block"
                      >
                        Lihat detail lengkap
                        <ArrowUpRight size={15} />
                      </Link>
                    );
                  }
                  return (
                    <>
                      <button
                        type="button"
                        className="btn btn-dark btn-block"
                        onClick={() => {
                          updateOrderStatus(selected.id, action.status);
                          toast(`Status: ${statusMeta[action.status].label}`);
                        }}
                      >
                        {action.label}
                        <ArrowUpRight size={15} />
                      </button>
                      {selected.status !== "pending" && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-block btn-sm"
                          onClick={() => {
                            if (window.confirm("Tolak pesanan ini?")) {
                              updateOrderStatus(selected.id, "rejected");
                              toast("Pesanan ditolak");
                            }
                          }}
                        >
                          Tolak pesanan
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
