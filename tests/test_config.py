from app.core.config import Settings


def test_real_checkout_requires_official_origin_and_merchant_profile():
    values = {
        "bakong_mode": "real",
        "bakong_api_base_url": "https://sit-api-bakong.nbc.org.kh/",
        "bakong_api_token": "test-token",
        "bakong_account_id": "coffee@demo",
        "bakong_merchant_name": "Coffee Shop",
        "bakong_merchant_city": "Phnom Penh",
    }
    assert Settings(_env_file=None, **values).ready
    for field, invalid in (
        ("bakong_api_base_url", "https://sit-api-bakong.nbc.org.kh.example.invalid"),
        ("bakong_api_token", "bad token"),
        ("bakong_account_id", "invalid"),
        ("bakong_merchant_id", "without acquiring bank"),
    ):
        config = Settings(_env_file=None, **(values | {field: invalid}))
        assert not config.ready
        assert field.upper() in " ".join(config.real_configuration_errors())
