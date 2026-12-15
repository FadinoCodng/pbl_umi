import { useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowRight, Clock, MapPin, PackageOpen } from "lucide-react";
import { useStore } from "../data/store";
import {
  cn,
  formatDate,
  formatRupiah,
  isFinishedStatus,
  serviceMeta,
  timeAgo,
} from "../data/utils";
import { OrderStatusPill, PaymentPill } from "../components/StatusPill";
import { ProductImage } from "../components/ProductImage";
import { Reveal } from "../components/Reveal";

type Filter = "all" | "active" | "done";

export function OrdersPage() {
  const { data, currentUser } = useStore();
  const [filter, setFilter] = useState<Filter>("all");

  const orders = useMemo(
    () =>
      data.orders
        .filter((order) => order.userId === currentUser?.id)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime(),
        ),
    [currentUser?.id, data.orders],
  );

  if (!currentUser) {
    return <Navigate to="/login?next=/orders" replace />;
  }

  const filtered = orders.filter((order) => {
    if (filter === "active") return !isFinishedStatus(order.status);
    if (filter === "done") return isFinishedStatus(order.status);
    return true;
  });

  return (
    <div className="orders-page">
      <div className="container">
        <div className="page-head">
          <div>
            <span className="eyebrow">Pesanan saya</span>
            <h1>
              Riwayat <em>hangat.</em>
            </h1>
            <p>Pantau pesanan aktif dan lihat kembali yang sudah selesai.</p>
          </div>
          <Link to="/menu" className="btn btn-ghost btn-sm">
            Pesan lagi
            <ArrowRight size={15} />
          </Link>
        </div>

        <div className="segmented">
          {(
            [
              { value: "all", label: "Semua", count: orders.length },
              {
                value: "active",
                label: "Aktif",
                count: orders.filter((order) => !isFinishedStatus(order.status))
                  .length,
              },
              {
                value: "done",
                label: "Selesai",
                count: orders.filter((order) => isFinishedStatus(order.status))
                  .length,
              },
            ] as { value: Filter; label: string; count: number }[]
          ).map((tab) => (
            <button
              key={tab.value}
              type="button"
              className={cn("segment", filter === tab.value && "active")}
              onClick={() => setFilter(tab.value)}
            >
              {tab.label}
              <span>{tab.count}</span>
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <PackageOpen size={26} strokeWidth={1.4} />
            <h3>Belum ada pesanan di sini</h3>
            <p>Pesanan Anda akan muncul di halaman ini.</p>
            <Link to="/menu" className="btn btn-dark btn-sm">
              Mulai pesan
              <ArrowRight size={15} />
            </Link>
          </div>
        ) : (
          <div className="order-list">
            {filtered.map((order, index) => (
              <Reveal key={order.id} delay={Math.min(index * 0.04, 0.2)}>
                <Link to={`/orders/${order.id}`} className="order-card">
                  <div className="order-card-top">
                    <div>
                      <span className="order-code">{order.code}</span>
                      <span className="order-date">
                        <Clock size={12} /> {timeAgo(order.createdAt)}
                      </span>
                    </div>
                    <OrderStatusPill status={order.status} />
                  </div>

                  <div className="order-card-mid">
                    <div className="order-thumbs">
                      {order.items.slice(0, 3).map((item, itemIndex) => (
                        <ProductImage
                          key={`${item.productId}-${itemIndex}`}
                          src={item.image}
                          alt={item.name}
                          emoji={item.emoji}
                          className="order-thumb"
                        />
                      ))}
                      {order.items.length > 3 && (
                        <span className="order-thumb more">
                          +{order.items.length - 3}
                        </span>
                      )}
                    </div>
                    <div className="order-items-text">
                      <strong>
                        {order.items
                          .map((item) => `${item.qty}× ${item.name}`)
                          .join(", ")}
                      </strong>
                      <span>
                        {serviceMeta[order.serviceType].label}
                        {order.tableCode ? ` · Meja ${order.tableCode}` : ""}
                        {order.zoneName ? ` · ${order.zoneName}` : ""}
                      </span>
                    </div>
                    <div className="order-card-total">
                      <span>{formatDate(order.createdAt)}</span>
                      <strong>{formatRupiah(order.total)}</strong>
                    </div>
                  </div>

                  <div className="order-card-bottom">
                    <PaymentPill status={order.paymentStatus} />
                    <span className="order-card-link">
                      Lihat detail <ArrowRight size={14} />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        )}

        <div className="orders-footnote">
          <MapPin size={14} />
          Pesanan dine-in akan disiapkan sesuai nomor meja yang Anda pilih.
        </div>
      </div>
    </div>
  );
}
