import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ApiError,
  getStoredToken,
  getStoredUser,
  setStoredToken,
  setStoredUser,
  webApi,
} from "./api";
import { seedData } from "./seed";
import type {
  CartLine,
  CheckoutInput,
  Order,
  OrderStatus,
  PaymentStatus,
  StoreData,
  StoreSettings,
  User,
} from "./types";
import { cartSubtotal } from "./utils";

const CART_STORAGE_KEY = "kedai-ummi-web-cart-v1";

const newId = (prefix: string) =>
  `${prefix}-${
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  }`;

function loadCart(): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CartLine[]) : [];
  } catch {
    return [];
  }
}

function buildInitialState(): StoreData {
  const cachedUser = getStoredUser();
  const base = structuredClone(seedData);
  return {
    ...base,
    users: cachedUser ? [cachedUser] : [],
    orders: [],
    cart: loadCart(),
    sessionUserId: cachedUser?.id ?? null,
  };
}

interface AuthResult {
  ok: boolean;
  error?: string;
  user?: User;
}

interface StoreContextValue {
  data: StoreData;
  currentUser: User | null;
  cartCount: number;
  cartSubtotalValue: number;
  login: (email: string, password: string) => Promise<AuthResult>;
  logout: () => void;
  register: (input: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<AuthResult>;
  addToCart: (line: Omit<CartLine, "id">) => void;
  updateQty: (lineId: string, qty: number) => void;
  removeLine: (lineId: string) => void;
  clearCart: () => void;
  placeOrder: (input: CheckoutInput) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  setPaymentStatus: (orderId: string, status: PaymentStatus) => void;
  toggleStoreOpen: () => void;
  toggleProductAvailability: (productId: string) => void;
  updateSettings: (patch: Partial<StoreSettings>) => void;
  updateProfile: (patch: { name?: string; phone?: string }) => void;
  resetDemo: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<StoreData>(buildInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(data.cart));
    } catch {
      // Penyimpanan penuh atau mode privat: aplikasi tetap berjalan.
    }
  }, [data.cart]);

  const syncCatalog = useCallback(async () => {
    try {
      const catalog = await webApi.fetchPublicCatalog();
      setData((prev) => ({
        ...prev,
        categories: catalog.categories,
        products: catalog.products,
        tables: catalog.tables,
        settings: catalog.settings,
        zones: catalog.zones,
        couriers: catalog.couriers,
      }));
    } catch {
      // Tetap gunakan data cache/seed bila API belum terjangkau.
    }
  }, []);

  const syncOrders = useCallback(async () => {
    if (!getStoredToken()) return;
    try {
      const orders = await webApi.fetchOrders();
      setData((prev) => ({ ...prev, orders }));
    } catch {
      // Abaikan jika server sementara tidak terjangkau.
    }
  }, []);

  useEffect(() => {
    void syncCatalog();
    const token = getStoredToken();
    if (!token) return;

    void (async () => {
      try {
        const user = await webApi.fetchMe();
        setStoredUser(user);
        const orders = await webApi.fetchOrders();
        setData((prev) => ({
          ...prev,
          users: [user],
          sessionUserId: user.id,
          orders,
        }));
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setStoredToken(null);
          setStoredUser(null);
          setData((prev) => ({
            ...prev,
            users: [],
            sessionUserId: null,
            orders: [],
          }));
        }
      }
    })();
  }, [syncCatalog]);

  const currentUser = useMemo(
    () => data.users.find((user) => user.id === data.sessionUserId) ?? null,
    [data.users, data.sessionUserId],
  );

  const login = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      try {
        const session = await webApi.login(email, password);
        setStoredToken(session.token);
        setStoredUser(session.user);
        const orders = await webApi.fetchOrders().catch(() => []);
        setData((prev) => ({
          ...prev,
          users: [session.user],
          sessionUserId: session.user.id,
          orders,
        }));
        return { ok: true, user: session.user };
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Gagal terhubung ke server. Pastikan backend berjalan.";
        return { ok: false, error: message };
      }
    },
    [],
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setStoredUser(null);
    setData((prev) => ({
      ...prev,
      users: [],
      sessionUserId: null,
      orders: [],
    }));
  }, []);

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      phone: string;
      password: string;
    }): Promise<AuthResult> => {
      try {
        const session = await webApi.register(input);
        setStoredToken(session.token);
        setStoredUser(session.user);
        setData((prev) => ({
          ...prev,
          users: [session.user],
          sessionUserId: session.user.id,
          orders: [],
        }));
        return { ok: true, user: session.user };
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Gagal terhubung ke server. Pastikan backend berjalan.";
        return { ok: false, error: message };
      }
    },
    [],
  );

  const addToCart = useCallback((line: Omit<CartLine, "id">) => {
    setData((prev) => {
      const existing = prev.cart.find(
        (item) =>
          item.productId === line.productId &&
          item.variantId === line.variantId &&
          item.note.trim().toLowerCase() === line.note.trim().toLowerCase(),
      );
      if (existing) {
        return {
          ...prev,
          cart: prev.cart.map((item) =>
            item.id === existing.id
              ? { ...item, qty: item.qty + line.qty }
              : item,
          ),
        };
      }
      return {
        ...prev,
        cart: [...prev.cart, { ...line, id: newId("cart") }],
      };
    });
  }, []);

  const updateQty = useCallback((lineId: string, qty: number) => {
    setData((prev) => ({
      ...prev,
      cart:
        qty <= 0
          ? prev.cart.filter((item) => item.id !== lineId)
          : prev.cart.map((item) =>
              item.id === lineId ? { ...item, qty } : item,
            ),
    }));
  }, []);

  const removeLine = useCallback((lineId: string) => {
    setData((prev) => ({
      ...prev,
      cart: prev.cart.filter((item) => item.id !== lineId),
    }));
  }, []);

  const clearCart = useCallback(() => {
    setData((prev) => ({ ...prev, cart: [] }));
  }, []);

  const placeOrder = useCallback(
    async (input: CheckoutInput): Promise<Order> => {
      const created = await webApi.createOrder(input, data.cart);
      setData((prev) => ({
        ...prev,
        orders: [created, ...prev.orders],
        cart: [],
        orderCounter: prev.orderCounter + 1,
      }));
      return created;
    },
    [data.cart],
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      const target = data.orders.find((o) => o.id === orderId);
      if (!target) return;

      setData((prev) => ({
        ...prev,
        orders: prev.orders.map((order) => {
          if (order.id !== orderId) return order;
          const alreadyThere = order.timeline.some(
            (entry) => entry.status === status,
          );
          return {
            ...order,
            status,
            paymentStatus:
              status === "completed" && order.paymentMethod === "cash"
                ? "paid"
                : order.paymentStatus,
            timeline: alreadyThere
              ? order.timeline
              : [
                  ...order.timeline,
                  { status, at: new Date().toISOString() },
                ],
          };
        }),
      }));

      void webApi
        .updateOrderStatus(
          orderId,
          status,
          target.serviceType,
          currentUser?.role === "admin",
        )
        .then((updated) => {
          setData((prev) => ({
            ...prev,
            orders: prev.orders.map((o) => (o.id === orderId ? updated : o)),
          }));
        })
        .catch(() => syncOrders());
    },
    [currentUser?.role, data.orders, syncOrders],
  );

  const setPaymentStatus = useCallback(
    (orderId: string, status: PaymentStatus) => {
      setData((prev) => ({
        ...prev,
        orders: prev.orders.map((order) =>
          order.id === orderId ? { ...order, paymentStatus: status } : order,
        ),
      }));

      void webApi
        .updatePaymentStatus(orderId, status)
        .then((updated) => {
          setData((prev) => ({
            ...prev,
            orders: prev.orders.map((o) => (o.id === orderId ? updated : o)),
          }));
        })
        .catch(() => syncOrders());
    },
    [syncOrders],
  );

  const toggleStoreOpen = useCallback(() => {
    const nextOpen = !data.settings.isOpen;
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, isOpen: nextOpen },
    }));
    void webApi
      .updateSettings({ isOpen: nextOpen })
      .then((saved) => setData((prev) => ({ ...prev, settings: saved })))
      .catch(() => syncCatalog());
  }, [data.settings.isOpen, syncCatalog]);

  const toggleProductAvailability = useCallback(
    (productId: string) => {
      const target = data.products.find((p) => p.id === productId);
      if (!target) return;
      const nextAvailable = !target.available;

      setData((prev) => ({
        ...prev,
        products: prev.products.map((product) =>
          product.id === productId
            ? { ...product, available: nextAvailable }
            : product,
        ),
      }));

      void webApi
        .updateProductAvailability(productId, nextAvailable)
        .then((updated) => {
          setData((prev) => ({
            ...prev,
            products: prev.products.map((p) =>
              p.id === productId ? updated : p,
            ),
          }));
        })
        .catch(() => syncCatalog());
    },
    [data.products, syncCatalog],
  );

  const updateSettings = useCallback(
    (patch: Partial<StoreSettings>) => {
      setData((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      void webApi
        .updateSettings(patch)
        .then((saved) => setData((prev) => ({ ...prev, settings: saved })))
        .catch(() => syncCatalog());
    },
    [syncCatalog],
  );

  const updateProfile = useCallback(
    (patch: { name?: string; phone?: string }) => {
      setData((prev) => ({
        ...prev,
        users: prev.users.map((user) =>
          user.id === prev.sessionUserId ? { ...user, ...patch } : user,
        ),
      }));
      void webApi
        .updateProfile(patch)
        .then((updated) => {
          setStoredUser(updated);
          setData((prev) => ({
            ...prev,
            users: [updated],
          }));
        })
        .catch(() => {});
    },
    [],
  );

  const resetDemo = useCallback(() => {
    void syncCatalog();
    void syncOrders();
  }, [syncCatalog, syncOrders]);

  const value = useMemo<StoreContextValue>(
    () => ({
      data,
      currentUser,
      cartCount: data.cart.reduce((sum, line) => sum + line.qty, 0),
      cartSubtotalValue: cartSubtotal(data.cart),
      login,
      logout,
      register,
      addToCart,
      updateQty,
      removeLine,
      clearCart,
      placeOrder,
      updateOrderStatus,
      setPaymentStatus,
      toggleStoreOpen,
      toggleProductAvailability,
      updateSettings,
      updateProfile,
      resetDemo,
    }),
    [
      data,
      currentUser,
      login,
      logout,
      register,
      addToCart,
      updateQty,
      removeLine,
      clearCart,
      placeOrder,
      updateOrderStatus,
      setPaymentStatus,
      toggleStoreOpen,
      toggleProductAvailability,
      updateSettings,
      updateProfile,
      resetDemo,
    ],
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error("useStore harus dipakai di dalam StoreProvider.");
  }
  return context;
}
