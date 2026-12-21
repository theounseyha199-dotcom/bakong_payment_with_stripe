import {api, configuration, get, money} from "./api.js";

const verify = get("verify");
let payment;
let next = 0;
let timer;
let interval;
let deadline;
let config;
let imageFailed = false;

function display() {
  const seconds = Math.max(0, Math.ceil((Date.parse(payment.expires_at) - Date.now()) / 1000));
  const active = payment.status === "PENDING" && seconds > 0;
  get("qr").hidden = imageFailed || !active || !config.configured || payment.mode !== config.mode;
  get("ticket").hidden = get("qr").hidden;
  get("merchant").hidden = get("amount").hidden = !get("qr").hidden;
  get("status").textContent = payment.status === "PENDING" && !seconds ? "EXPIRED" : payment.status;
  get("countdown").textContent = active ? `ពេលនៅសល់ ${seconds} វិនាទី` : "";
  verify.hidden = !["PENDING", "EXPIRED"].includes(payment.status) || !config.configured || payment.mode !== config.mode;
  if (!active) clearTimeout(timer);
  if (payment.status === "PAID") {
    get("title").textContent = "ការទូទាត់បានជោគជ័យ";
    get("home").hidden = false;
  } else if (!seconds && ["EXPIRED", "PENDING"].includes(payment.status)) {
    get("title").textContent = "ពេលទូទាត់បានផុតកំណត់";
  }
  if (payment.review_reason) get("message").textContent = payment.review_reason;
}

function schedule(delay) {
  if (Date.now() + delay >= deadline || !["PENDING"].includes(payment.status)) return;
  timer = setTimeout(check, delay);
}

async function check() {
  clearTimeout(timer);
  if (verify.disabled || verify.hidden) return;
  if (Date.now() < next) {
    get("message").textContent = `សូមរង់ចាំ ${Math.ceil((next - Date.now()) / 1000)} វិនាទី រួចសាកល្បងម្ដងទៀត។`;
    schedule(next - Date.now());
    return;
  }
  verify.disabled = true;
  next = Date.now() + config.verify_interval * 1000;
  try {
    payment = await api(`/api/v1/payments/${payment.payment_id}/verify`, {method: "POST"});
    get("message").textContent = "";
    interval = config.verify_interval * 1000;
  } catch (error) {
    get("message").textContent = error.message;
    interval = Math.max(Math.min(interval * 2, 60000), error.retryAfter * 1000);
    next = Math.max(next, Date.now() + interval);
  } finally {
    verify.disabled = false;
    display();
    if (!get("qr").hidden) schedule(Math.max(interval, next - Date.now()));
  }
}

try {
  config = await configuration();
  const id = encodeURIComponent(location.pathname.split("/").pop());
  const endpoint = `/api/v1/orders/${id}`;
  const [order, existingPayment] = await Promise.all([
    api(endpoint),
    api(endpoint + "/payment"),
  ]);
  payment = existingPayment;
  const products = await api(`/api/v1/products?currency=${order.currency}`).catch(() => []);
  const names = new Map(products.map((product) => [product.id, product.name]));
  for (const item of order.items) {
    const line = document.createElement("li");
    line.textContent = `${item.quantity} × ${names.get(item.product_id) ?? `#${item.product_id}`} · ${money(item.unit_price, order.currency)}`;
    get("order-items").append(line);
  }
  if (!payment) payment = await api(endpoint + "/payments/khqr", {method: "POST"});
  get("mode").textContent = payment.mode === "mock" ? "MOCK PAYMENT" : "";
  get("merchant").textContent = config.merchant;
  get("receiver").textContent = `គណនីទទួលប្រាក់ ${payment.receiver_account}`;
  get("amount").textContent = `${money(payment.amount, payment.currency)} ${payment.currency}`;
  get("reference").textContent = payment.payment_reference;
  get("payee").textContent = config.merchant;
  get("total").textContent = money(payment.amount, payment.currency).replace(/\.00$/, "").replace(/^([៛$])/, "$1 ");
  get("symbol").textContent = payment.currency === "USD" ? "$" : "៛";
  const image = get("qr");
  image.addEventListener("error", () => {
    imageFailed = true;
    get("message").textContent = "មិនអាចបង្ហាញ KHQR បាន។ សូមពិនិត្យ configuration ឬបើកទំព័រឡើងវិញ។";
    display();
  });
  if (payment.status === "PENDING" && config.configured && payment.mode === config.mode) image.src = payment.qr_image_url;
  interval = config.verify_interval * 1000;
  deadline = Math.min(Date.now() + config.poll_seconds * 1000, Date.parse(payment.expires_at));
  display();
  setInterval(display, 1000);
  if (!get("qr").hidden) schedule(interval);
  verify.addEventListener("click", check);
} catch (error) {
  get("message").textContent = error.message;
}
