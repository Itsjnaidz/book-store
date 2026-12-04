# Business Rules

## Feature 1: Course Reading Lists

| ID | Rule | Enforced by | Error when violated |
|---|---|---|---|
| CL-1 | Only one course reading list is allowed for the same course code and term. | `POST /course-lists`, `PATCH /course-lists/:id` | `409 COURSE_LIST_EXISTS` |
| CL-2 | A book can appear only once in a reading list, and every book referenced must exist. | `POST /course-lists`, `PATCH /course-lists/:id` | `422 DUPLICATE_BOOK`, `422 BOOK_NOT_FOUND` |
| CL-3 | A list can be published only if it contains at least one required book and all books in the list are active. | `POST /course-lists/:id/publish` | `409 COURSE_LIST_NOT_PUBLISHABLE` |
| CL-4 | A published list must be unpublished before an admin can edit it. | `PATCH /course-lists/:id` | `409 COURSE_LIST_PUBLISHED` |
| CL-5 | Draft reading lists are not visible to customers. | `GET /course-lists/:idOrCode` | `404 COURSE_LIST_NOT_FOUND` |
| CL-6 | Book prices, stock, and availability are taken from the current book records, not values supplied by the client. | Course reading list view | n/a |
| CL-7 | Adding a reading list to a cart adds one copy of each required book. Recommended books are added only when requested. Existing cart lines are not duplicated, and skipped books are reported. | `POST /course-lists/:id/add-to-cart` | Skipped reasons: `out_of_stock`, `unavailable`, `already_in_cart` |
| CL-8 | A book that belongs to a course reading list cannot be deleted. It must first be removed from the list. | `DELETE /products/:id` | `409 BOOK_IN_COURSE_LIST` |

Without these rules, students could see reading lists containing books the store no longer sells, receive outdated price or availability information, or end up with duplicate cart items.

## Feature 2: Pre-Orders

| ID | Rule | Enforced by | Error when violated |
|---|---|---|---|
| PO-1 | A book marked as a pre-order must have a release date in the future. | `POST /products`, `PATCH /products/:id` | `422 PREORDER_DATE_REQUIRED`, `422 PREORDER_DATE_IN_PAST` |
| PO-2 | A book is treated as a pre-order only while its release date is in the future. After its release date, it can be purchased as a normal book. | Pre-order check during `POST /orders` | n/a |
| PO-3 | Pre-order stock is limited. Stock must be reserved atomically so the same remaining copy cannot be sold twice. | `POST /orders` | `409 INSUFFICIENT_STOCK` |
| PO-4 | A customer can order at most two copies of the same pre-order title. Cancelled and expired orders do not count toward this limit. | `POST /orders` | `409 PREORDER_LIMIT_REACHED` |
| PO-5 | A paid order containing a pre-order book cannot move to processing before the book's release date. Since shipping can only follow processing, it cannot normally be shipped before that date either. | `PATCH /orders/:id/status` and order status transitions | `409 PREORDER_NOT_RELEASED` |
| PO-6 | The public pre-order list shows only active books with release dates still in the future. | `GET /products/preorders` | n/a |
| PO-7 | Only admins can access the pre-order allocation report, which contains units ordered, number of orders, revenue, and remaining copies. | `GET /products/admin/preorders` | `401` when unauthenticated, `403` for a customer |

## Pre-Order Expiration and Stock Reservation

- Stock is reserved when checkout creates an order.
- The default reservation period is 30 minutes.
- The expiry sweep checks expired reservations periodically; its default interval is 60 seconds.
- Before expiring an unpaid order, the system checks the payment gateway in case payment succeeded but the webhook was missed.
- When an unpaid order is expired, its reserved stock is released.
- Coupon usage is also released when the unpaid order is closed.
- Paid orders are not expired by the unpaid-order expiration process.

These rules help prevent overselling, protect customer payments, and ensure that pre-order fulfillment follows the book's release date.