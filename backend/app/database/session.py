from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

import ssl

import certifi

from app.core.config import settings

database_url = (settings.database_url or "").strip()

if not database_url:
    raise ValueError("DATABASE_URL is required")

# Allow users to paste common Postgres URLs (including Supabase's) without
# specifying an async driver.
# if database_url.startswith("postgres://"):
# 	database_url = database_url.replace("postgres://", "postgresql://", 1)
# if database_url.startswith("postgresql://"):
# 	database_url = database_url.replace("postgresql://", "postgresql+asyncpg://", 1)
if database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql+asyncpg://", 1)
elif database_url.startswith("postgresql+psycopg2://"):
    # Supabase's "SQLAlchemy" snippet often uses psycopg2 (sync). This project
    # uses SQLAlchemy's async engine with asyncpg.
    database_url = database_url.replace("postgresql+psycopg2://", "postgresql+asyncpg://", 1)
elif database_url.startswith("postgresql+psycopg://"):
    database_url = database_url.replace("postgresql+psycopg://", "postgresql+asyncpg://", 1)
elif database_url.startswith("postgresql://") and not database_url.startswith("postgresql+asyncpg://"):
    database_url = database_url.replace("postgresql://", "postgresql+asyncpg://", 1)

url = make_url(database_url)

# asyncpg doesn't understand libpq-style query params like sslmode=require.
if url.drivername.startswith("postgresql+asyncpg") and url.query:
    filtered_query = {k: v for k, v in url.query.items() if k.lower() != "sslmode"}
    if filtered_query != dict(url.query):
        url = url.set(query=filtered_query)
        database_url = url.render_as_string(hide_password=False)

connect_args = {}

# Supabase Postgres requires SSL. When using the Supabase pooler (PgBouncer),
# prepared statements can cause issues; disabling asyncpg's statement cache is
# the simplest fix.
# host = (url.host or "").lower()
# if url.drivername.startswith("postgresql+asyncpg") and (
# 	"supabase" in host or host.endswith(".supabase.co")
# ):
# 	connect_args["ssl"] = True
# 	connect_args["statement_cache_size"] = 0

host = (url.host or "").lower()
if url.drivername.startswith("postgresql+asyncpg") and ("supabase" in host or host.endswith(".supabase.co")):
    if settings.db_ssl_verify:
        connect_args["ssl"] = ssl.create_default_context(cafile=certifi.where())
    else:
        connect_args["ssl"] = ssl._create_unverified_context()
    connect_args["statement_cache_size"] = 0

engine = create_async_engine(database_url, future=True, connect_args=connect_args)
async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
