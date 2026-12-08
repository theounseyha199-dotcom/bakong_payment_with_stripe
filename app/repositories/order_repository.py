import hmac
from fastapi import HTTPException
from sqlalchemy import select
from app.models import Order


def owned_order(db, order_id, digest, lock=False):
    query = select(Order).where(Order.id == order_id)
    if lock:
        query = query.with_for_update()
    order = db.scalar(query)
    if order is None or not hmac.compare_digest(order.owner_digest, digest):
        raise HTTPException(404, "order_not_found")
    return order
