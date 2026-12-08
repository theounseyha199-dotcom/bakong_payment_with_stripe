from fastapi import APIRouter, Depends
from app.core.auth import new_owner, owner
from app.core.database import database, now
from app.repositories.order_repository import owned_order
from app.repositories.payment_repository import latest_payment
from app.schemas.order import OrderRequest, OrderResult
from app.schemas.payment import PaymentResult
from app.services.order_service import create_order
from app.services.payment_service import expire, generate, result

router = APIRouter(tags=["Orders"])


@router.post("/orders", status_code=201, response_model=OrderResult)
def create(cart: OrderRequest, digest=Depends(new_owner), db=Depends(database)):
    return create_order(db, cart, digest)


@router.get("/orders/{id}", response_model=OrderResult)
def get(id: str, digest=Depends(owner), db=Depends(database)):
    return owned_order(db, id, digest)


@router.post("/orders/{id}/payments/khqr", response_model=PaymentResult)
def khqr(id: str, digest=Depends(owner), db=Depends(database)):
    return result(generate(db, id, digest))


@router.get("/orders/{id}/payment", response_model=PaymentResult | None)
def payment(id: str, digest=Depends(owner), db=Depends(database)):
    order = owned_order(db, id, digest)
    payment = latest_payment(db, order.id)
    return result(expire(payment, now())) if payment else None
