from decimal import Decimal
from uuid import uuid4
from fastapi import HTTPException
from app.models import Order, OrderItem
from app.repositories.product_repository import active_products


def create_order(db, cart, digest):
    quantities = {item.product_id: item.quantity for item in cart.items}
    if len(quantities) != len(cart.items):
        raise HTTPException(422, "duplicate_cart_item")
    products = list(db.scalars(active_products(db, cart.currency)))
    products = [product for product in products if product.id in quantities]
    if len(products) != len(quantities):
        raise HTTPException(422, "product_unavailable_for_currency")
    provider = "BAKONG"
    if any(product.payment_provider == "STRIPE" for product in products):
        if (len(products) != 1 or cart.currency != "USD" or products[0].price != Decimal("1.00")
                or quantities[products[0].id] != 1):
            raise HTTPException(422, "stripe_demo_requires_one_usd_test_item")
        provider = "STRIPE"
    items = [
        OrderItem(product_id=product.id, unit_price=product.price,
                  quantity=quantities[product.id], subtotal=product.price * quantities[product.id])
        for product in products
    ]
    order_id = uuid4().hex
    order = Order(id=order_id, order_number=f"ORDER-{order_id}", owner_digest=digest,
                  currency=cart.currency, payment_provider=provider, total_amount=sum((item.subtotal for item in items), Decimal(0)),
                  items=items)
    db.add(order)
    db.commit()
    return order
