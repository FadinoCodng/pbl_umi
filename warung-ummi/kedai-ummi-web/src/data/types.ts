export type Role = "customer" | "admin";

export type ServiceType = "dineIn" | "takeaway" | "delivery";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "ready"
  | "delivering"
  | "completed"
  | "rejected"
  | "cancelled";

export type PaymentMethod = "cash" | "transfer" | "qris";

export type PaymentStatus = "unpaid" | "waiting" | "paid" | "rejected";

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  role: Role;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  emoji: string;
  sortOrder: number;
  active: boolean;
}

export interface ProductVariant {
  id: string;
  name: string;
  priceDelta: number;
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  image: string;
  emoji: string;
  available: boolean;
  variants: ProductVariant[];
  sortOrder: number;
}

export interface CartLine {
  id: string;
  productId: string;
  name: string;
  image: string;
  emoji: string;
  variantId?: string;
  variantName?: string;
  unitPrice: number;
  qty: number;
  note: string;
}

export interface Zone {
  id: string;
  name: string;
  fee: number;
  active: boolean;
}

export interface Courier {
  id: string;
  name: string;
  phone: string;
  available: boolean;
}

export interface TableSpot {
  id: string;
  code: string;
  label: string;
  active: boolean;
}

export interface OrderItem {
  productId: string;
  name: string;
  image: string;
  emoji: string;
  variantName?: string;
  unitPrice: number;
  qty: number;
  note?: string;
}

export interface TimelineEntry {
  status: OrderStatus;
  at: string;
}

export interface Order {
  id: string;
  code: string;
  userId?: string;
  customerName: string;
  phone: string;
  serviceType: ServiceType;
  tableCode?: string;
  address?: string;
  zoneName?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  note?: string;
  createdAt: string;
  timeline: TimelineEntry[];
}

export interface StoreSettings {
  name: string;
  tagline: string;
  description: string;
  address: string;
  phone: string;
  isOpen: boolean;
  openHours: string;
  bankName: string;
  bankNumber: string;
  bankHolder: string;
  qrisNote: string;
}

export interface StoreData {
  version: number;
  users: User[];
  categories: Category[];
  products: Product[];
  zones: Zone[];
  couriers: Courier[];
  tables: TableSpot[];
  settings: StoreSettings;
  orders: Order[];
  cart: CartLine[];
  sessionUserId: string | null;
  orderCounter: number;
}

export interface CheckoutInput {
  customerName: string;
  phone: string;
  serviceType: ServiceType;
  tableCode?: string;
  address?: string;
  zoneId?: string;
  paymentMethod: PaymentMethod;
  note?: string;
}
