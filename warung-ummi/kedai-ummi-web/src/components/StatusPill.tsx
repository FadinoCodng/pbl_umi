import type { OrderStatus, PaymentStatus } from "../data/types";
import { paymentStatusMeta, statusMeta } from "../data/utils";

export function OrderStatusPill({ status }: { status: OrderStatus }) {
  const meta = statusMeta[status];
  return (
    <span className={`pill pill-${meta.tone}`}>
      <i />
      {meta.label}
    </span>
  );
}

export function PaymentPill({ status }: { status: PaymentStatus }) {
  const meta = paymentStatusMeta[status];
  return (
    <span className={`pill pill-${meta.tone}`}>
      <i />
      {meta.label}
    </span>
  );
}
