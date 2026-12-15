import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Package,
  ShoppingBag,
  TrendingUp,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { useStore } from "../../data/store";
import {
  formatRupiah,
  isFinishedStatus,
  statusMeta,
  timeAgo,
} from "../../data/utils";
import { OrderStatusPill } from "../../components/StatusPill";
import { useToast } from "../../components/Toast";

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

// One snapshot per page load keeps the dashboard calculations stable.
const TODAY = new Date();

export function AdminDashboardPage() {
  const { data, currentUser, toggleStoreOpen } = useStore();
  const { toast } = useToast();

  const stats = useMemo(() => {
    const todaysOrders = data.orders.filter((order) =>
      sameDay(new Date(order.createdAt), TODAY),
    );
    const completedToday = todaysOrders.filter(
      (order) => order.status === "completed",
    );
    const revenueToday = completedToday.reduce(
      (sum, order) => sum + order.total,
      0,
    );
    const active = data.orders.filter(
      (order) => !isFinishedStatus(order.status),
    );
    const customers = data.users.filter((user) => user.role === "customer");
    return {
      todaysOrders,
      completedToday,
      revenueToday,
      active,
      customers,
    };
  }, [data.orders, data.users]);

  const chart = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(TODAY);
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (6 - index));
      const orders = data.orders.filter(
        (order) =>
          sameDay(new Date(order.createdAt), date) &&
          order.status === "completed",
      );
      return {
        date,
        label: date.toLocaleDateString("id-ID", { weekday: "short" }),
        value: orders.reduce((sum, order) => sum + order.total, 0),
        count: orders.length,
      };
    });
    const max = Math.max(...days.map((day) => day.value), 1);
    const todayLabel = TODAY.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    return { days, max, todayLabel };
  }, [data.orders]);

  const recent = [...data.orders]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .slice(0, 6);

  const queue = [
    { status: "pending" as const, count: data.orders.filter((o) => o.status === "pending").length },
    { status: "confirmed" as const, count: data.orders.filter((o) => o.status === "confirmed").length },
    { status: "preparing" as const, count: data.orders.filter((o) => o.status === "preparing").length },
    { status: "ready" as const, count: data.orders.filter((o) => o.status === "ready").length },
    { status: "delivering" as const, count: data.orders.filter((o) => o.status === "delivering").length },
  ];

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <span className="eyebrow">
            {chart.todayLabel}
          </span>
          <h1>
            Selamat datang, <em>{currentUser?.name}.</em>
          </h1>
          <p>Ini ringkasan kedai Anda hari ini.</p>
        </div>
        <div className="admin-head-actions">
          <button
            type="button"
            className={data.settings.isOpen ? "toggle open" : "toggle"}
            onClick={() => {
              toggleStoreOpen();
              toast(
                data.settings.isOpen
                  ? "Kedai ditandai tutup"
                  : "Kedai ditandai buka",
              );
            }}
          >
            <span className="toggle-knob" />
            <span>{data.settings.isOpen ? "Buka" : "Tutup"}</span>
          </button>
          <Link to="/admin/orders" className="btn btn-dark btn-sm">
            Kelola pesanan
            <ArrowRight size={15} />
          </Link>
        </div>
      </header>

      <div className="kpi-grid">
        <article className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-icon">
              <TrendingUp size={18} />
            </span>
            <span className="kpi-tag">
              {stats.completedToday.length} transaksi
            </span>
          </div>
          <span className="kpi-label">Pendapatan hari ini</span>
          <strong>{formatRupiah(stats.revenueToday)}</strong>
          <span className="kpi-foot">
            <ArrowUpRight size={13} /> Dari pesanan selesai
          </span>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-icon">
              <ShoppingBag size={18} />
            </span>
            <span className="kpi-tag">{stats.active.length} aktif</span>
          </div>
          <span className="kpi-label">Pesanan hari ini</span>
          <strong>{stats.todaysOrders.length}</strong>
          <span className="kpi-foot">
            <Clock size={13} /> {stats.active.length} perlu diproses
          </span>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-icon">
              <UtensilsCrossed size={18} />
            </span>
            <span className="kpi-tag">
              {data.products.filter((product) => product.available).length}{" "}
              tersedia
            </span>
          </div>
          <span className="kpi-label">Total menu</span>
          <strong>{data.products.length}</strong>
          <span className="kpi-foot">
            <Package size={13} /> {data.categories.length} kategori
          </span>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-icon">
              <Users size={18} />
            </span>
            <span className="kpi-tag">Pelanggan</span>
          </div>
          <span className="kpi-label">Total pelanggan</span>
          <strong>{stats.customers.length}</strong>
          <span className="kpi-foot">
            <CheckCircle2 size={13} /> Akun terdaftar
          </span>
        </article>
      </div>

      <div className="admin-grid-2">
        <section className="panel admin-chart">
          <div className="panel-head">
            <div>
              <h2>Penjualan 7 hari</h2>
              <span>Pesanan selesai per hari</span>
            </div>
            <span className="chart-total">
              {formatRupiah(chart.days.reduce((sum, day) => sum + day.value, 0))}
            </span>
          </div>
          <div className="chart">
            {chart.days.map((day) => (
              <div className="chart-col" key={day.date.toISOString()}>
                <span className="chart-value">
                  {day.value > 0
                    ? `${Math.round(day.value / 1000)}k`
                    : "—"}
                </span>
                <div className="chart-track">
                  <div
                    className="chart-bar"
                    style={{
                      height: `${Math.max(
                        4,
                        Math.round((day.value / chart.max) * 100),
                      )}%`,
                    }}
                    title={`${day.count} pesanan · ${formatRupiah(day.value)}`}
                  />
                </div>
                <span className="chart-label">{day.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="panel admin-queue">
          <div className="panel-head">
            <h2>Antrean</h2>
            <Link to="/admin/orders" className="link-arrow small">
              Semua <ArrowRight size={13} />
            </Link>
          </div>
          <div className="queue-list">
            {queue.map((item) => (
              <Link
                key={item.status}
                to="/admin/orders"
                className="queue-item"
              >
                <span className={`queue-dot dot-${statusMeta[item.status].tone}`} />
                <span>{statusMeta[item.status].label}</span>
                <strong>{item.count}</strong>
              </Link>
            ))}
          </div>
          <div className="queue-note">
            <Clock size={14} /> Rata-rata penyiapan 15 menit
          </div>
        </section>
      </div>

      <section className="panel admin-recent">
        <div className="panel-head">
          <h2>Pesanan terbaru</h2>
          <Link to="/admin/orders" className="link-arrow small">
            Lihat semua <ArrowRight size={13} />
          </Link>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Pelanggan</th>
                <th>Layanan</th>
                <th>Total</th>
                <th>Status</th>
                <th>Waktu</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {recent.map((order) => (
                <tr key={order.id}>
                  <td>
                    <span className="mono">{order.code}</span>
                  </td>
                  <td>{order.customerName}</td>
                  <td>
                    {order.serviceType === "dineIn"
                      ? `Dine-in · ${order.tableCode ?? "-"}`
                      : order.serviceType === "takeaway"
                        ? "Takeaway"
                        : "Delivery"}
                  </td>
                  <td>{formatRupiah(order.total)}</td>
                  <td>
                    <OrderStatusPill status={order.status} />
                  </td>
                  <td className="muted-cell">{timeAgo(order.createdAt)}</td>
                  <td>
                    <Link
                      to={`/orders/${order.id}`}
                      className="table-link"
                      aria-label="Detail"
                    >
                      <ArrowUpRight size={15} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
