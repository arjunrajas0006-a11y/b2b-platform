# B2B Platform

- `Backend/` Flask API and PostgreSQL. See [Backend/README.md](Backend/README.md) and [Backend/API_ENDPOINTS.md](Backend/API_ENDPOINTS.md).
- `Frontend/` React app with the public site and the customer, supplier and admin portals. See [Frontend/README.md](Frontend/README.md).

## Status

| Module | State |
| --- | --- |
| Registration, email verification, login, password reset | Done |
| Roles and permissions, user management | Done |
| Business profiles, private documents | Done |
| Customer and supplier verification | Done |
| Customer, supplier and admin dashboards | Done |
| Audit log | Done |
| Product catalogue, supplier prices and stock | Done |
| Quote requests (RFQ), quotations, negotiation, purchase orders | Done |
| Shipment tracking, delivery, invoices, recorded payments | Done |
| Notifications and trade figures | Done |
| Online payment provider, partial deliveries, returns, support tickets | Next |
| Finance, tenders, business intelligence | Later, separate scope |

## Deploy on Vercel

Create two Vercel projects from this repository. The database is on Neon and photos are on Cloudinary.

| Project | Root Directory | Environment variables |
| --- | --- | --- |
| Backend | `Backend` | Everything in `Backend/.env.example`, with `APP_ENV=production`, `TRUSTED_PROXIES=1` and `FRONTEND_ORIGIN` set to the frontend address |
| Frontend | `Frontend` | None. The backend address is in `Frontend/.env.production` |

- `Backend/vercel.json` runs the API in Cleveland (`cle1`), next to a Neon database in `us-east-2`. Change it if the database moves.
- Migrations do not run on Vercel. Run `flask --app run db upgrade` locally, with `DATABASE_URL` set to Neon, before you push a change that needs one.
- Redeploy a project after changing its environment variables.
- With `RATELIMIT_STORAGE_URI=memory://` every server instance counts requests separately. Use Redis for strict limits.

## How a trade works

| Step | Who | Where |
| --- | --- | --- |
| 1. Get the business verified | Customer and supplier, then admin | Dashboard, Verifications |
| 2. List products with price and stock | Supplier | Products & stock |
| 3. Request a quote | Customer | Quote requests. It reaches every supplier who lists the product. If there is none, staff invite one |
| 4. Send a quotation | Supplier | Enquiries |
| 5. Compare, negotiate, accept | Customer | Quote requests. Accepting creates the purchase order |
| 6. Confirm, prepare, dispatch, track, invoice | Supplier | Orders |
| 7. Confirm delivery, report the payment | Customer | Orders |
| 8. Check the payment against the bank | Admin | Payments. The order then closes |

Customers can prepare draft requests, and suppliers can list products, before step 1 is finished. They are sent or shown once the business is approved. Open requests also reach suppliers who are verified or list the product later.

Enquiries and orders are not typed in by hand: an enquiry is a customer's request, and an order is an accepted quotation.

## Decisions

| Question | Decision |
| --- | --- |
| One React app or several? | One, with a portal per role |
| Backend style | One Flask application with a folder per area |
| Several businesses per account? | Yes, through `business_members` |
| Finance and tenders in the first release? | No |
| Who manages supplier prices and stock? | The supplier |
| Payments | Recorded and confirmed by an admin first, online provider later |
| Several warehouses and delivery locations? | Delivery address per request. One stock location per listing for now |
| When is stock reduced? | When the supplier confirms the order. Cancelling returns it |
| When does an order close? | When it is delivered, invoiced and fully paid |
