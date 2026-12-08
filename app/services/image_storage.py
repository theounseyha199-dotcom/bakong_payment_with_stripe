import io
import logging
import os
import re
import stat
import tempfile
import warnings
from pathlib import Path
from typing import BinaryIO, Protocol
from uuid import uuid4

from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import ENV_FILE, settings

logger = logging.getLogger(__name__)
IMAGE_KEY = re.compile(r"[0-9a-f]{32}\.webp")
FORM_OVERHEAD = 65_536


class ImageStorageError(ValueError):
    def __init__(self, detail: str, status: int):
        super().__init__(detail)
        self.status = status


class ProductImageStorage(Protocol):
    def save(self, source: BinaryIO) -> str: ...
    def open(self, key: str) -> BinaryIO: ...
    def delete(self, key: str) -> None: ...


class ImageStorageService:
    def __init__(self, root: Path, max_bytes: int):
        self.root = root
        self.max_bytes = max_bytes

    def _path(self, key: str) -> Path:
        if not IMAGE_KEY.fullmatch(key):
            raise FileNotFoundError
        return self.root / key

    def save(self, source: BinaryIO) -> str:
        data = source.read(self.max_bytes + 1)
        if len(data) > self.max_bytes:
            raise ImageStorageError("image_too_large", 413)
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("error", Image.DecompressionBombWarning)
                formats = ["JPEG", "PNG", "WEBP"]
                with Image.open(io.BytesIO(data), formats=formats) as image:
                    width, height = image.size
                    if max(width, height) > 6000 or width * height > 16_000_000:
                        raise ImageStorageError("image_dimensions_too_large", 413)
                    if getattr(image, "is_animated", False):
                        raise ImageStorageError("animated_images_not_supported", 415)
                    image.verify()
                with Image.open(io.BytesIO(data), formats=formats) as image:
                    image.load()
                    image = ImageOps.exif_transpose(image)
                    image.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
                    mode = "RGBA" if image.has_transparency_data else "RGB"
                    clean = Image.new(mode, image.size)
                    clean.paste(image.convert(mode))
        except (Image.DecompressionBombWarning, Image.DecompressionBombError) as error:
            raise ImageStorageError("image_dimensions_too_large", 413) from error
        except UnidentifiedImageError as error:
            raise ImageStorageError("unsupported_or_invalid_image", 415) from error
        except ImageStorageError:
            raise
        except (OSError, ValueError, SyntaxError) as error:
            raise ImageStorageError("corrupted_image", 422) from error

        key = f"{uuid4().hex}.webp"
        self.root.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=self.root, delete=False) as output:
            temporary = Path(output.name)
            try:
                clean.save(output, format="WEBP", quality=83, method=4)
                output.close()
                os.replace(temporary, self._path(key))
            finally:
                temporary.unlink(missing_ok=True)
        return key

    def open(self, key: str) -> BinaryIO:
        descriptor = os.open(self._path(key), os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        if not stat.S_ISREG(os.fstat(descriptor).st_mode):
            os.close(descriptor)
            raise FileNotFoundError
        return os.fdopen(descriptor, "rb")

    def delete(self, key: str) -> None:
        try:
            self._path(key).unlink(missing_ok=True)
        except OSError:
            logger.warning("Product image cleanup failed", exc_info=False)


def image_storage() -> ProductImageStorage:
    return ImageStorageService(ENV_FILE.parent / settings.upload_dir, settings.max_image_size_mb * 1024 * 1024)


class ImageUploadLimit:
    """Bound streamed multipart bodies before FastAPI parses or spools the upload."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        from starlette.responses import JSONResponse

        path = scope.get("path", "").rstrip("/")
        if (scope["type"] != "http" or scope["method"] != "POST"
                or not path.startswith("/api/v1/admin/products/") or not path.endswith("/image")):
            await self.app(scope, receive, send)
            return

        limit = settings.max_image_size_mb * 1024 * 1024 + FORM_OVERHEAD
        data = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(data) + len(chunk) > limit:
                await JSONResponse({"detail": "image_too_large"}, status_code=413)(scope, receive, send)
                return
            data.extend(chunk)
            if not message.get("more_body", False):
                break
        delivered = False

        async def replay():
            nonlocal delivered
            if delivered:
                return await receive()
            delivered = True
            return {"type": "http.request", "body": bytes(data), "more_body": False}

        await self.app(scope, replay, send)
