import {api, configuration, get, money} from "./api.js";

let products = [];
let revision = 0;
const quantities = new Map();
const currency = get("currency");
const submit = get("submit");
const config = await configuration().catch((error) => {
  get("message").textContent = error.message;
  return {configured: false};
});

function summary() {
  let cents = 0n;
  get("summary").replaceChildren();
  for (const product of products) {
    const quantity = quantities.get(product.id) || 0;
    if (!quantity) continue;
    const line = document.createElement("li");
    line.textContent = `${quantity} × ${product.name}`;
    get("summary").append(line);
    const [whole, fraction = ""] = product.price.split(".");
    cents += (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"))) * BigInt(quantity);
  }
  get("total").textContent = currency.value === "USD"
    ? money(`${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`, "USD")
    : money(cents / 100n, "KHR");
  submit.disabled = !config.configured || cents === 0n;
}

async function load(selectedProductId) {
  const current = ++revision;
  quantities.clear();
  products = [];
  get("products").replaceChildren();
  summary();
  try {
    const catalog = await api(`/api/v1/products?currency=${currency.value}`);
    if (current !== revision) return;
    products = catalog.filter((product) => product.payment_provider !== "STRIPE");
    for (const product of products) {
      const article = document.createElement("article");
      const name = document.createElement("h2");
      name.textContent = product.name;
      const details = document.createElement("p");
      details.textContent = `${product.description} · ${money(product.price, product.currency)}`;
      const label = document.createElement("label");
      label.textContent = "ចំនួន ";
      const input = document.createElement("input");
      const selected = product.id === selectedProductId;
      Object.assign(input, {type: "number", min: "0", max: "20", value: selected ? "1" : "0"});
      if (selected) quantities.set(product.id, 1);
      input.addEventListener("input", () => {
        quantities.set(product.id, input.validity.valid ? Number(input.value) : 0);
        summary();
      });
      label.append(input);
      article.append(name, details, label);
      get("products").append(article);
    }
    summary();
  } catch (error) {
    get("message").textContent = error.message;
  }
}

async function loadTestOption(code) {
  try {
    const catalog = await api(`/api/v1/products?currency=${code}`);
    const product = catalog.find((entry) => entry.name === "KHQR Test Payment");
    if (!product) return;
    const option = document.createElement("button");
    option.type = "button";
    option.textContent = `Pay ${money(product.price, code)} ${code}`;
    option.addEventListener("click", () => {
      currency.value = code;
      load(product.id);
    });
    get("test-options").append(option);
  } catch (error) {
    get("message").textContent = error.message;
  }
}

currency.addEventListener("change", () => load());
submit.addEventListener("click", async () => {
  submit.disabled = true;
  try {
    const items = Array.from(quantities, ([product_id, quantity]) => ({product_id, quantity}))
      .filter((item) => item.quantity > 0);
    const order = await api("/api/v1/orders", {
      method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({currency: currency.value, items}),
    });
    location.assign(`/checkout/${order.id}`);
  } catch (error) {
    get("message").textContent = error.message;
    summary();
  }
});
if (config.default_currency) currency.value = config.default_currency;
await Promise.all([load(), ...["USD", "KHR"].map(loadTestOption)]);
