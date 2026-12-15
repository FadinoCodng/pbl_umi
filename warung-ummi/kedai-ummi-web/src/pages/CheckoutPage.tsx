import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Bike,
  Clock,
  Landmark,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  UtensilsCrossed,
} from "lucide-react";
import { useStore } from "../data/store";
import type { PaymentMethod, ServiceType } from "../data/types";
import {
  cartSubtotal,
  cn,
  formatRupiah,
  paymentMethodMeta,
  serviceMeta,
} from "../data/utils";
import { useToast } from "../components/Toast";
import { ProductImage } from "../components/ProductImage";

const serviceIcons = {
  dineIn: UtensilsCrossed,
  takeaway: ShoppingBag,
  delivery: Bike,
};

const paymentIcons = {
  cash: Banknote,
  transfer: Landmark,
  qris: QrCode,
};

export function CheckoutPage() {
  const { data, currentUser, placeOrder } = useStore();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(currentUser?.name ?? "");
  const [phone, setPhone] = useState(currentUser?.phone ?? "");
  const [serviceType, setServiceType] = useState<ServiceType>("dineIn");
  const [tableCode, setTableCode] = useState(data.tables[0]?.code ?? "");
  const [address, setAddress] = useState(
    "Jl. Melati No. 12, Sukajadi, Bandung",
  );
  const [zoneId, setZoneId] = useState(data.zones[0]?.id ?? "");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const zone = data.zones.find((item) => item.id === zoneId);
  const subtotal = cartSubtotal(data.cart);
  const deliveryFee = serviceType === "delivery" ? (zone?.fee ?? 0) : 0;
  const total = subtotal + deliveryFee;

  const selectedTable = useMemo(
    () => data.tables.find((table) => table.code === tableCode),
    [data.tables, tableCode],
  );

  if (!currentUser) {
    return <Navigate to="/login?next=/checkout" replace />;
  }

  if (data.cart.length === 0) {
    return (
      <div className="container checkout-empty">
        <div className="empty-state">
          <ShoppingBag size={26} strokeWidth={1.4} />
          <h2>Keranjang masih kosong</h2>
          <p>Tambahkan menu favorit Anda terlebih dahulu.</p>
          <Link to="/menu" className="btn btn-dark btn-sm">
            Jelajahi menu
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    );
  }

  const validate = () => {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = "Nama minimal 2 karakter.";
    if (phone.replace(/\D/g, "").length < 9)
      next.phone = "Nomor telepon belum valid.";
    if (serviceType === "dineIn" && !tableCode)
      next.table = "Pilih meja Anda.";
    if (serviceType === "delivery" && address.trim().length < 8)
      next.address = "Alamat pengantaran terlalu singkat.";
    if (serviceType === "delivery" && !zoneId)
      next.zone = "Pilih zona pengantaran.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate() || submitting) return;
    setSubmitting(true);
    try {
      const order = await placeOrder({
        customerName: name.trim(),
        phone: phone.trim(),
        serviceType,
        tableCode: serviceType === "dineIn" ? tableCode : undefined,
        address: serviceType === "delivery" ? address.trim() : undefined,
        zoneId: serviceType === "delivery" ? zoneId : undefined,
        paymentMethod,
        note: note.trim(),
      });
      toast("Pesanan berhasil dibuat");
      navigate(`/orders/${order.id}`, { state: { justPlaced: true } });
    } catch (err) {
      setSubmitting(false);
      toast(
        err instanceof Error ? err.message : "Gagal membuat pesanan.",
      );
    }
  };

  return (
    <div className="checkout-page">
      <div className="container">
        <div className="checkout-head">
          <Link to="/menu" className="back-link">
            <ArrowLeft size={15} /> Kembali ke menu
          </Link>
          <span className="eyebrow">Checkout</span>
          <h1>Selesaikan pesanan.</h1>
          <p>
            Pilih cara menikmati dan pembayaran. Kami akan mengonfirmasi pesanan
            Anda secepatnya.
          </p>
        </div>

        <form className="checkout-grid" onSubmit={submit}>
          <div className="checkout-main">
            <section className="form-card">
              <div className="form-card-head">
                <span className="form-step">01</span>
                <div>
                  <h2>Detail pemesan</h2>
                  <p>Untuk konfirmasi dan kebutuhan pengantaran.</p>
                </div>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="checkout-name">Nama</label>
                  <input
                    id="checkout-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Nama lengkap"
                    autoComplete="name"
                  />
                  {errors.name && <span className="field-error">{errors.name}</span>}
                </div>
                <div className="field">
                  <label htmlFor="checkout-phone">Nomor telepon</label>
                  <input
                    id="checkout-phone"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    inputMode="tel"
                    autoComplete="tel"
                  />
                  {errors.phone && (
                    <span className="field-error">{errors.phone}</span>
                  )}
                </div>
              </div>
            </section>

            <section className="form-card">
              <div className="form-card-head">
                <span className="form-step">02</span>
                <div>
                  <h2>Cara menikmati</h2>
                  <p>Pilih layanan yang paling nyaman untuk Anda.</p>
                </div>
              </div>

              <div className="option-cards">
                {(Object.keys(serviceMeta) as ServiceType[]).map((type) => {
                  const Icon = serviceIcons[type];
                  return (
                    <button
                      key={type}
                      type="button"
                      className={cn(
                        "option-card",
                        serviceType === type && "active",
                      )}
                      onClick={() => setServiceType(type)}
                    >
                      <span className="option-card-icon">
                        <Icon size={19} strokeWidth={1.6} />
                      </span>
                      <span>
                        <strong>{serviceMeta[type].label}</strong>
                        <small>{serviceMeta[type].description}</small>
                      </span>
                      <i />
                    </button>
                  );
                })}
              </div>

              {serviceType === "dineIn" && (
                <div className="field conditional">
                  <label htmlFor="checkout-table">Pilih meja</label>
                  <select
                    id="checkout-table"
                    value={tableCode}
                    onChange={(event) => setTableCode(event.target.value)}
                  >
                    {data.tables
                      .filter((table) => table.active)
                      .map((table) => (
                        <option key={table.id} value={table.code}>
                          {table.label}
                        </option>
                      ))}
                  </select>
                  <span className="field-hint">
                    Meja {selectedTable?.code ?? "-"} akan kami siapkan.
                  </span>
                  {errors.table && (
                    <span className="field-error">{errors.table}</span>
                  )}
                </div>
              )}

              {serviceType === "delivery" && (
                <>
                  <div className="field conditional">
                    <label htmlFor="checkout-address">Alamat pengantaran</label>
                    <textarea
                      id="checkout-address"
                      rows={3}
                      value={address}
                      onChange={(event) => setAddress(event.target.value)}
                      placeholder="Jalan, nomor, RT/RW, kelurahan, kota"
                    />
                    {errors.address && (
                      <span className="field-error">{errors.address}</span>
                    )}
                  </div>
                  <div className="field">
                    <label htmlFor="checkout-zone">Zona pengantaran</label>
                    <select
                      id="checkout-zone"
                      value={zoneId}
                      onChange={(event) => setZoneId(event.target.value)}
                    >
                      {data.zones
                        .filter((item) => item.active)
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name} · {formatRupiah(item.fee)}
                          </option>
                        ))}
                    </select>
                    {errors.zone && (
                      <span className="field-error">{errors.zone}</span>
                    )}
                  </div>
                </>
              )}

              {serviceType === "takeaway" && (
                <p className="inline-note">
                  <Clock size={14} /> Siap diambil di {data.settings.address}.
                </p>
              )}
            </section>

            <section className="form-card">
              <div className="form-card-head">
                <span className="form-step">03</span>
                <div>
                  <h2>Pembayaran</h2>
                  <p>Pilih metode yang Anda inginkan.</p>
                </div>
              </div>

              <div className="option-cards">
                {(Object.keys(paymentMethodMeta) as PaymentMethod[]).map(
                  (method) => {
                    const Icon = paymentIcons[method];
                    return (
                      <button
                        key={method}
                        type="button"
                        className={cn(
                          "option-card",
                          paymentMethod === method && "active",
                        )}
                        onClick={() => setPaymentMethod(method)}
                      >
                        <span className="option-card-icon">
                          <Icon size={19} strokeWidth={1.6} />
                        </span>
                        <span>
                          <strong>{paymentMethodMeta[method].label}</strong>
                          <small>{paymentMethodMeta[method].description}</small>
                        </span>
                        <i />
                      </button>
                    );
                  },
                )}
              </div>

              {paymentMethod === "transfer" && (
                <div className="payment-info">
                  <span className="eyebrow">Rekening kedai</span>
                  <strong>
                    {data.settings.bankName} · {data.settings.bankNumber}
                  </strong>
                  <span>a.n. {data.settings.bankHolder}</span>
                  <small>
                    Bukti transfer diverifikasi manual oleh admin kedai.
                  </small>
                </div>
              )}
              {paymentMethod === "qris" && (
                <div className="payment-info">
                  <span className="eyebrow">QRIS</span>
                  <p>{data.settings.qrisNote}</p>
                  <small>
                    Tunjukkan bukti pembayaran saat mengambil pesanan atau
                    kepada kurir.
                  </small>
                </div>
              )}
              {paymentMethod === "cash" && (
                <p className="inline-note">
                  <Banknote size={14} /> Bayar tunai saat pesanan diterima.
                </p>
              )}

              <div className="field">
                <label htmlFor="checkout-note">Catatan pesanan</label>
                <textarea
                  id="checkout-note"
                  rows={2}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Contoh: jangan terlalu pedas, antar setelah pukul 18.00…"
                />
              </div>
            </section>
          </div>

          <aside className="checkout-summary">
            <div className="summary-card">
              <div className="summary-head">
                <h2>Ringkasan</h2>
                <span>{data.cart.length} item</span>
              </div>

              <div className="summary-items">
                {data.cart.map((line) => (
                  <div className="summary-item" key={line.id}>
                    <ProductImage
                      src={line.image}
                      alt={line.name}
                      emoji={line.emoji}
                      className="summary-thumb"
                    />
                    <div>
                      <strong>
                        {line.qty}× {line.name}
                      </strong>
                      <span>{line.variantName ?? "Pilihan kedai"}</span>
                    </div>
                    <span>{formatRupiah(line.unitPrice * line.qty)}</span>
                  </div>
                ))}
              </div>

              <div className="summary-totals">
                <div className="summary-line">
                  <span>Subtotal</span>
                  <span>{formatRupiah(subtotal)}</span>
                </div>
                <div className="summary-line">
                  <span>Ongkir</span>
                  <span>
                    {serviceType === "delivery"
                      ? formatRupiah(deliveryFee)
                      : "Gratis"}
                  </span>
                </div>
                <div className="summary-line muted">
                  <span>Pajak</span>
                  <span>Termasuk</span>
                </div>
                <div className="summary-line total">
                  <span>Total</span>
                  <strong>{formatRupiah(total)}</strong>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-dark btn-block btn-tall"
                disabled={submitting}
              >
                {submitting ? "Memproses…" : "Buat pesanan"}
                <ArrowRight size={16} />
              </button>

              <p className="summary-fineprint">
                <ShieldCheck size={14} />
                Dengan membuat pesanan, Anda menyetujui kebijakan kedai.
              </p>
            </div>
          </aside>
        </form>
      </div>
    </div>
  );
}
