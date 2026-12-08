from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

from app.core.config import Currency

ProductName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=255)]
ProductPrice = Annotated[Decimal, Field(gt=0, max_digits=14, decimal_places=2)]


def validate_price(currency: Currency, price: Decimal) -> None:
    if currency == "KHR" and price != price.to_integral_value():
        raise ValueError("KHR price must be a whole number")


class ProductResult(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    description: str
    price: Decimal
    currency: Currency
    payment_provider: str
    image_url: str | None = None


class AdminProductResult(ProductResult):
    is_active: bool
    created_at: datetime
    updated_at: datetime


class ProductCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: ProductName
    description: Description = ""
    prices: Annotated[dict[Currency, ProductPrice], Field(min_length=1, max_length=2)]
    is_active: bool = True

    @model_validator(mode="after")
    def check_prices(self):
        for currency, price in self.prices.items():
            validate_price(currency, price)
        return self


class ProductUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: ProductName | None = None
    description: Description | None = None
    price: ProductPrice | None = None
    is_active: bool | None = None

    @field_validator("name", "description", "price", "is_active")
    @classmethod
    def no_explicit_null(cls, value):
        if value is None:
            raise ValueError("Fields may be omitted but cannot be null")
        return value
