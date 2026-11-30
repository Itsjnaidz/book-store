const TRANSITIONS = {
  pending_payment: ["paid", "cancelled", "expired"],
  paid: ["processing"],
  processing: ["shipped"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  expired: [],
};

const ORDER_STATUSES = Object.keys(TRANSITIONS);

function allowedNext(status) {
  return TRANSITIONS[status] || [];
}

function canTransition(from, to) {
  return allowedNext(from).includes(to);
}

module.exports = { ORDER_STATUSES, allowedNext, canTransition };