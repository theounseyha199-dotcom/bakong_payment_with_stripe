import binascii
import hashlib
import io
import re
from datetime import UTC, datetime, timedelta
from decimal import Decimal



def tlv(tag: str, value: str, limit: int = 99) -> str:
    if not 1 <= len(value) <= limit or not value.isascii() or not value.isprintable():
        raise ValueError(f"Invalid KHQR tag {tag}")
    return f"{tag}{len(value):02d}{value}"


def valid_account_id(account: str) -> bool:
    return len(account) <= 32 and re.fullmatch(r"[A-Za-z0-9_.-]+@[A-Za-z0-9_.-]+", account) is not None


def validate_profile(account, name, city, merchant_id="", bank=""):
    if not valid_account_id(account):
        raise ValueError("BAKONG_ACCOUNT_ID")
    if bool(merchant_id) != bool(bank):
        raise ValueError("BAKONG_MERCHANT_ID and BAKONG_ACQUIRING_BANK")
    fields = [
        ("BAKONG_MERCHANT_NAME", name, 25),
        ("BAKONG_MERCHANT_CITY", city, 15),
    ]
    if merchant_id:
        fields += [
            ("BAKONG_MERCHANT_ID", merchant_id, 32),
            ("BAKONG_ACQUIRING_BANK", bank, 32),
        ]
    for setting, value, limit in fields:
        if not value.strip() or len(value) > limit or not value.isascii() or not value.isprintable():
            raise ValueError(setting)


class KHQRService:
    @staticmethod
    def generate(account, name, city, currency, amount: Decimal, reference,
                 created: datetime, expires: datetime, merchant_id="", bank="",
                 store="Coffee Shop", terminal="Web"):
        validate_profile(account, name, city, merchant_id, bank)
        if currency not in {"USD", "KHR"}:
            raise ValueError("Invalid currency")
        step = Decimal("0.01") if currency == "USD" else Decimal("1")
        if not amount.is_finite() or not 0 < amount < Decimal("10000000000") or amount % step:
            raise ValueError("Invalid amount")
        if expires <= created:
            raise ValueError("Invalid expiration")
        account_data = tlv("00", account, 32)
        if merchant_id:
            account_data += tlv("01", merchant_id, 32) + tlv("02", bank, 32)
        timestamps = "".join(
            tlv(tag, str((value - datetime(1970, 1, 1, tzinfo=UTC)) // timedelta(milliseconds=1)), 13)
            for tag, value in (("00", created), ("01", expires))
        )
        payload = (
            "000201010212" + tlv("30" if merchant_id else "29", account_data)
            + "52045999" + tlv("53", "840" if currency == "USD" else "116")
            + tlv("54", format(amount.quantize(step), "f"), 13) + "5802KH"
            + tlv("59", name, 25) + tlv("60", city, 15)
            + tlv("62", tlv("01", reference, 25) + tlv("03", store, 25) + tlv("07", terminal, 25))
            + tlv("99", timestamps) + "6304"
        )
        return payload + f"{binascii.crc_hqx(payload.encode('ascii'), 0xFFFF):04X}"

    @staticmethod
    def md5(payload):
        return hashlib.md5(payload.encode("ascii"), usedforsecurity=False).hexdigest()

    @staticmethod
    def png(payload):
        import qrcode
        from qrcode.image.pure import PyPNGImage

        buffer = io.BytesIO()
        qrcode.make(payload, image_factory=PyPNGImage).save(buffer)
        return buffer.getvalue()
