import re
from datetime import UTC


def aware(value):
    return value if value.tzinfo else value.replace(tzinfo=UTC)


def validate_transaction(transaction, payment, order, observed_at):
    if not re.fullmatch(r"[0-9a-fA-F]{64}", transaction.hash):
        return "invalid_hash"
    if transaction.toAccountId != payment.receiver_account:
        return "wrong_receiver"
    if transaction.currency != payment.currency:
        return "wrong_currency"
    if transaction.amount != payment.expected_amount:
        return "wrong_amount"
    # NBC's published MD5 schema has no structured bill reference or timestamp.
    # Match through the exact MD5 lookup and use first observation as a conservative bound.
    if not aware(payment.created_at) <= observed_at < aware(payment.expires_at):
        return "outside_payment_window"
    if order.status != "PENDING" or payment.status not in {"PENDING", "EXPIRED"}:
        return "ineligible_order_or_payment"
    return None
