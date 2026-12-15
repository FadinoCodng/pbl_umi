import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Clock,
  LayoutDashboard,
  LogOut,
  MapPin,
  Phone,
  RotateCcw,
  ShoppingBag,
  UserRound,
} from "lucide-react";
import { useStore } from "../data/store";
import {
  formatDate,
  formatRupiah,
  initialsOf,
  isFinishedStatus,
} from "../data/utils";
import { useToast } from "../components/Toast";
import { Reveal } from "../components/Reveal";

export function ProfilePage() {
  const { currentUser, data, updateProfile, logout, resetDemo } = useStore();
  const { toast } = useToast();
  const [name, setName] = useState(currentUser?.name ?? "");
  const [phone, setPhone] = useState(currentUser?.phone ?? "");

  if (!currentUser) {
    return <Navigate to="/login?next=/profile" replace />;
  }

  const myOrders = data.orders.filter(
    (order) => order.userId === currentUser.id,
  );
  const activeOrders = myOrders.filter(
    (order) => !isFinishedStatus(order.status),
  );
  const spent = myOrders
    .filter((order) => order.status === "completed")
    .reduce((sum, order) => sum + order.total, 0);

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      toast("Nama minimal 2 karakter");
      return;
    }
    updateProfile({ name: name.trim(), phone: phone.trim() });
    toast("Profil diperbarui");
  };

  return (
    <div className="profile-page">
      <div className="container">
        <div className="page-head">
          <div>
            <span className="eyebrow">Akun</span>
            <h1>
              Profil <em>Anda.</em>
            </h1>
            <p>Kelola informasi akun dan lihat ringkasan aktivitas.</p>
          </div>
        </div>

        <div className="profile-grid">
          <Reveal className="profile-side">
            <div className="profile-card">
              <span className="avatar avatar-large">
                {initialsOf(currentUser.name)}
              </span>
              <h2>{currentUser.name}</h2>
              <span className="profile-email">{currentUser.email}</span>
              <span
                className={
                  currentUser.role === "admin" ? "role-badge admin" : "role-badge"
                }
              >
                {currentUser.role === "admin" ? "Admin kedai" : "Pelanggan"}
              </span>
              <div className="profile-since">
                <Clock size={13} />
                Bergabung {formatDate(currentUser.createdAt)}
              </div>

              <div className="profile-actions">
                {currentUser.role === "admin" ? (
                  <Link to="/admin" className="btn btn-dark btn-block btn-sm">
                    <LayoutDashboard size={15} /> Dashboard admin
                  </Link>
                ) : (
                  <Link to="/orders" className="btn btn-dark btn-block btn-sm">
                    <ShoppingBag size={15} /> Pesanan saya
                  </Link>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-block btn-sm"
                  onClick={() => {
                    logout();
                    toast("Anda telah keluar");
                  }}
                >
                  <LogOut size={15} /> Keluar
                </button>
              </div>
            </div>

            <div className="profile-stats">
              <div>
                <span>Pesanan</span>
                <strong>{myOrders.length}</strong>
              </div>
              <div>
                <span>Aktif</span>
                <strong>{activeOrders.length}</strong>
              </div>
              <div>
                <span>Total belanja</span>
                <strong>{formatRupiah(spent)}</strong>
              </div>
            </div>
          </Reveal>

          <Reveal className="profile-main" delay={0.08}>
            <section className="panel">
              <div className="panel-head">
                <h2>Informasi akun</h2>
                <span>Diperbarui otomatis</span>
              </div>
              <form className="profile-form" onSubmit={save}>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="profile-name">Nama</label>
                    <div className="input-icon">
                      <UserRound size={16} />
                      <input
                        id="profile-name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="profile-phone">Nomor telepon</label>
                    <div className="input-icon">
                      <Phone size={16} />
                      <input
                        id="profile-phone"
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                      />
                    </div>
                  </div>
                </div>
                <div className="field">
                  <label>Email</label>
                  <input value={currentUser.email} disabled />
                  <span className="field-hint">
                    Email tidak dapat diubah pada demo ini.
                  </span>
                </div>
                <button type="submit" className="btn btn-dark btn-sm">
                  <Check size={15} /> Simpan perubahan
                </button>
              </form>
            </section>

            <section className="panel">
              <div className="panel-head">
                <h2>Pintasan</h2>
              </div>
              <div className="shortcut-list">
                <Link to="/menu" className="shortcut">
                  <span className="detail-icon">
                    <ShoppingBag size={16} />
                  </span>
                  <div>
                    <strong>Pesan menu</strong>
                    <span>Lihat semua menu dan varian</span>
                  </div>
                  <ArrowRight size={15} />
                </Link>
                <Link to="/orders" className="shortcut">
                  <span className="detail-icon">
                    <Clock size={16} />
                  </span>
                  <div>
                    <strong>Riwayat pesanan</strong>
                    <span>Pantau status dan pesan ulang</span>
                  </div>
                  <ArrowRight size={15} />
                </Link>
                <Link to="/checkout" className="shortcut">
                  <span className="detail-icon">
                    <MapPin size={16} />
                  </span>
                  <div>
                    <strong>Checkout</strong>
                    <span>Lengkapi pesanan yang tertunda</span>
                  </div>
                  <ArrowRight size={15} />
                </Link>
              </div>
            </section>

            <section className="panel panel-soft">
              <div className="panel-head">
                <h2>Data demo</h2>
                <span>Lokal</span>
              </div>
              <p className="panel-copy small">
                Seluruh data disimpan di perangkat Anda (localStorage). Reset
                untuk kembali ke data awal presentasi.
              </p>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  if (window.confirm("Reset seluruh data demo?")) {
                    resetDemo();
                    toast("Data demo dikembalikan");
                  }
                }}
              >
                <RotateCcw size={14} /> Reset data demo
              </button>
            </section>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
