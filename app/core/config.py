from pathlib import Path
from typing import Literal
from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.services.khqr_service import validate_profile

NBC_API_URLS = {
    "https://api-bakong.nbc.gov.kh",
    "https://api-bakong.nbc.org.kh",
    "https://sit-api-bakong.nbc.org.kh",
}
ENV_FILE = Path(__file__).resolve().parents[2] / ".env"

Currency = Literal["USD", "KHR"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore", hide_input_in_errors=True)
    bakong_mode: Literal["mock", "real"] = "mock"
    bakong_api_base_url: str = ""
    bakong_api_token: SecretStr = SecretStr("")
    bakong_account_id: str = ""
    bakong_merchant_name: str = ""
    bakong_merchant_city: str = ""
    bakong_merchant_id: str = ""
    bakong_acquiring_bank: str = ""
    bakong_currency: Currency = "USD"
    database_url: str = "postgresql+psycopg://coffee:local-dev-placeholder@127.0.0.1:55432/coffee"
    admin_token: SecretStr = SecretStr("")
    mock_scenario: Literal["pending", "paid", "mismatch", "timeout", "unauthorized", "rate_limit"] = "pending"
    payment_seconds: int = Field(180, ge=10, le=3600)
    verify_interval: int = Field(5, ge=3, le=60)
    poll_seconds: int = Field(120, ge=3, le=3600)
    secure_cookies: bool = False
    stripe_mode: str = "sandbox"
    stripe_secret_key: SecretStr = SecretStr("")
    stripe_publishable_key: SecretStr = SecretStr("")
    stripe_webhook_secret: SecretStr = SecretStr("")
    stripe_app_origin: str = "http://127.0.0.1:3000"
    upload_dir: Path = Path("uploads/products")
    max_image_size_mb: int = Field(5, ge=1, le=20)
    frontend_origins: str = "http://127.0.0.1:3000,http://localhost:3000"

    @property
    def receiver(self):
        return "classroom@demo" if self.bakong_mode == "mock" else self.bakong_account_id

    def real_configuration_errors(self):
        errors = []
        if self.bakong_api_base_url.rstrip("/") not in NBC_API_URLS:
            errors.append("BAKONG_API_BASE_URL")
        token = self.bakong_api_token.get_secret_value()
        if not token or any(not 33 <= ord(char) <= 126 for char in token):
            errors.append("BAKONG_API_TOKEN")
        for field in ("bakong_account_id", "bakong_merchant_name", "bakong_merchant_city"):
            if not getattr(self, field).strip():
                errors.append(field.upper())
        try:
            validate_profile(
                self.bakong_account_id, self.bakong_merchant_name, self.bakong_merchant_city,
                self.bakong_merchant_id, self.bakong_acquiring_bank,
            )
        except ValueError as error:
            if str(error) not in errors:
                errors.append(str(error))
        return errors

    @property
    def ready(self):
        return self.bakong_mode == "mock" or not self.real_configuration_errors()


settings = Settings()
