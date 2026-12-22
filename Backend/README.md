# Backend

Flask, SQLAlchemy, PostgreSQL. Needs Python 3.12 or newer. Run all commands in this folder.

## First-time setup (Windows PowerShell)

1. Create the database (asks for your PostgreSQL password):
   `createdb -U postgres b2b_platform`
2. Install packages:
   `py -3.12 -m venv .venv` then `.venv\Scripts\python -m pip install -r requirements.txt`
3. Copy `.env.example` to `.env`. Set `DATABASE_URL`, `SECRET_KEY` and `JWT_SECRET_KEY`.
   Special characters in the database password must be URL-encoded (`@` becomes `%40`).
   For product photos, also set the `CLOUDINARY_` values from the Cloudinary console.
4. Create the tables, roles, products and first super admin:
   ```
   .venv\Scripts\flask --app run db upgrade
   .venv\Scripts\python -m scripts.seed_roles
   .venv\Scripts\python -m scripts.seed_catalogue
   .venv\Scripts\python -m scripts.create_admin you@example.com "Your Name"
   ```

## Use Neon instead of a local database

1. In the Neon console open **Connect**, turn **Connection pooling** off and copy the connection string.
2. Add it to `.env` as `NEON_DATABASE_URL=postgresql://...`. Keep `DATABASE_URL` as it is for now.
3. `.venv\Scripts\python -m scripts.copy_to_neon` creates the tables in Neon and copies all rows. The local data is not changed.
4. In `.env`, set `DATABASE_URL` to the Neon address, remove `NEON_DATABASE_URL`, and restart the backend.

Never point `TEST_DATABASE_URL` at real data.

## Run

`.venv\Scripts\python run.py` starts the API on http://127.0.0.1:5055.

While `MAIL_SERVER` is empty, emails are printed in this terminal. Look there for verification codes.

## Test

Create a separate database once with `createdb -U postgres b2b_platform_test`. **Its data is erased on every run.**

```
$env:TEST_DATABASE_URL = "postgresql+psycopg://postgres:PASSWORD@localhost:5432/b2b_platform_test"
.venv\Scripts\python -m pytest
```

## Structure

| Path | Contents |
| --- | --- |
| `app/__init__.py`, `config.py`, `extensions.py` | Application factory, settings, Flask extensions |
| `app/models/` | Tables. `status.py` records status changes; `business.py`, `rfq.py` and `order.py` hold the allowed ones; `roles.py` the permissions |
| `app/api/v1/<area>/` | Endpoints: `auth`, `user`, `business`, `catalogue`, `trade`, `notifications`, `dashboard`, `manage` |
| `app/utils/` | Responses, permission checks, validation, private uploads, Cloudinary photos, matching requests to suppliers, email, audit, money, notifications |
| `migrations/` | After changing a model: `flask --app run db migrate -m "..."`, read the file, then `db upgrade` |
| `scripts/` | Role and product seeding, first admin |

## Rules to keep

- Protect every endpoint with `permission_required`.
- Load customer and supplier data through their membership (`_get_mine` in `business.py`), never by id alone.
- Change a business status only with `Business.change_status`.
- Call `audit.record` before the commit of every important change.
- Calculate every amount in the backend with `Decimal` (`app/utils/money.py`), never from numbers sent by the browser.
- Change stock only together with a `StockMovement`.
- Raise `RuleError` when a business rule is broken; it rolls back and returns the message.
- Drafts and listings may be prepared before verification (`own_business`). Everything another business can see needs `require_approved`.
- Product and profile photos go to Cloudinary through `app/utils/cloudinary_utils.py`. Private documents never do.
- Private documents are stored in `stored_files`. Never return `storage_key`, and read content only through `uploads.py`.

## Production notes

Run behind Nginx with HTTPS and a WSGI server, not `run.py`. Set `APP_ENV=production`, the mail settings,
`TRUSTED_PROXIES=1`, and `RATELIMIT_STORAGE_URI` to Redis when using more than one worker.
Back up the database. It also holds the private documents.
