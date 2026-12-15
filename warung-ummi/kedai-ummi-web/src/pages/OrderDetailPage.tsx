import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  Clock,
  Landmark,
  MapPin,
  Phone,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Store,
  Truck,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useStore } from "../data/store";
import type { OrderStatus, ServiceType } from "../data/types";
import {
  formatDateTime,
  formatRupiah,
  isFinishedStatus,
  paymentMethodMeta,
  progressSteps,
  serviceMeta,
  statusMeta,
} from "../data/utils";
import { OrderStatusPill, PaymentPill } from "../components/StatusPill";
import { ProductImage } from "../components/ProductImage";
import { useToast } from "../components/Toast";
import { useCartUI } from "../components/Layout";

const serviceIcons: Record<ServiceType, typeof Store> = {
  dineIn: UtensilsCrossed,
  takeaway: Store,
  delivery: Truck,
};

const paymentIcons = {
  cash: Banknote,
  transfer: Landmark,
  qris: QrCode,
};

function nextAction(order: {
  status: OrderStatus;
  serviceType: ServiceType;
}): { label: string; status: OrderStatus } | null {
  switch (order.status) {
    case "pending":
      return { label: "Terima pesanan", status: "confirmed" };
    case "confirmed":
      return { label: "Mulai siapkan", status: "preparing" };
    case "preparing":
      return order.serviceType === "delivery"
        ? { label: "Serahkan ke kurir", status: "delivering" }
        : { label: "Tandai siap diambil", status: "ready" };
    case "ready":
    case "delivering":
      return { label: "Selesaikan pesanan", status: "completed" };
    default:
      return null;
  }
}

export function OrderDetailPage() {
  const { id } = useParams();
  const { data, currentUser, updateOrderStatus, setPaymentStatus, addToCart } =
    useStore();
  const { toast } = useToast();
  const { setOpen } = useCartUI();
  const location = useLocation();
  const justPlaced = Boolean(
    (location.state as { justPlaced?: boolean } | null)?.justPlaced,
  );

  const order = data.orders.find((item) => item.id === id);

  if (!currentUser) {
    return (
      <Navigate to={`/login?next=/orders/${id ?? ""}`} replace />
    );
  }

  if (!order) {
    return (
      <div className="container not-found">
        <span className="eyebrow">Tidak ditemukan</span>
        <h1>Pesanan tidak ditemukan.</h1>
        <Link to="/orders" className="btn btn-dark">
          Lihat pesanan
          <ArrowRight size={16} />
        </Link>
      </div>
    );
  }

  const isAdmin = currentUser.role === "admin";
  if (!isAdmin && order.userId !== currentUser.id) {
    return (
      <div className="container not-found">
        <span className="eyebrow">Akses terbatas</span>
        <h1>Pesanan ini bukan milik Anda.</h1>
        <Link to="/orders" className="btn btn-dark">
          Kembali
          <ArrowRight size={16} />
        </Link>
      </div>
    );
  }

  const steps = progressSteps(order);
  const activeIndex = steps.indexOf(order.status);
  const currentIndex = isFinishedStatus(order.status)
    ? order.status === "completed"
      ? steps.length - 1
      : 0
    : activeIndex;
  const action = nextAction(order);
  const ServiceIcon = serviceIcons[order.serviceType];
  const PaymentIcon = paymentIcons[order.paymentMethod];

  const reorder = () => {
    order.items.forEach((item) => {
      const product = data.products.find(
        (candidate) => candidate.id === item.productId,
      );
      const variant = product?.variants.find(
        (candidate) => candidate.name === item.variantName,
      );
      addToCart({
        productId: item.productId,
        name: item.name,
        image: item.image,
        emoji: item.emoji,
        variantId: variant?.id,
        variantName: item.variantName,
        unitPrice: item.unitPrice,
        qty: item.qty,
        note: item.note ?? "",
      });
    });
    toast("Item pesanan ditambahkan ke keranjang");
    setOpen(true);
  };

  return (
    <div className="order-detail-page">
      <div className="container">
        <Link to={isAdmin ? "/admin/orders" : "/orders"} className="back-link">
          <ArrowLeft size={15} /> Kembali ke daftar pesanan
        </Link>

        {justPlaced && (
          <div className="success-banner">
            <span className="success-icon">
              <CheckCircle2 size={20} />
            </span>
            <div>
              <strong>Pesanan berhasil dibuat.</strong>
              <p>
                Simpan kode <b>{order.code}</b>. Admin kedai akan segera
                mengonfirmasi pesanan Anda.
              </p>
            </div>
            <Link to="/menu" className="btn btn-ghost btn-sm">
              Pesan lagi
              <ArrowRight size={15} />
            </Link>
          </div>
        )}

        <header className="order-hero">
          <div>
            <span className="eyebrow">
              {order.code} · {formatDateTime(order.createdAt)}
            </span>
            <h1>{statusMeta[order.status].label}</h1>
            <p>{statusMeta[order.status].hint}</p>
          </div>
          <div className="order-hero-status">
            <OrderStatusPill status={order.status} />
            <PaymentPill status={order.paymentStatus} />
          </div>
        </header>

        <div className="order-detail-grid">
          <div className="order-detail-main">
            <section className="panel">
              <div className="panel-head">
                <h2>Item pesanan</h2>
                <span>{order.items.length} jenis</span>
              </div>
              <div className="order-item-list">
                {order.items.map((item, index) => (
                  <div className="order-item" key={`${item.productId}-${index}`}>
                    <ProductImage
                      src={item.image}
                      alt={item.name}
                      emoji={item.emoji}
                      className="order-item-image"
                    />
                    <div className="order-item-body">
                      <strong>{item.name}</strong>
                      <span>
                        {item.variantName ?? "Pilihan kedai"}
                        {item.note ? ` · ${item.note}` : ""}
                      </span>
                      <small>
                        {item.qty} × {formatRupiah(item.unitPrice)}
                      </small>
                    </div>
                    <span className="order-item-total">
                      {formatRupiah(item.unitPrice * item.qty)}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {order.status !== "rejected" && order.status !== "cancelled" ? (
              <section className="panel">
                <div className="panel-head">
                  <h2>Perjalanan pesanan</h2>
                  <span>{serviceMeta[order.serviceType].label}</span>
                </div>
                <ol className="timeline">
                  {steps.map((step, index) => {
                    const entry = order.timeline.find(
                      (item) => item.status === step,
                    );
                    const state =
                      index < currentIndex
                        ? "done"
                        : index === currentIndex
                          ? order.status === "completed"
                            ? "done"
                            : "current"
                          : "upcoming";
                    return (
                      <li key={step} className={`timeline-step ${state}`}>
                        <span className="timeline-dot">
                          {state === "done" ? (
                            <Check size={12} strokeWidth={3} />
                          ) : state === "current" ? (
                            <i />
                          ) : null}
                        </span>
                        <div>
                          <strong>{statusMeta[step].label}</strong>
                          <span>
                            {entry
                              ? formatDateTime(entry.at)
                              : state === "upcoming"
                                ? "Menunggu"
                                : "—"}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ) : (
              <section className="panel panel-danger">
                <div className="panel-head">
                  <h2>Pesanan {statusMeta[order.status].label.toLowerCase()}</h2>
                </div>
                <p className="panel-copy">{statusMeta[order.status].hint}</p>
                <Link to="/menu" className="btn btn-ghost btn-sm">
                  Coba menu lain
                  <ArrowRight size={15} />
                </Link>
              </section>
            )}

            {order.note && (
              <section className="panel">
                <div className="panel-head">
                  <h2>Catatan</h2>
                </div>
                <p className="panel-copy">{order.note}</p>
              </section>
            )}
          </div>

          <aside className="order-detail-side">
            <section className="panel">
              <div className="panel-head">
                <h2>Ringkasan biaya</h2>
              </div>
              <div className="summary-totals compact">
                <div className="summary-line">
                  <span>Subtotal</span>
                  <span>{formatRupiah(order.subtotal)}</span>
                </div>
                <div className="summary-line">
                  <span>Ongkir</span>
                  <span>
                    {order.deliveryFee > 0
                      ? formatRupiah(order.deliveryFee)
                      : "Gratis"}
                  </span>
                </div>
                <div className="summary-line total">
                  <span>Total</span>
                  <strong>{formatRupiah(order.total)}</strong>
                </div>
              </div>
            </section>

            <section className="panel">
              <div className="panel-head">
                <h2>Detail layanan</h2>
              </div>
              <div className="detail-list">
                <div>
                  <span className="detail-icon">
                    <ServiceIcon size={16} />
                  </span>
                  <div>
                    <small>Layanan</small>
                    <strong>{serviceMeta[order.serviceType].label}</strong>
                  </div>
                </div>
                {order.tableCode && (
                  <div>
                    <span className="detail-icon">
                      <UtensilsCrossed size={16} />
                    </span>
                    <div>
                      <small>Meja</small>
                      <strong>Meja {order.tableCode}</strong>
                    </div>
                  </div>
                )}
                {order.address && (
                  <div>
                    <span className="detail-icon">
                      <MapPin size={16} />
                    </span>
                    <div>
                      <small>Alamat</small>
                      <strong>{order.address}</strong>
                      {order.zoneName && <span>{order.zoneName}</span>}
                    </div>
                  </div>
                )}
                <div>
                  <span className="detail-icon">
                    <Phone size={16} />
                  </span>
                  <div>
                    <small>Pemesan</small>
                    <strong>{order.customerName}</strong>
                    <span>{order.phone}</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="panel">
              <div className="panel-head">
                <h2>Pembayaran</h2>
                <PaymentPill status={order.paymentStatus} />
              </div>
              <div className="payment-detail">
                <span className="detail-icon">
                  <PaymentIcon size={16} />
                </span>
                <div>
                  <strong>{paymentMethodMeta[order.paymentMethod].label}</strong>
                  <span>
                    {paymentMethodMeta[order.paymentMethod].description}
                  </span>
                </div>
              </div>
              {order.paymentMethod === "transfer" && (
                <div className="payment-box">
                  <span>{data.settings.bankName}</span>
                  <strong>{data.settings.bankNumber}</strong>
                  <small>a.n. {data.settings.bankHolder}</small>
                </div>
              )}
              {order.paymentMethod === "qris" && (
                <p className="panel-copy small">{data.settings.qrisNote}</p>
              )}
              {isAdmin && order.paymentStatus === "waiting" && (
                <div className="admin-actions">
                  <button
                    type="button"
                    className="btn btn-dark btn-sm"
                    onClick={() => {
                      setPaymentStatus(order.id, "paid");
                      toast("Pembayaran diverifikasi");
                    }}
                  >
                    <ShieldCheck size={14} /> Verifikasi lunas
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setPaymentStatus(order.id, "rejected");
                      toast("Pembayaran ditolak");
                    }}
                  >
                    <X size={14} /> Tolak
                  </button>
                </div>
              )}
            </section>

            {isAdmin && (
              <section className="panel panel-accent">
                <div className="panel-head">
                  <h2>Aksi admin</h2>
                  <span>Demo</span>
                </div>
                {action ? (
                  <button
                    type="button"
                    className="btn btn-dark btn-block"
                    onClick={() => {
                      updateOrderStatus(order.id, action.status);
                      toast(`Status: ${statusMeta[action.status].label}`);
                    }}
                  >
                    {action.label}
                    <ArrowRight size={15} />
                  </button>
                ) : (
                  <p className="panel-copy small">
                    Pesanan sudah berada di status akhir.
                  </p>
                )}
                {!isFinishedStatus(order.status) && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-block btn-sm"
                    onClick={() => {
                      if (window.confirm("Tolak pesanan ini?")) {
                        updateOrderStatus(order.id, "rejected");
                        toast("Pesanan ditolak");
                      }
                    }}
                  >
                    Tolak pesanan
                  </button>
                )}
              </section>
            )}

            <button
              type="button"
              className="btn btn-ghost btn-block"
              onClick={reorder}
            >
              <RotateCcw size={15} /> Pesan ulang item ini
            </button>

            <div className="order-help">
              <Clock size={14} />
              <span>
                Butuh bantuan? Hubungi kedai di {data.settings.phone}.
              </span>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
