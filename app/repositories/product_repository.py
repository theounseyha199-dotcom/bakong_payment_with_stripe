from sqlalchemy import select
from app.models import Product


def active_products(db, currency):
    return select(Product).where(Product.is_active, Product.currency == currency).order_by(Product.id)
