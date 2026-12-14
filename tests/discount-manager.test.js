import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const worker=await readFile(new URL("../src/index.js",import.meta.url),"utf8");
const admin=await readFile(new URL("../public/admin/discounts.js",import.meta.url),"utf8");
const html=await readFile(new URL("../public/admin/index.html",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/0006_store_management_foundation.sql",import.meta.url),"utf8");
test("discount manager uses the existing additive discount and redemption schema",()=>{
 assert.match(migration,/CREATE TABLE IF NOT EXISTS discounts/);
 assert.match(migration,/CREATE TABLE IF NOT EXISTS discount_redemptions/);
 assert.match(migration,/discount_type TEXT NOT NULL CHECK \(discount_type IN \('percentage','fixed_amount','bundle'\)\)/);
});
test("discount endpoints enforce read and manage permissions and audit changes",()=>{
 assert.match(worker,/\/api\/admin\/discounts/);
 assert.match(worker,/hasPermission\(admin,"discounts\.read"\)/);
 assert.match(worker,/hasPermission\(admin,"discounts\.manage"\)/);
 assert.match(worker,/discount\.created/);
 assert.match(worker,/discount\.updated/);
});
test("discount manager validates codes, schedules, usage limits and uniqueness",()=>{
 assert.match(worker,/usage_limit cannot be lower than already recorded uses/);
 assert.match(worker,/End date must be after start date/);
 assert.match(worker,/discount code must be 3-40 letters/);
 assert.match(worker,/discounts SET/);
});
test("discount UI warns checkout integration is separate and preserves Christmas checkout rules",()=>{
 assert.match(html,/data-nav="discounts"/);
 assert.match(html,/id="discountForm"/);
 assert.match(admin,/do not change customer checkout prices yet/);
 assert.match(admin,/\/api\/admin\/discounts/);
 assert.match(worker,/Apply Christmas bundle pricing on the server/);
});
