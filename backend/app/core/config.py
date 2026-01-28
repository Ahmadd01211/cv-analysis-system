from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Postgres database URL (required). Example (Supabase pooler):
    # postgresql+asyncpg://postgres.<PROJECT_REF>:<PASSWORD>@aws-<REGION>.pooler.supabase.com:6543/postgres
    database_url: str

    # TLS verification for Postgres connections (asyncpg). Some corporate proxies
    # or antivirus tools inject a self-signed root CA, which can trigger
    # CERTIFICATE_VERIFY_FAILED. Keep this True for production.
    db_ssl_verify: bool = True
    secret_key: str
    access_token_expire_minutes: int = 60

    stripe_secret_key: str
    stripe_webhook_secret: str
    google_client_id: str
    google_client_secret: str

    # Email configuration (Gmail SMTP)
    email_host: str = "smtp.gmail.com"
    email_port: int = 587
    email_username: str = ""
    email_password: str = ""
    frontend_url: str = "http://localhost:3000"

    allowed_hosts: str = "*"

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parent.parent.parent / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )


settings = Settings()
