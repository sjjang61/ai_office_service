from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[2]  # 루트 디렉토리


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_env: str = "development"
    secret_key: str = "dev-secret-key"
    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 30

    db_host: str = "localhost"
    db_port: int = 3306
    db_user: str = "cloudoffice"
    db_password: str = "cloudoffice_pw"
    db_name: str = "cloudoffice"

    redis_host: str = "localhost"
    redis_port: int = 6379
    redis_user: str = ""
    redis_password: str = ""
    redis_db: int = 0

    minio_endpoint: str = "localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket_docs: str = "cloudoffice-docs"
    minio_bucket_media: str = "cloudoffice-media"
    minio_secure: bool = False

    @property
    def database_url(self) -> str:
        return (
            f"mysql+aiomysql://{self.db_user}:{self.db_password}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}"
        )

    @property
    def _redis_auth(self) -> str:
        """user:password@ 형식의 인증 문자열 (없으면 빈 문자열)"""
        if self.redis_password:
            user = self.redis_user or "default"
            return f"{user}:{self.redis_password}@"
        return ""

    @property
    def redis_url(self) -> str:
        return (
            f"redis://{self._redis_auth}"
            f"{self.redis_host}:{self.redis_port}/{self.redis_db}"
        )

    @property
    def celery_broker_url(self) -> str:
        return (
            f"redis://{self._redis_auth}"
            f"{self.redis_host}:{self.redis_port}/1"
        )

    @property
    def celery_result_backend(self) -> str:
        return (
            f"redis://{self._redis_auth}"
            f"{self.redis_host}:{self.redis_port}/2"
        )


settings = Settings()
