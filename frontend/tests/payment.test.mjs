import assert from "node:assert/strict";
import { test } from "node:test";
import { canPoll, isVerified, money, toMinor } from "../lib/payment.ts";
import { signSession, validSession } from "../lib/admin-session.ts";

test("USD and KHR display exact Backend amounts", () => {
  assert.equal(money("0.01", "USD"), "$0.01");
  assert.equal(money("100.00", "KHR"), "៛100");
  assert.equal(toMinor("0.01", "USD") * 3n, 3n);
  assert.throws(() => toMinor("100.25", "KHR"));
});
test("only a backend-validated PAID payment can show success", () => {
  assert.equal(isVerified({ status: "PAID", transaction_validated: false }), false);
  assert.equal(isVerified({ status: "PENDING", transaction_validated: true }), false);
  assert.equal(isVerified({ status: "PAID", transaction_validated: true }), true);
});
test("polling stops at terminal state, checkout timeout, or expiration", () => {
  const pending = { status: "PENDING", expires_at: new Date(2000).toISOString() };
  assert.equal(canPoll(pending, 1500, 1000), true);
  assert.equal(canPoll(pending, 1500, 1500), false);
  assert.equal(canPoll(pending, 3000, 2000), false);
  assert.equal(canPoll({ ...pending, status: "PAID" }, 3000, 1000), false);
});
test("admin cookie requires a valid unexpired signature", () => {
  const secret = "local-test-secret".repeat(3);
  const now = 1800000000;
  const signed = signSession(now + 60, secret);
  assert.equal(validSession(signed, secret, now), true);
  assert.equal(validSession(signed, secret, now + 60), false);
  assert.equal(validSession(signed, "different-secret".repeat(3), now), false);
  assert.equal(validSession(signed + "x", secret, now), false);
});

test("checkout sends currency and quantities without price and preserves verification cooldown", async (t) => {
  const { api, ApiError } = await import("../lib/api.ts");
  const mockFetch = t.mock.method(globalThis, "fetch", async (path, options) => {
    assert.equal(options.credentials, "same-origin");
    if (path === "/api/v1/orders") {
      assert.deepEqual(JSON.parse(options.body), { currency: "KHR", items: [{ product_id: 8, quantity: 1 }] });
      return Response.json({ id: "created", currency: "KHR", total_amount: "100.00" }, { status: 201 });
    }
    assert.equal(path, "/api/v1/payments/attempt/verify");
    return Response.json({ detail: "verification_cooldown" }, { status: 429, headers: { "Retry-After": "5" } });
  });
  assert.equal((await api.createOrder("KHR", [{ product_id: 8, quantity: 1 }])).total_amount, "100.00");
  await assert.rejects(api.verify("attempt"), (error) => error instanceof ApiError && error.retryAfter === 5);
  assert.equal(mockFetch.mock.callCount(), 2);
});

test("customer receipt uses the reference and displays only available dates", async () => {
  const { customerStatus, paymentDate, receiptPath } = await import("../lib/customer-payment.ts");
  assert.equal(receiptPath("P-test"), "/api/v1/payments/receipts/P-test");
  assert.equal(paymentDate(null), null);
  assert.equal(paymentDate("invalid"), null);
  assert.ok(paymentDate("2026-12-07T01:02:00Z"));
  assert.equal(customerStatus.REVIEW_REQUIRED, "ការទូទាត់កំពុងរង់ចាំការពិនិត្យ");
});

test("customer history filters currency and status without altering saved amounts or dates", async () => {
  const { filterCustomerPayments, paymentDate } = await import("../lib/customer-payment.ts");
  const usd = { currency: "USD", status: "PAID", amount: "0.10", paid_at: null };
  const khr = { currency: "KHR", status: "PENDING", amount: "100", paid_at: null };
  assert.deepEqual(filterCustomerPayments([usd, khr], "USD", "PAID"), [usd]);
  assert.deepEqual(filterCustomerPayments([usd, khr], "KHR", "PAID"), []);
  assert.deepEqual(filterCustomerPayments([usd, khr], "", "PENDING"), [khr]);
  assert.equal(usd.amount, "0.10");
  assert.equal(paymentDate(usd.paid_at), null);
});

test("admin product form sends independent decimal strings and permits only local WebP URLs", async () => {
  const { productBody, localProductImage } = await import("../lib/admin-products.ts");
  const draft = { name: " Filter Coffee ", description: " House brew ", USD: "0.01", KHR: "100", is_active: true };
  assert.deepEqual(productBody(draft), {
    name: "Filter Coffee", description: "House brew", is_active: true, prices: { USD: "0.01", KHR: "100" },
  });
  assert.equal(productBody(draft, "USD").price, "0.01");
  assert.throws(() => productBody({ ...draft, KHR: "100.01" }));
  assert.throws(() => productBody({ ...draft, USD: "0.001" }));
  const safe = "/uploads/products/" + "a".repeat(32) + ".webp";
  assert.equal(localProductImage(safe), safe);
  assert.equal(localProductImage("https://example.invalid" + safe), null);
  assert.equal(localProductImage("/uploads/products/../secret.webp"), null);
  assert.equal(localProductImage(safe + "?token=example"), null);
});

test("currency typography preserves both fractional USD and grouped whole riel", () => {
  assert.equal(money("0.01", "USD"), "$0.01");
  assert.equal(money("0.10", "USD"), "$0.10");
  assert.equal(money("100", "KHR"), "៛100");
  assert.equal(money("10000.00", "KHR"), "៛10,000");
});

test("admin writes allow the matching browser origin and reject cross-origin requests", async () => {
  const { allowsAdminOrigin } = await import("../lib/admin-origin.ts");
  assert.equal(allowsAdminOrigin("http://localhost:3000", "localhost:3000"), true);
  assert.equal(allowsAdminOrigin("http://127.0.0.1:3000", "127.0.0.1:3000"), true);
  assert.equal(allowsAdminOrigin("http://localhost:3000", "127.0.0.1:3000"), false);
  assert.equal(allowsAdminOrigin("http://localhost:3001", "localhost:3001"), false);
  assert.equal(allowsAdminOrigin("https://untrusted.example", "localhost:3000"), false);
  assert.equal(allowsAdminOrigin(null, "localhost:3000"), false);
  assert.equal(allowsAdminOrigin("https://coffee.example.com", "internal:3000", "https://coffee.example.com"), true);
  assert.equal(allowsAdminOrigin("http://coffee.example.com", "internal:3000", "https://coffee.example.com"), false);
});

test("Stripe checkout binds the demo flow to a same-origin order and sends no amount", async (t) => {
  const { stripePayments, verifiedStripe } = await import("../lib/stripe-api.ts");
  t.mock.method(globalThis, "fetch", async (path, options) => {
    assert.equal(path, "/api/v1/orders/order%2Fid/payments/stripe");
    assert.equal(options.credentials, "same-origin");
    assert.equal(options.cache, "no-store");
    assert.deepEqual(JSON.parse(options.body), { flow: "elements", save_card: true });
    return Response.json({ status: "PENDING", mode: "sandbox", transaction_validated: false });
  });
  assert.equal(verifiedStripe(await stripePayments.start("order/id", "elements", true)), false);
  assert.equal(verifiedStripe({ status: "PAID", mode: "sandbox", transaction_validated: false }), false);
  assert.equal(verifiedStripe({ status: "PAID", mode: "real", transaction_validated: true }), false);
  assert.equal(verifiedStripe({ status: "PAID", mode: "sandbox", transaction_validated: true }), true);
});

test("Stripe receipts distinguish partial and full refunds from the original paid amount", async () => {
  const { stripeRefundLabel } = await import("../lib/stripe-api.ts");
  assert.equal(stripeRefundLabel({ amount: "1.00", refunded_minor: 0 }), null);
  assert.match(stripeRefundLabel({ amount: "1.00", refunded_minor: 25 }), /Partially refunded/);
  assert.match(stripeRefundLabel({ amount: "1.00", refunded_minor: 100 }), /Fully refunded/);
});

test("cart replacement requires explicit currency consent and Stripe orders stay separate", async () => {
  const { addCartProduct } = await import("../lib/cart-rules.ts");
  const coffee = {id: 1, currency: "USD", payment_provider: "BAKONG"};
  const stripe = {id: 2, currency: "USD", payment_provider: "STRIPE"};
  const khr = {id: 3, currency: "KHR", payment_provider: "BAKONG"};
  const cart = {currency: "USD", items: [{product_id: 1, quantity: 19}]};
  assert.equal(addCartProduct(cart, stripe, 1, [coffee, stripe], false).error, "provider");
  assert.equal(addCartProduct(cart, khr, 1, [khr], false).error, "currency");
  assert.equal(addCartProduct(cart, khr, 1, [khr], true).cart.currency, "KHR");
  assert.equal(addCartProduct(cart, coffee, 2, [coffee], false).cart.items[0].quantity, 20);
  assert.equal(cart.items[0].quantity, 19);
});
