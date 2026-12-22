# API endpoints

Base URL: `/api/v1`. Send `Authorization: Bearer <token>`.

Success: `{"success": true, "message": "...", "data": ..., "meta": {...}}` (`meta` on paged lists).
Failure: `{"success": false, "message": "...", "errors": {"field": "..."}, "code": "..."}` (`errors` and `code` when useful).

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/health` | public |
| POST | `/auth/register`, `/auth/verify-email`, `/auth/resend-code`, `/auth/login` | public |
| POST | `/auth/forgot-password`, `/auth/reset-password` | public |
| GET / POST | `/auth/me`, `/auth/logout` | logged in |
| GET, PUT | `/user/profile` | logged in |
| PUT, DELETE | `/user/profile/photo` (multipart: `image`) | logged in |
| POST | `/user/change-password` | logged in |
| GET, POST | `/businesses` | `businesses.own` |
| GET, PUT | `/businesses/<id>` | `businesses.own`, member |
| DELETE | `/businesses/<id>` (drafts without products or requests) | `businesses.own`, member |
| POST | `/businesses/<id>/submit` | `businesses.own`, member |
| POST | `/businesses/<id>/documents` (multipart: `type`, `file`) | `businesses.own`, member |
| GET | `/businesses/<id>/documents/<id>/download` | `businesses.own`, member |
| DELETE | `/businesses/<id>/documents/<id>` | `businesses.own`, member |
| GET | `/dashboard/summary` | `dashboard.view` |
| GET | `/dashboard/customer`, `/dashboard/supplier` | own figures, see `portal.py` |
| GET | `/dashboard/trade` | `trade.view_all` |
| GET | `/notifications` | logged in |
| POST | `/notifications/read` | logged in |
| GET | `/catalogue/products` (`category`, `group`, `search`) | public |
| GET, POST, PUT | `/catalogue/manage/products`, `/catalogue/manage/products/<id>` | `catalogue.manage` |
| GET, POST, PUT | `/listings`, `/listings/<id>` | `trade.sell`, member |
| DELETE | `/catalogue/manage/products/<id>` (only if never used) | `catalogue.manage` |
| PUT, DELETE | `/catalogue/manage/products/<id>/image` (multipart: `image`) | `catalogue.manage` |
| DELETE | `/listings/<id>` (only if not in a quotation) | `trade.sell`, member |
| PUT, DELETE | `/listings/<id>/image` (multipart: `image`) | `trade.sell`, member |
| GET | `/listings/<id>/movements` | `trade.sell`, member |
| GET | `/rfqs` (`status`, `search`, `page`), `/rfqs/<id>` (`business_id` for suppliers) | `trade.buy`, `trade.sell` or `trade.view_all` |
| POST, PUT | `/rfqs`, `/rfqs/<id>` (`submit: true` sends it) | `trade.buy`, member |
| DELETE | `/rfqs/<id>` (drafts) | `trade.buy`, member |
| POST | `/rfqs/<id>/submit`, `/rfqs/<id>/cancel` | `trade.buy`, member |
| GET, POST | `/rfqs/<id>/suppliers`, `/rfqs/<id>/invites` | `trade.manage` |
| PUT | `/rfqs/<id>/quotation` | `trade.sell`, invited |
| POST | `/rfqs/<id>/withdraw`, `/rfqs/<id>/decline` | `trade.sell`, invited |
| POST | `/rfqs/<id>/quotations/<id>/messages` (`body`) | customer or that supplier |
| POST | `/rfqs/<id>/quotations/<id>/accept` (`revision`) | `trade.buy`, member |
| GET | `/orders` (`status`, `search`, `page`), `/orders/<id>` | a party to the order, or `trade.view_all` |
| POST | `/orders/<id>/confirm`, `reject`, `start`, `dispatch`, `track`, `invoice` | the supplier |
| POST | `/orders/<id>/deliver`, `payments` | the customer |
| POST | `/orders/<id>/cancel`, `documents` | see `actions` in the order |
| GET | `/orders/<id>/documents/<id>/download` | as for the order |
| GET | `/payments` (`status`) | `payments.confirm` |
| POST | `/payments/<id>/decision` (`status`, `note`) | `payments.confirm` |
| GET | `/manage/users` (`page`, `per_page`, `search`, `role`) | `users.view` |
| POST, PUT | `/manage/users`, `/manage/users/<id>` | `users.manage` (admins: also `admins.manage`) |
| GET | `/manage/roles` | `users.view` |
| PUT | `/manage/roles/<id>/permissions` | `roles.manage` |
| GET | `/manage/verifications` (`status`, `kind`, `search`, `page`) | `businesses.view_all` |
| GET | `/manage/verifications/<id>`, `.../documents/<id>/download` | `businesses.view_all` |
| POST | `/manage/verifications/<id>/start` | `verifications.review` |
| POST | `/manage/verifications/<id>/decision` (`decision`, `note`) | `verifications.review` |
| GET | `/manage/audit-logs` (`search`, `page`) | `audit.view` |

`decision` is `APPROVED`, `REJECTED` or `NEEDS_INFORMATION`. The last two need a `note`.

`GET /orders/<id>` returns `actions`: the steps this user may take now. The order page builds its buttons from it.

| Record | Status order |
| --- | --- |
| Quote request | `DRAFT`, `OPEN` (no supplier yet), `SENT_TO_SUPPLIERS`, `QUOTATIONS_RECEIVED`, `CLOSED`. Also `EXPIRED`, `CANCELLED` |
| Quotation | `SUBMITTED`, `UNDER_NEGOTIATION`, `ACCEPTED`. Also `REJECTED`, `WITHDRAWN`, `EXPIRED` |
| Order | `SENT`, `SUPPLIER_CONFIRMED`, `IN_FULFILMENT`, `DISPATCHED`, `DELIVERED`, `CLOSED`. Also `CANCELLED` |
| Payment | `PENDING`, `SUCCEEDED` or `FAILED`, `REFUNDED` |
