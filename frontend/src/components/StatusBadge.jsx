const LABELS = {
  pending_payment: "Pending payment", paid: "Paid", processing: "Processing", shipped: "Shipped",
  delivered: "Delivered", cancelled: "Cancelled", expired: "Expired",
};
export const statusLabel = (s) => LABELS[s] || s;

export default function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{statusLabel(status)}</span>;
}
