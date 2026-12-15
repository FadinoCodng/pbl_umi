import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
} from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  AtSign,
  MapPin,
  Menu as MenuIcon,
  Phone,
  ShoppingBag,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useStore } from "../data/store";
import {
  cartSubtotal,
  formatRupiah,
  initialsOf,
  serviceMeta,
} from "../data/utils";
import { ProductImage } from "./ProductImage";
import { QuantityStepper } from "./QuantityStepper";
import { useAuthGate } from "./useAuthGate";

interface CartUIValue {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const CartUIContext = createContext<CartUIValue | null>(null);

const CURRENT_YEAR = new Date().getFullYear();

export function useCartUI() {
  const context = useContext(CartUIContext);
  if (!context) throw new Error("useCartUI harus dipakai di dalam SiteLayout.");
  return context;
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className={`logo ${light ? "logo-light" : ""}`}>
      <span className="logo-mark" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span className="logo-type">
        Kedai Ummi<i>.</i>
      </span>
    </span>
  );
}

function SiteHeader() {
  const { currentUser, cartCount, data } = useStore();
  const { setOpen } = useCartUI();
  const requireAuth = useAuthGate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  const links = [
    { to: "/menu", label: "Menu" },
    { to: "/#cerita", label: "Cerita" },
    { to: "/orders", label: "Pesanan" },
  ];

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="header-logo" aria-label="Kedai Ummi — beranda">
          <Logo />
        </Link>

        <nav className="header-nav" aria-label="Navigasi utama">
          {links.map((link) =>
            link.to.startsWith("/#") ? (
              <a key={link.to} href={link.to} className="nav-link">
                {link.label}
              </a>
            ) : (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  isActive ? "nav-link active" : "nav-link"
                }
              >
                {link.label}
              </NavLink>
            ),
          )}
          {currentUser?.role === "admin" && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                isActive ? "nav-link active" : "nav-link"
              }
            >
              Admin
            </NavLink>
          )}
        </nav>

        <div className="header-actions">
          <span className={`store-dot ${data.settings.isOpen ? "open" : ""}`}>
            <i />
            {data.settings.isOpen ? "Buka" : "Tutup"}
          </span>

          <Link
            to={currentUser ? "/profile" : "/login"}
            className="account-btn"
            aria-label={currentUser ? "Profil saya" : "Masuk"}
          >
            {currentUser ? (
              <span className="avatar avatar-small">
                {initialsOf(currentUser.name)}
              </span>
            ) : (
              <>
                <UserRound size={18} strokeWidth={1.7} />
                <span className="account-text">Masuk</span>
              </>
            )}
          </Link>

          <button
            type="button"
            className="icon-btn cart-btn"
            onClick={() => {
              if (requireAuth("Masuk untuk membuka keranjang.")) {
                setOpen(true);
              }
            }}
            aria-label={`Keranjang, ${cartCount} item`}
          >
            <ShoppingBag size={19} strokeWidth={1.7} />
            {currentUser && cartCount > 0 && (
              <span className="cart-count">{cartCount}</span>
            )}
          </button>

          <button
            type="button"
            className="icon-btn mobile-toggle"
            onClick={() => setMobileOpen((value) => !value)}
            aria-label="Buka menu navigasi"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} /> : <MenuIcon size={20} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="mobile-nav"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="container mobile-nav-inner">
              {links.map((link) =>
                link.to.startsWith("/#") ? (
                  <a key={link.to} href={link.to} className="mobile-link">
                    {link.label}
                    <ArrowUpRight size={16} />
                  </a>
                ) : (
                  <Link key={link.to} to={link.to} className="mobile-link">
                    {link.label}
                    <ArrowUpRight size={16} />
                  </Link>
                ),
              )}
              {currentUser?.role === "admin" && (
                <Link to="/admin" className="mobile-link">
                  Dashboard Admin
                  <ArrowUpRight size={16} />
                </Link>
              )}
              <Link
                to={currentUser ? "/profile" : "/login"}
                className="mobile-link"
              >
                {currentUser ? "Profil Saya" : "Masuk"}
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function CartDrawer() {
  const { open, setOpen } = useCartUI();
  const { data, cartCount, updateQty, removeLine } = useStore();
  const subtotal = cartSubtotal(data.cart);

  useEffect(() => {
    document.body.classList.toggle("no-scroll", open);
    return () => document.body.classList.remove("no-scroll");
  }, [open]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            type="button"
            className="drawer-overlay"
            aria-label="Tutup keranjang"
            onClick={() => setOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          />
          <motion.aside
            className="cart-drawer"
            aria-label="Keranjang"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
          >
            <div className="drawer-head">
              <div>
                <span className="eyebrow">Keranjang</span>
                <h2>
                  {cartCount > 0
                    ? `${cartCount} item dipilih`
                    : "Belum ada item"}
                </h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setOpen(false)}
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            {data.cart.length === 0 ? (
              <div className="drawer-empty">
                <span className="empty-icon">
                  <ShoppingBag size={26} strokeWidth={1.4} />
                </span>
                <p>Keranjang masih tenang. Pilih sesuatu yang hangat.</p>
                <Link
                  to="/menu"
                  className="btn btn-dark btn-sm"
                  onClick={() => setOpen(false)}
                >
                  Jelajahi menu
                  <ArrowRight size={15} />
                </Link>
              </div>
            ) : (
              <>
                <div className="drawer-items">
                  {data.cart.map((line) => (
                    <div className="cart-line" key={line.id}>
                      <ProductImage
                        src={line.image}
                        alt={line.name}
                        emoji={line.emoji}
                        className="cart-line-image"
                      />
                      <div className="cart-line-body">
                        <div className="cart-line-top">
                          <div>
                            <strong>{line.name}</strong>
                            <span>
                              {line.variantName ?? "Pilihan kedai"}
                              {line.note ? ` · ${line.note}` : ""}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="remove-btn"
                            onClick={() => removeLine(line.id)}
                            aria-label={`Hapus ${line.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <div className="cart-line-bottom">
                          <QuantityStepper
                            small
                            value={line.qty}
                            onChange={(qty) => updateQty(line.id, qty)}
                          />
                          <span className="cart-line-price">
                            {formatRupiah(line.unitPrice * line.qty)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="drawer-foot">
                  {!data.settings.isOpen && (
                    <p className="drawer-note">
                      Kedai sedang tutup. Pesanan akan diproses saat kedai
                      kembali buka.
                    </p>
                  )}
                  <div className="summary-line">
                    <span>Subtotal</span>
                    <strong>{formatRupiah(subtotal)}</strong>
                  </div>
                  <div className="summary-line muted">
                    <span>Ongkir</span>
                    <span>Dihitung saat checkout</span>
                  </div>
                  <Link
                    to="/checkout"
                    className="btn btn-dark btn-block"
                    onClick={() => setOpen(false)}
                  >
                    Lanjut ke checkout
                    <ArrowRight size={16} />
                  </Link>
                  <button
                    type="button"
                    className="text-btn centered"
                    onClick={() => setOpen(false)}
                  >
                    Lanjut lihat menu
                  </button>
                </div>
              </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function SiteFooter() {
  const { data } = useStore();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <Logo />
            <p>{data.settings.tagline}.</p>
            <span className="footer-hint">
              Dibangun ulang dengan React, TypeScript & Three.js.
            </span>
          </div>
          <div className="footer-cols">
            <div>
              <span className="footer-label">Jelajahi</span>
              <Link to="/menu">Menu lengkap</Link>
              <Link to="/orders">Pesanan saya</Link>
              <Link to="/profile">Profil</Link>
            </div>
            <div>
              <span className="footer-label">Kedai</span>
              <span>{data.settings.address}</span>
              <span>{data.settings.openHours}</span>
              <span>{data.settings.phone}</span>
            </div>
            <div>
              <span className="footer-label">Ikuti</span>
              <a href="https://instagram.com" target="_blank" rel="noreferrer">
                <AtSign size={14} /> Instagram
              </a>
              <a href={`tel:${data.settings.phone.replace(/[^0-9+]/g, "")}`}>
                <Phone size={14} /> Telepon
              </a>
              <a
                href={`https://maps.google.com/?q=${encodeURIComponent(
                  data.settings.address,
                )}`}
                target="_blank"
                rel="noreferrer"
              >
                <MapPin size={14} /> Lokasi
              </a>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {CURRENT_YEAR} Kedai Ummi. Semua hak dilindungi.
          </span>
          <span className="footer-hours">
            <Clock size={13} /> {data.settings.openHours} · Bandung
          </span>
        </div>
      </div>
    </footer>
  );
}

export function SiteLayout() {
  const [open, setOpen] = useState(false);
  const value = useMemo(() => ({ open, setOpen }), [open]);

  return (
    <CartUIContext.Provider value={value}>
      <div className="site">
        <SiteHeader />
        <main>
          <Outlet />
        </main>
        <SiteFooter />
        <CartDrawer />
      </div>
    </CartUIContext.Provider>
  );
}

export function ServiceLabel({
  serviceType,
}: {
  serviceType: keyof typeof serviceMeta;
}) {
  return <span>{serviceMeta[serviceType].label}</span>;
}
