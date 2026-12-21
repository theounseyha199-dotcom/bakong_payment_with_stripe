"""Authenticated, read-only notifications for an open checkout."""
import asyncio
from time import monotonic
from typing import Literal

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.core.auth import owner
from app.core.config import settings
from app.core.database import engine, now
from app.repositories.payment_repository import owned_payment
from app.routers.stripe_payments import order_attempt
from app.services.payment_service import expire, verify
from app.services.stripe_client import stripe_configuration

router = APIRouter()


def snapshot(provider, identifier, digest, check_provider):
    # Never hold a database connection while waiting on a browser.
    with Session(engine, expire_on_commit=False) as db:
        if provider == "stripe":
            _, payment = order_attempt(db, identifier, digest)
            return payment.status
        _, payment = owned_payment(db, identifier, digest)
        if check_provider and expire(payment, now()).status == "PENDING":
            return verify(db, identifier, digest).status
        return expire(payment, now()).status


@router.websocket("/updates/{provider}/{identifier}")
async def updates(socket: WebSocket, provider: Literal["bakong", "stripe"], identifier: str):
    origins = {value.strip() for value in settings.frontend_origins.split(",") if value.strip()}
    if socket.headers.get("origin") not in origins or len(identifier) > 64:
        await socket.close(code=1008)
        return
    try:
        digest = owner(socket)
        status = await run_in_threadpool(snapshot, provider, identifier, digest, False)
        if provider == "stripe" and any(stripe_configuration()):
            await socket.close(code=1013)
            return
        await socket.accept()
        interval = settings.verify_interval if provider == "bakong" else 2
        end = monotonic() + (settings.poll_seconds if provider == "bakong" else 90)
        while True:
            await socket.send_json({"status": status})
            if status != "PENDING" or monotonic() + interval >= end:
                await socket.close()
                return
            try:
                message = await asyncio.wait_for(socket.receive(), timeout=interval)
            except asyncio.TimeoutError:
                status = await run_in_threadpool(snapshot, provider, identifier, digest, True)
            else:
                if message["type"] != "websocket.disconnect":
                    await socket.close(code=1008)
                return
    except HTTPException as exc:
        await socket.close(code=1013 if exc.status_code >= 429 else 1008)
    except (WebSocketDisconnect, OSError):
        return
