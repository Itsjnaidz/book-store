// Maps backend error codes to friendly text. Falls back to the server message.
const MESSAGES = {
  NETWORK_ERROR: "Can't reach the server. Check your internet connection.",
  AI_UNAVAILABLE: "The AI assistant is unavailable right now. Try the regular search instead.",
  INSUFFICIENT_STOCK: "Not enough copies in stock.",
  COUPON_EXPIRED: "That coupon has expired.",
  COUPON_NOT_FOUND: "That coupon code doesn't exist.",
  COUPON_INACTIVE: "That coupon is not active.",
  COUPON_EXHAUSTED: "That coupon has reached its usage limit.",
  COUPON_MIN_SPEND: "Your cart doesn't reach the minimum spend for this coupon.",
  COUPON_LIMIT_REACHED: "You already used this coupon.",
  ORDER_NOT_CANCELLABLE: "This order can no longer be cancelled.",
  ORDER_ALREADY_PAID: "This order is already paid.",
  PAYMENT_UNDER_REVIEW: "Your payment is under review. Please contact the store.",
  PREORDER_LIMIT_REACHED: "You reached the pre-order limit for this book.",
  RATE_LIMITED: "Too many requests. Please wait a moment.",
  // admin catalog rules (409 = the record is still referenced elsewhere)
  BOOK_IN_ORDER: "This book appears in customer orders, so it can't be deleted. Deactivate it instead.",
  BOOK_IN_COURSE_LIST: "This book is part of a course reading list. Remove it from the list first, or deactivate it instead.",
  CATEGORY_IN_USE: "This category still has books. Move or delete those books first.",
  COUPON_IN_USE: "This coupon was used in orders, so it can't be deleted. Deactivate it instead.",
  DUPLICATE: "A record with that value already exists.",
  PREORDER_DATE_REQUIRED: "A pre-order book needs a release date.",
  PREORDER_DATE_IN_PAST: "The release date of a pre-order must be in the future.",
  PREORDER_NOT_RELEASED: "This order has a pre-order book that has not been released yet.",
};

// True when the error is one of the given backend codes (used to offer "Deactivate instead").
export const hasCode = (err, ...codes) => Boolean(err && codes.includes(err.code));

export function friendlyMessage(err) {
  if (!err) return "Something went wrong.";
  if (err.status === 429) return MESSAGES.RATE_LIMITED;
  if (err.status === 403 && !err.code) return "You don't have permission to do that.";
  return MESSAGES[err.code] || err.message || "Something went wrong.";
}

// Turn backend VALIDATION_ERROR details [{field,message}] into { field: message }
export function fieldErrors(err) {
  const out = {};
  if (err && Array.isArray(err.details)) {
    for (const d of err.details) {
      if (d && d.field) out[d.field.split(".").pop()] = d.message;
    }
  }
  return out;
}
