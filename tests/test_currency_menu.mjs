import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";

class Element {
  children = [];
  listeners = new Map();
  value = "USD";
  append(...children) { this.children.push(...children); }
  replaceChildren() { this.children = []; }
  addEventListener(name, callback) { this.listeners.set(name, callback); }
}

test("currency shortcuts use catalog prices and submit only the selected product and quantity", async () => {
  const elements = new Map();
  const catalog = {
    USD: [{ id: 7, name: "KHQR Test Payment", description: "Demo", currency: "USD", price: "0.01" }],
    KHR: [{ id: 8, name: "KHQR Test Payment", description: "Demo", currency: "KHR", price: "100.00" }],
  };
  globalThis.document = {
    createElement: () => new Element(),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, new Element());
      return elements.get(id);
    },
  };
  const checkouts = [];
  globalThis.location = { assign: (url) => checkouts.push(url) };
  const submitted = [];
  globalThis.fetch = async (path, options) => {
    if (path === "/health/bakong") {
      return Response.json({ configured: true, default_currency: "USD", mode: "mock" });
    }
    if (path.startsWith("/api/v1/products?currency=")) {
      return Response.json(catalog[path.split("=").at(-1)]);
    }
    assert.equal(path, "/api/v1/orders");
    submitted.push(JSON.parse(options.body));
    return Response.json({ id: "order-" + submitted.length });
  };
  const moduleURL = (source) => "data:text/javascript;base64," + Buffer.from(source).toString("base64");
  const source = (file) => readFile(new URL("../app/static/js/" + file, import.meta.url), "utf8");
  const apiModule = moduleURL(await source("api.js"));
  const menuModule = (await source("menu.js")).replace('"./api.js"', JSON.stringify(apiModule));
  await import(moduleURL(menuModule));
  const options = elements.get("test-options").children;
  for (const [currency, title, total, productId] of [
    ["USD", "Pay $0.01 USD", "$0.01", 7],
    ["KHR", "Pay ៛100 KHR", "៛100", 8],
  ]) {
    options.find((option) => option.textContent === title).listeners.get("click")();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(elements.get("currency").value, currency);
    assert.equal(elements.get("total").textContent, total);
    await elements.get("submit").listeners.get("click")();
    assert.deepEqual(submitted.at(-1), { currency, items: [{ product_id: productId, quantity: 1 }] });
  }
  assert.deepEqual(checkouts, ["/checkout/order-1", "/checkout/order-2"]);
});
