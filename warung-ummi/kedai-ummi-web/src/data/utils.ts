import type {
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ServiceType,
} from "./types";

export const formatRupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(value)
    .replace("Rp", "Rp");

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export const formatDateLong = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

export const formatDateTime = (iso: string) =>
  `${formatDate(iso)} · ${formatTime(iso)}`;

export const timeAgo = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return formatDate(iso);
};

export const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

export const statusMeta: Record<
  OrderStatus,
  { label: string; hint: string; tone: "neutral" | "warm" | "info" | "success" | "danger" }
> = {
  pending: {
    label: "Menunggu Konfirmasi",
    hint: "Pesanan menunggu konfirmasi admin kedai.",
    tone: "warm",
  },
  confirmed: {
    label: "Dikonfirmasi",
    hint: "Pesanan diterima dan segera disiapkan.",
    tone: "info",
  },
  preparing: {
    label: "Sedang Diproses",
    hint: "Pesanan sedang disiapkan oleh kedai.",
    tone: "info",
  },
  ready: {
    label: "Siap Diambil",
    hint: "Pesanan sudah siap. Silakan ambil di kedai.",
    tone: "success",
  },
  delivering: {
    label: "Sedang Diantar",
    hint: "Pesanan sedang diantar oleh kurir.",
    tone: "info",
  },
  completed: {
    label: "Selesai",
    hint: "Pesanan telah selesai. Terima kasih!",
    tone: "success",
  },
  rejected: {
    label: "Ditolak",
    hint: "Pesanan ditolak oleh kedai.",
    tone: "danger",
  },
  cancelled: {
    label: "Dibatalkan",
    hint: "Pesanan dibatalkan.",
    tone: "neutral",
  },
};

export const serviceMeta: Record<
  ServiceType,
  { label: string; description: string }
> = {
  dineIn: { label: "Dine-In", description: "Makan di tempat" },
  takeaway: { label: "Takeaway", description: "Ambil di kedai" },
  delivery: { label: "Delivery", description: "Diantar kurir" },
};

export const paymentMethodMeta: Record<
  PaymentMethod,
  { label: string; description: string }
> = {
  cash: { label: "Tunai", description: "Bayar langsung di kedai" },
  transfer: { label: "Transfer Bank", description: "Transfer ke rekening kedai" },
  qris: { label: "QRIS", description: "Scan QRIS resmi kedai" },
};

export const paymentStatusMeta: Record<
  PaymentStatus,
  { label: string; tone: "neutral" | "warm" | "info" | "success" | "danger" }
> = {
  unpaid: { label: "Belum Dibayar", tone: "neutral" },
  waiting: { label: "Menunggu Verifikasi", tone: "warm" },
  paid: { label: "Lunas", tone: "success" },
  rejected: { label: "Pembayaran Ditolak", tone: "danger" },
};

export const isFinishedStatus = (status: OrderStatus) =>
  status === "completed" || status === "rejected" || status === "cancelled";

export const progressSteps = (order: Order): OrderStatus[] => {
  const base: OrderStatus[] = ["pending", "confirmed", "preparing"];
  if (order.serviceType === "delivery") {
    base.push("delivering", "completed");
  } else {
    base.push("ready", "completed");
  }
  return base;
};

export const buildOrderCode = (date: Date, counter: number) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `KU-${year}${month}${day}-${`${counter}`.padStart(4, "0")}`;
};

export const cartSubtotal = (items: { unitPrice: number; qty: number }[]) =>
  items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);

export const cn = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(" ");
