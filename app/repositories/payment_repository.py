from fastapi import HTTPException
from sqlalchemy import select
from app.models import Payment
from app.repositories.order_repository import owned_order


def latest_payment(db, order_id):
    return db.scalar(select(Payment).where(Payment.order_id == order_id)
                     .order_by(Payment.created_at.desc(), Payment.id.desc()).limit(1))


def owned_payment(db, payment_id, digest, lock=False):
    order_id = db.scalar(select(Payment.order_id).where(Payment.id == payment_id))
    if order_id is None:
        raise HTTPException(404, "payment_not_found")
    order = owned_order(db, order_id, digest, lock)
    payment = db.get(Payment, payment_id, populate_existing=True)
    return order, payment
