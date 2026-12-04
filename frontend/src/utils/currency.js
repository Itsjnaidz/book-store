// All money from the API is in centavos (integers). Display only: never used for final totals.
const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
export const formatMoney = (centavos) => peso.format((Number(centavos) || 0) / 100);

export const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" }) : "";
export const formatDateTime = (d) =>
  d ? new Date(d).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" }) : "";
export const idOf = (x) => (x ? x.id || x._id : undefined);
