from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.auth import admin
from app.core.database import database
from app.models import Product
from app.routers.products import admin_product
from app.schemas.product import AdminProductResult, ProductCreate, ProductUpdate, validate_price
from app.services.image_storage import ImageStorageError, ProductImageStorage, image_storage

router = APIRouter(prefix="/admin/products", tags=["Admin products"], dependencies=[Depends(admin)])


def owned_catalog_product(db: Session, product_id: int) -> Product:
    product = db.scalar(select(Product).where(Product.id == product_id).with_for_update())
    if product is None:
        raise HTTPException(404, "product_not_found")
    return product


@router.get("", response_model=list[AdminProductResult])
def list_products(
    q: Annotated[str, Query(max_length=80)] = "",
    before: Annotated[int | None, Query(gt=0)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    db: Session = Depends(database),
):
    query = select(Product).order_by(Product.id.desc()).limit(limit)
    if q.strip():
        term = q.strip()
        query = query.where(or_(Product.name.icontains(term, autoescape=True),
                               Product.description.icontains(term, autoescape=True)))
    if before is not None:
        query = query.where(Product.id < before)
    return [admin_product(product) for product in db.scalars(query)]


@router.post("", response_model=list[AdminProductResult], status_code=201)
def create_products(body: ProductCreate, db: Session = Depends(database)):
    products = [Product(name=body.name, description=body.description, price=price,
                        currency=currency, is_active=body.is_active)
                for currency, price in body.prices.items()]
    db.add_all(products)
    db.commit()
    return [admin_product(product) for product in products]


@router.patch("/{id}", response_model=AdminProductResult)
def update_product(id: int, body: ProductUpdate, db: Session = Depends(database)):
    product = owned_catalog_product(db, id)
    if body.price is not None:
        if product.payment_provider == "STRIPE" and body.price != 1:
            raise HTTPException(422, "stripe_demo_price_is_fixed")
        try:
            validate_price(product.currency, body.price)
        except ValueError as error:
            raise HTTPException(422, "khr_price_must_be_whole") from error
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(product, field, value)
    db.commit()
    return admin_product(product)


@router.delete("/{id}", status_code=204)
def deactivate_product(id: int, db: Session = Depends(database)):
    product = owned_catalog_product(db, id)
    product.is_active = False
    db.commit()
    return Response(status_code=204)


@router.post("/{id}/image", response_model=AdminProductResult)
def upload_product_image(
    id: int,
    file: Annotated[UploadFile, File()],
    db: Session = Depends(database),
    storage: ProductImageStorage = Depends(image_storage),
):
    product = owned_catalog_product(db, id)
    previous = product.image_key
    try:
        key = storage.save(file.file)
    except ImageStorageError as error:
        raise HTTPException(error.status, str(error)) from error
    except OSError as error:
        raise HTTPException(503, "image_storage_unavailable") from error

    try:
        product.image_key = key
        db.commit()
    except Exception:
        db.rollback()
        storage.delete(key)
        raise
    if previous:
        storage.delete(previous)
    return admin_product(product)


@router.delete("/{id}/image", status_code=204)
def delete_product_image(
    id: int, db: Session = Depends(database),
    storage: ProductImageStorage = Depends(image_storage),
):
    product = owned_catalog_product(db, id)
    previous = product.image_key
    if previous is None:
        raise HTTPException(404, "product_image_not_found")
    product.image_key = None
    db.commit()
    storage.delete(previous)
    return Response(status_code=204)
