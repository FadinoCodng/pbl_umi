import { useState } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
} from "react-router-dom";
import {
  ArrowUpRight,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Package,
  Settings,
  ShoppingBag,
  Store,
  X,
} from "lucide-react";
import { useStore } from "../../data/store";
import { initialsOf } from "../../data/utils";
import { Logo } from "../../components/Layout";
import { useToast } from "../../components/Toast";

const adminLinks = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/orders", label: "Pesanan", icon: ShoppingBag },
  { to: "/admin/products", label: "Produk", icon: Package },
  { to: "/admin/settings", label: "Pengaturan", icon: Settings },
];

export function AdminLayout() {
  const { currentUser, data, logout } = useStore();
  const { toast } = useToast();
  const location = useLocation();
  const [navOpen, setNavOpen] = useState(false);

  if (!currentUser) {
    return (
      <Navigate
        to={`/login?next=${encodeURIComponent(location.pathname)}`}
        replace
      />
    );
  }

  if (currentUser.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  const sidebar = (
    <div className="admin-sidebar-inner">
      <Link to="/admin" className="admin-brand">
        <Logo />
        <span className="admin-brand-badge">Admin</span>
      </Link>

      <nav className="admin-nav">
        <span className="admin-nav-label">Ruang kerja</span>
        {adminLinks.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end}
            className={({ isActive }) =>
              isActive ? "admin-link active" : "admin-link"
            }
            onClick={() => setNavOpen(false)}
          >
            <link.icon size={17} strokeWidth={1.7} />
            {link.label}
          </NavLink>
        ))}
      </nav>

      <div className="admin-sidebar-foot">
        <div className={`admin-status ${data.settings.isOpen ? "open" : ""}`}>
          <span>
            <i />
            {data.settings.isOpen ? "Kedai buka" : "Kedai tutup"}
          </span>
          <span>{data.settings.openHours}</span>
        </div>

        <Link to="/" className="admin-store-link">
          <Store size={15} /> Lihat toko
          <ArrowUpRight size={14} />
        </Link>

        <div className="admin-user">
          <span className="avatar avatar-small">
            {initialsOf(currentUser.name)}
          </span>
          <div>
            <strong>{currentUser.name}</strong>
            <span>{currentUser.email}</span>
          </div>
          <button
            type="button"
            className="remove-btn"
            aria-label="Keluar"
            onClick={() => {
              logout();
              toast("Anda telah keluar");
            }}
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">{sidebar}</aside>

      <div className="admin-mobile-head">
        <Link to="/admin" className="header-logo">
          <Logo />
        </Link>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setNavOpen((value) => !value)}
          aria-label="Menu admin"
        >
          {navOpen ? <X size={20} /> : <MenuIcon size={20} />}
        </button>
      </div>

      {navOpen && (
        <div className="admin-mobile-nav">
          <div className="admin-mobile-nav-inner">{sidebar}</div>
        </div>
      )}

      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
