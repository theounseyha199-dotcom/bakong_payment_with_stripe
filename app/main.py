from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from app.services.image_storage import ImageUploadLimit
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.routers import admin_products, orders, payment_updates, payments, products, stripe_payments

root = Path(__file__).parent
app = FastAPI(title="GM Coffee Payments", version="1.0.0")
frontend_origins = [origin.strip() for origin in settings.frontend_origins.split(",") if origin.strip()]
checkout_origins = {*frontend_origins, "http://127.0.0.1:8001", "http://localhost:8001"}
app.add_middleware(
    CORSMiddleware,
    allow_origins=frontend_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
    expose_headers=["Retry-After"],
)
app.add_middleware(ImageUploadLimit)
app.mount("/static", StaticFiles(directory=root / "static"), name="static")
app.include_router(products.uploads)
app.include_router(stripe_payments.webhooks)
app.include_router(payment_updates.router, prefix="/api/v1")
for router in (products.router, orders.router, payments.router, admin_products.router, stripe_payments.router):
    app.include_router(router, prefix="/api/v1")


@app.middleware("http")
async def private_cache(request, call_next):
    private_api = request.url.path.startswith("/api/")
    origin = request.headers.get("origin")
    if (
        private_api and not request.url.path.startswith("/api/v1/admin/")
        and request.method in {"POST", "PATCH", "PUT", "DELETE"}
        and ((origin is not None and origin not in checkout_origins)
             or (origin is None and request.headers.get("sec-fetch-site") == "cross-site"))
    ):
        return JSONResponse({"detail": "origin_not_allowed"}, status_code=403, headers={"Cache-Control": "no-store"})
    response = await call_next(request)
    if private_api:
        response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/scalar", response_class=FileResponse, include_in_schema=False)
def scalar_reference():
    return FileResponse(root / "templates/scalar.html", media_type="text/html")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/health/bakong")
def bakong_health():
    return {"mode": settings.bakong_mode, "configured": settings.ready,
            "connection_verified": False, "poll_seconds": settings.poll_seconds,
            "verify_interval": settings.verify_interval, "default_currency": settings.bakong_currency,
            "merchant": settings.bakong_merchant_name or "Classroom Coffee"}


@app.get("/", include_in_schema=False)
def index():
    return FileResponse(root / "templates/index.html")


@app.get("/checkout/{order_id}", include_in_schema=False)
def checkout(order_id: str):
    return FileResponse(root / "templates/checkout.html")
