import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const origin = "https://avidezuri.com";
function req(path, options = {}) {
  return new Request("https://avidezuri.com" + path, {
    method: options.method || "GET",
    headers: {
      ...(options.origin ? { origin: options.origin } : {}),
      ...(options.body !== undefined ? { "content-type": "application/json" } : {}),
      ...(options.headers || {})
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
}

function dbMock() {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        async first() {
          calls.push({ sql, args });
          if (sql.includes("UPDATE order_number_sequence")) return { sequence: 1 };
          if (sql.includes("FROM orders WHERE order_number")) return { id: 9, order_number: "ADZ001", status: "Pending", created_at: "2026-11-09", updated_at: "2026-11-09" };
          if (sql.includes("FROM order_status_history")) return { results: [{ new_status: "Pending", changed_at: "2026-11-09" }] };
          if (sql.includes("FROM products")) return { id: 1, name: "DE FLORA", active: 1, price_pkr: 1450 };
          if (sql.includes("FROM delivery_zones")) return { fee_pkr: 200 };
          if (sql.includes("INSERT INTO orders")) return { id: 9, order_number: "ADZ001", total_pkr: 1650, created_at: "2026-11-06" };
          return null;
        },
        async all() { return { results: sql.includes("FROM order_status_history") ? [{ new_status: "Pending", changed_at: "2026-11-09" }] : [] }; },
        async run() { return { success: true }; }
      };
    },
    async batch(statements) { calls.push({ batch: statements.length }); return []; }
  };
}

test("health endpoint returns service status and security headers", async () => {
  const response = await worker.fetch(req("/api/health"), {});
  assert.equal(response.status, 200);
  assert.equal((await response.json()).service, "avidezuri-api");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
});

test("untrusted origins are rejected", async () => {
  const response = await worker.fetch(req("/api/health", { origin: "https://untrusted.example" }), {});
  assert.equal(response.status, 403);
});

test("checkout rejects invalid origin and content type", async () => {
  const db = dbMock();
  const wrongOrigin = await worker.fetch(req("/api/orders", { method: "POST", origin: "https://untrusted.example", body: {} }), { DB: db });
  assert.equal(wrongOrigin.status, 403);
  const wrongType = await worker.fetch(req("/api/orders", { method: "POST", origin, headers: { "content-type": "text/plain" }, body: {} }), { DB: db });
  assert.equal(wrongType.status, 415);
});

test("checkout rejects missing customer details before querying D1", async () => {
  const db = dbMock();
  const response = await worker.fetch(req("/api/orders", { method: "POST", origin, body: { items: [] } }), { DB: db });
  assert.equal(response.status, 400);
  assert.equal(db.calls.length, 0);
});

test("checkout rejects invalid size and quantity", async () => {
  const db = dbMock();
  const response = await worker.fetch(req("/api/orders", {
    method: "POST", origin,
    body: { customer_name: "Test", phone: "03001234567", area: "Saddar", address: "Test address", items: [{ slug: "de-flora", size_ml: 500, quantity: 1 }] }
  }), { DB: db });
  assert.equal(response.status, 400);
  assert.equal(db.calls.length, 0);
});

test("valid checkout uses D1 prices and delivery fee for its total", async () => {
  const db = dbMock();
  const response = await worker.fetch(req("/api/orders", {
    method: "POST", origin,
    body: { customer_name: "Test", phone: "03001234567", area: "Saddar", address: "Test address", items: [{ slug: "de-flora", size_ml: 30, quantity: 1 }] }
  }), { DB: db });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.order.subtotal_pkr, 1450);
  assert.equal(payload.order.delivery_fee_pkr, 200);
  assert.equal(payload.order.total_pkr, 1650);
  assert.equal(payload.order.order_number, "ADZ001");
  assert.ok(db.calls.some(call => call.sql?.includes("UPDATE order_number_sequence")));
  assert.equal(db.calls.at(-1).batch, 2);
});

test("existing migration keeps core order and catalogue tables", async () => {
  const fs = await import("node:fs/promises");
  const sql = await fs.readFile(new URL("../migrations/0001_order_management.sql", import.meta.url), "utf8");
  for (const name of ["products", "product_prices", "delivery_zones", "orders", "order_items", "order_status_history"]) {
    assert.ok(sql.includes("CREATE TABLE IF NOT EXISTS " + name));
  }
});

test("public order tracking reveals status only and rejects malformed order numbers", async () => {
  const db = dbMock();
  const invalid = await worker.fetch(req("/api/track-order?number=not-an-order"), { DB: db });
  assert.equal(invalid.status, 400);
  const response = await worker.fetch(req("/api/track-order?number=adz001"), { DB: db });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.order.order_number, "ADZ001");
  assert.equal(payload.order.status, "Pending");
  assert.equal(payload.order.customer_name, undefined);
  assert.equal(payload.order.phone, undefined);
  assert.deepEqual(payload.history.map(entry => entry.status), ["Pending"]);
});


function promoDbMock({quantity=1,price=1450,promoAmount=500,category="budget"}={}) {
  const calls=[];
  return {
    calls,
    prepare(sql) {
      let args=[];
      return {
        sql,
        bind(...values){args=values;return this;},
        async first(){
          calls.push({sql,args});
          if(sql.includes("UPDATE order_number_sequence"))return {sequence:1};
          if(sql.includes("FROM products"))return {id:1,name:"DE FLORA",category,active:1,price_pkr:price};
          if(sql.includes("FROM discounts"))return {id:7,name:"Launch saving",code:"SAVE500",discount_type:"fixed_amount",configuration_json:JSON.stringify({amount_pkr:promoAmount}),starts_at:null,ends_at:null,minimum_subtotal_pkr:0,usage_limit:10,usage_count:0,is_active:1};
          if(sql.includes("FROM delivery_zones"))return {fee_pkr:200};
          if(sql.includes("INSERT INTO orders"))return {id:17,order_number:"ADZ001",total_pkr:0,created_at:"2026-12-14"};
          return null;
        },
        async all(){return {results:[]};},
        async run(){calls.push({run:sql,args});return {success:true,meta:{changes:1}};}
      };
    },
    async batch(statements){
      calls.push({batch:statements.length});
      calls.push(...statements.map(statement=>({sql:statement.sql})));
      return statements.map((_,index)=>({meta:{changes:1}}));
    }
  };
}

test("checkout applies a winning fixed promo and records exactly one redemption",async()=>{
  const db=promoDbMock({quantity:1,promoAmount:500});
  const response=await worker.fetch(req("/api/orders",{method:"POST",origin,body:{
    customer_name:"Promo test",phone:"03001234567",area:"Saddar",address:"Test address",
    promo_code:"save500",items:[{slug:"de-flora",size_ml:30,quantity:1}]
  }}),{DB:db});
  assert.equal(response.status,200);
  const payload=await response.json();
  assert.equal(payload.order.regular_subtotal_pkr,1450);
  assert.equal(payload.order.discount_pkr,500);
  assert.equal(payload.order.subtotal_pkr,950);
  assert.equal(payload.order.total_pkr,1150);
  assert.equal(payload.order.promo_applied,true);
  assert.ok(db.calls.some(call=>call.batch===4));
  assert.ok(db.calls.some(call=>call.sql?.includes("UPDATE discounts SET usage_count=usage_count+1")));
  assert.ok(db.calls.some(call=>call.sql?.includes("INSERT INTO discount_redemptions")));
});

test("checkout chooses larger Christmas bundle saving instead of stacking a smaller promo",async()=>{
  const db=promoDbMock({quantity:2,promoAmount:300});
  const response=await worker.fetch(req("/api/orders",{method:"POST",origin,body:{
    customer_name:"Bundle test",phone:"03001234567",area:"Saddar",address:"Test address",
    promo_code:"SAVE500",items:[{slug:"de-flora",size_ml:30,quantity:2}]
  }}),{DB:db});
  assert.equal(response.status,200);
  const payload=await response.json();
  assert.equal(payload.order.regular_subtotal_pkr,2900);
  assert.equal(payload.order.christmas_savings_pkr,400);
  assert.equal(payload.order.promo_savings_pkr,0);
  assert.equal(payload.order.discount_pkr,400);
  assert.equal(payload.order.subtotal_pkr,2500);
  assert.equal(payload.order.promo_applied,false);
  assert.match(payload.order.promo_not_applied_reason,/cannot be combined/);
  assert.ok(!db.calls.some(call=>call.sql?.includes("UPDATE discounts SET usage_count=usage_count+1")));
});
