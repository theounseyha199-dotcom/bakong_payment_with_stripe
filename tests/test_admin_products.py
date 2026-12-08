import io
from decimal import Decimal
from pathlib import Path

import pytest
from PIL import Image
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import Order, Payment
from test_checkout import anyio_backend, checkout, shop

pytestmark = pytest.mark.anyio
auth = {"Authorization": "Bearer test-token"}
admin = "/api/v1/admin/products"


def sample_image(format="PNG"):
    buffer = io.BytesIO()
    Image.new("RGB", (60, 30), "green").save(buffer, format=format)
    return buffer.getvalue()


async def test_create_update_deactivate_and_preserve_history(shop):
    client, engine = shop
    body = {"name": "Filter Coffee", "description": "House coffee", "prices": {"USD": "0.01", "KHR": "100"}}
    assert (await client.post(admin, json=body)).status_code == 401
    assert (await client.get(admin)).status_code == 401
    created = await client.post(admin, json=body, headers=auth)
    assert created.status_code == 201, created.text
    usd, khr = created.json()
    assert (usd["currency"], khr["currency"]) == ("USD", "KHR")
    assert Decimal(usd["price"]) == Decimal("0.01") and Decimal(khr["price"]) == 100

    for product in (usd, khr):
        catalog = (await client.get("/api/v1/products", params={"currency": product["currency"]})).json()
        assert product["id"] in [item["id"] for item in catalog]
        assert (await client.get(f"/api/v1/products/{product['id']}")).json()["image_url"] is None

    assert (await client.patch(f"{admin}/{khr['id']}", headers=auth, json={"price": "100.10"})).status_code == 422
    assert (await client.patch(f"{admin}/{usd['id']}", headers=auth, json={"price": None})).status_code == 422
    assert (await client.post(admin, headers=auth, json={**body, "prices": {"USD": "0.001"}})).status_code == 422
    payment, _ = await checkout(client, "USD", usd["id"])
    changed = await client.patch(f"{admin}/{usd['id']}", headers=auth, json={"price": "1.25", "name": "Cold coffee"})
    assert changed.status_code == 200 and changed.json()["price"] == "1.25"
    assert (await client.delete(f"{admin}/{usd['id']}", headers=auth)).status_code == 204
    assert (await client.get(f"/api/v1/products/{usd['id']}")).status_code == 404
    results = (await client.get(admin, headers=auth, params={"q": "Cold"})).json()
    assert len(results) == 1 and not results[0]["is_active"]

    with Session(engine) as db:
        stored = db.get(Payment, payment["payment_id"])
        order = db.get(Order, payment["order_id"])
        assert stored.expected_amount == order.total_amount == order.items[0].unit_price == Decimal("0.01")
        assert stored.qr_md5 == payment["md5"]


@pytest.mark.parametrize("replacement_format", ["JPEG", "WEBP"])
async def test_image_upload_replacement_and_deletion(shop, monkeypatch, tmp_path, replacement_format):
    client, _ = shop
    directory = tmp_path / "public-images"
    monkeypatch.setattr(settings, "upload_dir", directory)
    endpoint = f"{admin}/1/image"
    image = {"file": ("../../untrusted.png", sample_image(), "text/plain")}
    assert (await client.post(endpoint, files=image)).status_code == 401
    assert (await client.delete(endpoint, headers=auth)).status_code == 404

    first = await client.post(endpoint, files=image, headers=auth)
    assert first.status_code == 200, first.text
    first_url = first.json()["image_url"]
    public = await client.get(first_url)
    assert public.headers["content-type"] == "image/webp"
    assert public.headers["x-content-type-options"] == "nosniff"
    with Image.open(io.BytesIO(public.content)) as decoded:
        assert decoded.size == (60, 30)
        assert not decoded.getexif()
    assert (await client.get("/api/v1/products/1")).json()["image_url"] == first_url

    with monkeypatch.context() as fail:
        fail.setattr(Session, "commit", lambda self: (_ for _ in ()).throw(RuntimeError("fixture database failure")))
        with pytest.raises(RuntimeError, match="fixture database failure"):
            await client.post(endpoint, files=image, headers=auth)
    assert set(directory.iterdir()) == {directory / Path(first_url).name}
    assert (await client.get(first_url)).status_code == 200

    second = await client.post(endpoint, files={"file": ("drink", sample_image(replacement_format), "application/octet-stream")}, headers=auth)
    assert second.status_code == 200, second.text
    assert second.json()["image_url"] != first_url
    assert (await client.get(first_url)).status_code == 404
    assert (await client.delete(endpoint)).status_code == 401
    assert (await client.delete(endpoint, headers=auth)).status_code == 204
    assert (await client.get(second.json()["image_url"])).status_code == 404
    assert not list(directory.iterdir())


async def test_reject_invalid_corrupt_oversize_and_traversal(shop, monkeypatch, tmp_path):
    client, _ = shop
    monkeypatch.setattr(settings, "upload_dir", tmp_path / "uploads")
    monkeypatch.setattr(settings, "max_image_size_mb", 1)
    path = f"{admin}/1/image"
    cases = [
        (b"<svg xmlns='http://www.w3.org/2000/svg'/>", 415),
        (sample_image()[:-20], 422),
        (b"x" * (1024 * 1024 + 1), 413),
        (b"x" * (1024 * 1024 + 70_000), 413),
    ]
    oversized_dimensions = io.BytesIO()
    Image.new("RGB", (6001, 1)).save(oversized_dimensions, "PNG")
    cases.append((oversized_dimensions.getvalue(), 413))
    for data, status in cases:
        response = await client.post(path, files={"file": ("fake.png", data, "image/png")}, headers=auth)
        assert response.status_code == status, response.text
    assert (await client.get("/uploads/products/not-an-image.txt")).status_code == 404
    assert (await client.get("/api/v1/products/1")).json()["image_url"] is None
