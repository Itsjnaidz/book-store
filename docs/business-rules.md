# Business Rules

## Feature 1: Course Reading Lists

| ID | Rule | Enforced by | Error when violated |
|----|------|-------------|---------------------|
| CL-1 | One list per course code and term | POST /course-lists, PATCH /course-lists/:id | 409 COURSE_LIST_EXISTS |
| CL-2 | A book appears at most once in a list, and must exist | POST, PATCH | 422 DUPLICATE_BOOK, 422 BOOK_NOT_FOUND |
| CL-3 | A list is published only with at least one required book and all books active | POST /course-lists/:id/publish | 409 COURSE_LIST_NOT_PUBLISHABLE |
| CL-4 | A published list keeps obeying CL-3 when edited | PATCH /course-lists/:id | 409 COURSE_LIST_NOT_PUBLISHABLE |
| CL-5 | Drafts are invisible to customers | GET /course-lists/:idOrCode | 404 COURSE_LIST_NOT_FOUND |
| CL-6 | Prices, stock, and availability come from live book records, never from the client | GET /course-lists/:idOrCode | n/a |
| CL-7 | Add-to-cart adds one copy of each in-stock book, never duplicates a cart line, and reports what was skipped | POST /course-lists/:id/add-to-cart | skipped reasons: out_of_stock, unavailable, already_in_cart |
| CL-8 | A book that is in a course list cannot be deleted | DELETE /products/:id | 409 BOOK_IN_COURSE_LIST |

Without these rules a student could be shown a list that contains books the store no longer sells, pay different prices than shown, or end up with duplicate cart lines.



## Feature 2: Pre-Orders

| ID | Rule | Enforced by | Error when violated |
|----|------|-------------|---------------------|
| PO-1 | A pre-order book must have a release date in the future | POST /products, PATCH /products/:id | 422 PREORDER_DATE_REQUIRED, 422 PREORDER_DATE_IN_PAST |
| PO-2 | A book is a pre-order only until its release date, then it is sold normally | Computed from releaseDate on every checkout | n/a |
| PO-3 | Pre-order stock is a limited allocation, and the last copy cannot be sold twice | POST /orders | 409 INSUFFICIENT_STOCK |
| PO-4 | A customer can pre-order at most 2 copies of one title (cancelled and expired orders do not count) | POST /orders | 409 PREORDER_LIMIT_REACHED |
| PO-5 | A paid order with a pre-order book cannot be processed or shipped before the release date | PATCH /orders/:id/status | 409 PREORDER_NOT_RELEASED |


| PO-6 | The public list shows only active books whose release date is still in the future | GET /products/preorders | n/a |
| PO-7 | Only admins can see the pre-order report (units, orders, revenue, copies left) | GET /products/admin/preorders | 401 no token, 403 customer |