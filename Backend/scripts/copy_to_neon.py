"""Copy this project's data from DATABASE_URL to the empty database in NEON_DATABASE_URL.

Run from the Backend folder: python -m scripts.copy_to_neon
The source is only read. Everything is copied in one transaction, so a failure leaves no partial data.
"""
from flask_migrate import upgrade
from sqlalchemy import create_engine, func, insert, select, text
from sqlalchemy.engine import make_url

from app import create_app
from app.config import Config, database_url
from app.extensions import db


def main():
    target_url = database_url("NEON_DATABASE_URL")
    if not target_url:
        raise SystemExit("Add NEON_DATABASE_URL to Backend/.env first")
    if _place(target_url) == _place(Config.SQLALCHEMY_DATABASE_URI):
        raise SystemExit("NEON_DATABASE_URL and DATABASE_URL are the same database")

    class Target(Config):
        SQLALCHEMY_DATABASE_URI = target_url

    options = Config.SQLALCHEMY_ENGINE_OPTIONS
    source = create_engine(Config.SQLALCHEMY_DATABASE_URI, **options).execution_options(
        isolation_level="REPEATABLE READ"  # one consistent picture, even while the backend is running
    )
    with create_app(Target).app_context(), source.connect() as old:
        print(f"Creating tables in {db.engine.url.host} ...")
        upgrade()
        version = text("SELECT version_num FROM alembic_version")
        with db.engine.begin() as new:
            if old.scalar(version) != new.scalar(version):
                raise SystemExit("The local database is not up to date. Run: flask --app run db upgrade")
            tables = db.metadata.sorted_tables
            if used := [t.name for t in tables if new.scalar(select(func.count()).select_from(t))]:
                raise SystemExit(f"Nothing was copied: the target already has data in {', '.join(used)}")
            for table in tables:
                rows = [dict(row) for row in old.execute(select(table)).mappings()]
                if rows:
                    new.execute(insert(table), rows)
                if "id" in table.c:  # the next new row must get a free id
                    new.execute(text(
                        f"SELECT setval(pg_get_serial_sequence('{table.name}', 'id'), "
                        f"(SELECT coalesce(max(id), 0) + 1 FROM {table.name}), false)"
                    ))
                if new.scalar(select(func.count()).select_from(table)) != len(rows):
                    raise RuntimeError(f"{table.name} was not copied completely")
                print(f"  {table.name}: {len(rows)}")
    print("Done. Now set DATABASE_URL to the Neon address in Backend/.env and restart the backend.")


def _place(url):
    url = make_url(url)
    return url.host, url.port or 5432, url.database


if __name__ == "__main__":
    main()
