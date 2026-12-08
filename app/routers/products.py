from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Currency, settings
from app.core.database import database
from app.models import Product
from app.repositories.product_repository import active_products
from app.schemas.product import AdminProductResult, ProductResult
from app.services.image_storage import ProductImageStorage, image_storage

router = APIRouter(tags=["Products"])
uploads = APIRouter(tags=["Product images"])


def public_product(product):
    return ProductResult.model_validate(product).model_copy(update={
        "image_url": f"/uploads/products/{product.image_key}" if product.image_key else None,
    })


def admin_product(product):
    return AdminProductResult(
        **public_product(product).model_dump(), is_active=product.is_active,
        created_at=product.created_at, updated_at=product.updated_at,
    )


@router.get("/products", response_model=list[ProductResult])
def products(currency: Currency | None = None, db: Session = Depends(database)):
    return [public_product(product) for product in db.scalars(active_products(db, currency or settings.bakong_currency))]


@router.get("/products/{id}", response_model=ProductResult)
def product_detail(id: int, db: Session = Depends(database)):
    product = db.scalar(select(Product).where(Product.id == id, Product.is_active))
    if product is None:
        raise HTTPException(404, "product_not_found")
    return public_product(product)


@uploads.get("/uploads/products/{key}", response_class=StreamingResponse,
             responses={200: {"content": {"image/webp": {}}}})
def product_image(key: str, storage: ProductImageStorage = Depends(image_storage)):
    try:
        file = storage.open(key)
    except OSError as error:
        raise HTTPException(404, "product_image_not_found") from error

    def chunks():
        with file:
            while chunk := file.read(65_536):
                yield chunk

    return StreamingResponse(chunks(), media_type="image/webp", headers={
        "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=3600",
    })
