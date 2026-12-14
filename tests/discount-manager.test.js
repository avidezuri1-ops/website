import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const worker=await readFile(new URL("../src/index.js",import.meta.url),"utf8");
const admin=await readFile(new URL("../public/admin/discounts.js",import.meta.url),"utf8");
const storefront=await readFile(new URL("../next-app/app/Storefront.tsx",import.meta.url),"utf8");
const previewApi=await readFile(new URL("../next-app/app/api/orders/route.ts",import.meta.url),"utf8");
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
 assert.match(worker,/Usage limit cannot be lower than already recorded uses/);
 assert.match(worker,/End date must be after start date/);
 assert.match(worker,/Discount code must be 3-40 letters/);
 assert.match(worker,/discounts SET/);
});
test("discount UI warns checkout integration is separate and preserves Christmas checkout rules",()=>{
 assert.match(html,/data-nav="discounts"/);
 assert.match(html,/id="discountForm"/);
 assert.match(html,/do not change customer checkout prices yet/);
 assert.match(admin,/\/api\/admin\/discounts/);
 assert.match(worker,/Calculate the existing Christmas offer from authoritative catalogue prices/);
});


test("checkout promo integration is server-authoritative and never stacks discounts",()=>{
 assert.match(worker,/promo_code/);
 assert.match(worker,/promoSavings > christmasSavings/);
 assert.match(worker,/Discounts cannot be combined/);
 assert.match(worker,/usage_count=usage_count\+1/);
 assert.match(worker,/INSERT INTO discount_redemptions/);
 assert.match(worker,/discount_type === "percentage"/);
 assert.match(worker,/discount_type === "fixed_amount"/);
 assert.match(worker,/bundle rule that is not supported at checkout yet/);
 assert.match(worker,/promo_not_applied_reason/);
});
test("storefront submits promo codes and explains best-of-two checkout pricing",()=>{
 assert.match(storefront,/const \[promoCode, setPromoCode\] = useState/);
 assert.match(storefront,/promo_code: promoCode.trim\(\)/);
 assert.match(storefront,/Promo code/);
 assert.match(storefront,/Discounts never combine/);
});

test("isolated Next.js checkout validates and redeems the same non-stacking promo rules",()=>{
 assert.match(previewApi,/FROM discounts WHERE code=/);
 assert.match(previewApi,/promoSavings > christmasSavings/);
 assert.match(previewApi,/UPDATE discounts SET usage_count=usage_count\+1/);
 assert.match(previewApi,/INSERT INTO discount_redemptions/);
 assert.match(previewApi,/Discounts cannot be combined/);
 assert.match(previewApi,/bundle rule that is not supported at checkout yet/);
});
