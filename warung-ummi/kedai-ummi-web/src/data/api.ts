import type {
  CartLine,
  Category,
  CheckoutInput,
  Courier,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ServiceType,
  StoreSettings,
  TableSpot,
  User,
  Zone,
} from "./types";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

export const TOKEN_KEY = "kedai-ummi-web-token";
export const USER_KEY = "kedai-ummi-web-user";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_KEY);
  }
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: User | null) {
  if (typeof window === "undefined") return;
  if (user) {
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    window.localStorage.removeItem(USER_KEY);
  }
}

export function normalizeWebImage(image?: string): string {
  if (!image) return "";
  if (image.startsWith("assets/images/products/")) {
    return `/products/${image.slice("assets/images/products/".length)}`;
  }
  if (image.startsWith("/uploads/") && BASE_URL) {
    return `${BASE_URL}${image}`;
  }
  return image;
}

export function toWebOrderStatus(apiStatus: string): OrderStatus {
  switch (apiStatus) {
    case "pendingConfirmation":
      return "pending";
    case "readyForPickup":
      return "ready";
    case "outForDelivery":
      return "delivering";
    case "confirmed":
    case "preparing":
    case "completed":
    case "rejected":
    case "cancelled":
      return apiStatus;
    default:
      return "pending";
  }
}

export function toApiOrderStatus(
  status: OrderStatus,
  serviceType: ServiceType,
): string {
  switch (status) {
    case "pending":
      return "pendingConfirmation";
    case "ready":
      return "readyForPickup";
    case "delivering":
      return serviceType === "delivery" ? "outForDelivery" : "readyForPickup";
    default:
      return status;
  }
}

export function toWebPaymentStatus(apiStatus: string): PaymentStatus {
  switch (apiStatus) {
    case "pending":
    case "waitingVerification":
      return "waiting";
    case "unpaid":
    case "paid":
    case "rejected":
      return apiStatus;
    default:
      return "waiting";
  }
}

interface ApiUserDto {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "customer" | "admin";
  createdAt: string;
}

interface ApiOrderDto {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  serviceType: ServiceType;
  tableCode?: string | null;
  addressText?: string | null;
  zoneName?: string | null;
  items: Array<{
    productId: string;
    name: string;
    image: string;
    emoji: string;
    variantName?: string | null;
    unitPrice: number;
    qty: number;
    note?: string;
  }>;
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: string;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  note?: string;
  createdAt: string;
  timeline: Array<{ status: string; at: string }>;
}

function mapUser(dto: ApiUserDto): User {
  return {
    id: dto.id,
    name: dto.name,
    email: dto.email,
    phone: dto.phone ?? "",
    password: "",
    role: dto.role,
    createdAt: dto.createdAt,
  };
}

function mapProduct(dto: Product): Product {
  return {
    ...dto,
    image: normalizeWebImage(dto.image),
  };
}

function mapOrder(dto: ApiOrderDto): Order {
  return {
    id: dto.id,
    code: dto.orderNumber,
    userId: dto.userId,
    customerName: dto.customerName,
    phone: dto.customerPhone ?? "",
    serviceType: dto.serviceType,
    tableCode: dto.tableCode ?? undefined,
    address: dto.addressText ?? undefined,
    zoneName: dto.zoneName ?? undefined,
    items: (dto.items ?? []).map((item) => ({
      productId: item.productId,
      name: item.name,
      image: normalizeWebImage(item.image),
      emoji: item.emoji || "🍽️",
      variantName: item.variantName ?? undefined,
      unitPrice: item.unitPrice,
      qty: item.qty,
      note: item.note || undefined,
    })),
    subtotal: dto.subtotal,
    deliveryFee: dto.deliveryFee,
    total: dto.total,
    paymentMethod: dto.paymentMethod,
    paymentStatus: toWebPaymentStatus(dto.paymentStatus),
    status: toWebOrderStatus(dto.status),
    note: dto.note || undefined,
    createdAt: dto.createdAt,
    timeline: (dto.timeline ?? []).map((entry) => ({
      status: toWebOrderStatus(entry.status),
      at: entry.at,
    })),
  };
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  if (res.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : `Permintaan gagal (${res.status}).`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}

export const webApi = {
  async login(identifier: string, password: string) {
    const res = await request<{ token: string; user: ApiUserDto }>(
      "/api/auth/login",
      {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      },
    );
    return { token: res.token, user: mapUser(res.user) };
  },

  async register(input: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) {
    const res = await request<{ token: string; user: ApiUserDto }>(
      "/api/auth/register",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
    return { token: res.token, user: mapUser(res.user) };
  },

  async fetchMe() {
    const dto = await request<ApiUserDto>("/api/auth/me");
    return mapUser(dto);
  },

  async updateProfile(patch: { name?: string; phone?: string }) {
    const dto = await request<ApiUserDto>("/api/auth/me", {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    return mapUser(dto);
  },

  async fetchPublicCatalog() {
    const [categories, products, tables, settings, zones, couriers] =
      await Promise.all([
        request<Category[]>("/api/categories"),
        request<Product[]>("/api/products"),
        request<TableSpot[]>("/api/tables"),
        request<StoreSettings>("/api/settings"),
        request<Zone[]>("/api/zones"),
        request<Courier[]>("/api/couriers"),
      ]);
    return {
      categories,
      products: products.map(mapProduct),
      tables,
      settings,
      zones,
      couriers,
    };
  },

  async updateProductAvailability(productId: string, available: boolean) {
    const dto = await request<Product>(`/api/products/${productId}`, {
      method: "PATCH",
      body: JSON.stringify({ available }),
    });
    return mapProduct(dto);
  },

  async updateSettings(patch: Partial<StoreSettings>) {
    return request<StoreSettings>("/api/settings", {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  },

  async fetchOrders() {
    const list = await request<ApiOrderDto[]>("/api/orders");
    return list.map(mapOrder);
  },

  async createOrder(input: CheckoutInput, cart: CartLine[]) {
    const dto = await request<ApiOrderDto>("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        customerName: input.customerName,
        customerPhone: input.phone,
        serviceType: input.serviceType,
        tableCode: input.tableCode,
        addressText: input.address,
        zoneId: input.zoneId,
        paymentMethod: input.paymentMethod,
        note: input.note ?? "",
        items: cart.map((line) => ({
          productId: line.productId,
          name: line.name,
          image: line.image,
          emoji: line.emoji,
          variantName: line.variantName,
          unitPrice: line.unitPrice,
          qty: line.qty,
          note: line.note,
        })),
      }),
    });
    return mapOrder(dto);
  },

  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    serviceType: ServiceType,
    isAdmin: boolean,
  ) {
    if (!isAdmin && status === "cancelled") {
      const dto = await request<ApiOrderDto>(`/api/orders/${orderId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ note: "Dibatalkan oleh pelanggan." }),
      });
      return mapOrder(dto);
    }
    const dto = await request<ApiOrderDto>(`/api/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({
        status: toApiOrderStatus(status, serviceType),
      }),
    });
    return mapOrder(dto);
  },

  async updatePaymentStatus(orderId: string, status: PaymentStatus) {
    const dto = await request<ApiOrderDto>(`/api/orders/${orderId}/payment`, {
      method: "PATCH",
      body: JSON.stringify({ paymentStatus: status }),
    });
    return mapOrder(dto);
  },
};
