import { useEffect } from "react";
import {
  BrowserRouter,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { StoreProvider } from "./data/store";
import { ToastProvider } from "./components/Toast";
import { SiteLayout } from "./components/Layout";
import { HomePage } from "./pages/HomePage";
import { MenuPage } from "./pages/MenuPage";
import { ProductPage } from "./pages/ProductPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { OrdersPage } from "./pages/OrdersPage";
import { OrderDetailPage } from "./pages/OrderDetailPage";
import { ProfilePage } from "./pages/ProfilePage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { AdminLayout } from "./pages/admin/AdminLayout";
import { AdminDashboardPage } from "./pages/admin/DashboardPage";
import { AdminOrdersPage } from "./pages/admin/AdminOrdersPage";
import { AdminProductsPage } from "./pages/admin/AdminProductsPage";
import { AdminSettingsPage } from "./pages/admin/AdminSettingsPage";

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const timer = window.setTimeout(() => {
        document
          .querySelector(hash)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname, hash]);

  useEffect(() => {
    const titles: Record<string, string> = {
      "/": "Kedai Ummi — Rasa rumahan, disajikan sederhana",
      "/menu": "Menu — Kedai Ummi",
      "/checkout": "Checkout — Kedai Ummi",
      "/orders": "Pesanan Saya — Kedai Ummi",
      "/profile": "Profil — Kedai Ummi",
      "/login": "Masuk — Kedai Ummi",
      "/register": "Daftar — Kedai Ummi",
      "/admin": "Dashboard Admin — Kedai Ummi",
      "/admin/orders": "Pesanan Admin — Kedai Ummi",
      "/admin/products": "Produk Admin — Kedai Ummi",
      "/admin/settings": "Pengaturan Admin — Kedai Ummi",
    };
    document.title =
      titles[pathname] ??
      (pathname.startsWith("/menu/")
        ? "Detail Menu — Kedai Ummi"
        : "Kedai Ummi");
  }, [pathname]);

  return null;
}

function NotFoundPage() {
  return (
    <div className="container not-found">
      <span className="eyebrow">404</span>
      <h1>
        Halaman ini tidak ada di <em>menu.</em>
      </h1>
      <p className="muted">
        Mungkin tautannya sudah berubah. Kembali ke beranda untuk melanjutkan.
      </p>
      <a href="/" className="btn btn-dark">
        Kembali ke beranda
      </a>
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <BrowserRouter>
          <ScrollManager />
          <Routes>
            <Route element={<SiteLayout />}>
              <Route index element={<HomePage />} />
              <Route path="menu" element={<MenuPage />} />
              <Route path="menu/:id" element={<ProductPage />} />
              <Route path="checkout" element={<CheckoutPage />} />
              <Route path="orders" element={<OrdersPage />} />
              <Route path="orders/:id" element={<OrderDetailPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboardPage />} />
              <Route path="orders" element={<AdminOrdersPage />} />
              <Route path="products" element={<AdminProductsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </StoreProvider>
  );
}
