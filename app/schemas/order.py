from decimal import Decimal
from typing import Annotated
from pydantic import BaseModel, ConfigDict, Field
from app.core.config import Currency


class CartItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    product_id: Annotated[int, Field(gt=0, strict=True)]
    quantity: Annotated[int, Field(ge=1, le=20, strict=True)]


class OrderRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    currency: Currency
    items: Annotated[list[CartItem], Field(min_length=1, max_length=20)]


class ItemResult(CartItem):
    model_config = ConfigDict(from_attributes=True)
    unit_price: Decimal
    subtotal: Decimal


class OrderResult(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    order_number: str
    total_amount: Decimal
    currency: Currency
    payment_provider: str
    status: str
    items: list[ItemResult]
