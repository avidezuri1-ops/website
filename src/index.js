const ALLOWED_ORIGINS = new Set(["https://avidezuri.com", "https://www.avidezuri.com", "https://admin.avidezuri.com"]);
function isTrustedAdminOrigin(origin, request) {
  if (!origin) return false;
  let parsed;
  try { parsed = new URL(origin); } catch { return false; }
  if (parsed.origin !== origin || parsed.origin !== new URL(request.url).origin) return false;
  return parsed.hostname === "admin.avidezuri.com" ||
    parsed.hostname === "feature-admin-preview.avidezuri1.workers.dev" ||
    /^(?:(?:fix|feature)-[a-z0-9-]+|[a-f0-9]{8})\.avidezuri\.com$/i.test(parsed.hostname) ||
    /^(?:(?:fix|feature)-[a-z0-9-]+|[a-f0-9]{8})-website\.avidezuri1\.workers\.dev$/i.test(parsed.hostname);
}
function isAllowedOrigin(origin, request) {
  return ALLOWED_ORIGINS.has(origin) || isTrustedAdminOrigin(origin, request);
}
const STATUSES = new Set(["Pending", "Confirmed", "Packed", "Shipped", "Delivered", "Cancelled"]);
const SIZES = new Set([30, 50, 100]);

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000"
};

function secureResponse(response) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

function json(data, status = 200, headers = {}) {
  const responseHeaders = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...headers
  });
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) responseHeaders.set(name, value);
  return new Response(JSON.stringify(data), { status, headers: responseHeaders });
}
function corsHeaders(origin, request) {
  if (!origin || !(ALLOWED_ORIGINS.has(origin) || isTrustedAdminOrigin(origin, request))) return {};
  return { "access-control-allow-origin": origin, "access-control-allow-methods": "GET,POST,PATCH,OPTIONS", "access-control-allow-headers": "content-type, x-csrf-token", "vary": "Origin" };
}
function fail(message, status = 400) { return json({ error: message }, status); }
function safeText(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function slugify(value) {
  return String(value).toLowerCase().replace(/[\u2019']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
async function orderNumber(env) {
  const row = await env.DB.prepare(
    "UPDATE order_number_sequence SET next_value = next_value + 1 WHERE id = 1 RETURNING next_value - 1 AS sequence"
  ).first();
  if (!row || !Number.isSafeInteger(Number(row.sequence)) || Number(row.sequence) < 1) {
    throw new Error("Order number sequence is not initialized.");
  }
  return "ADZ" + String(row.sequence).padStart(3, "0");
}
function b64url(input) {
  const s = input.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(s + "=".repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
}
function encode64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replaceAll("+", "-").replaceAll("/", "_");
}
function cookieValue(request, name) {
  const cookie = request.headers.get("cookie") || "";
  const part = cookie.split(";").map(x => x.trim()).find(x => x.startsWith(name + "="));
  return part ? part.slice(name.length + 1) : "";
}
async function sessionKey(env) {
  if (!env.ADMIN_SESSION_SECRET || env.ADMIN_SESSION_SECRET.length < 32) return null;
  return crypto.subtle.importKey("raw", new TextEncoder().encode(env.ADMIN_SESSION_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

const ROLE_PERMISSIONS = {
  super_admin: ["orders.read","orders.update","customers.read","products.read","products.manage","inventory.read","inventory.manage","discounts.read","discounts.manage","reports.read","admins.manage","settings.manage","audit.read"],
  order_manager: ["orders.read","orders.update","customers.read"],
  product_manager: ["products.read","products.manage"],
  inventory_manager: ["inventory.read","inventory.manage"],
  analyst: ["reports.read"]
};
const SUPER_ONLY = new Set(["admins.manage","settings.manage","audit.read"]);
function randomToken(bytes=32) { return encode64url(crypto.getRandomValues(new Uint8Array(bytes))); }
async function passwordHash(password, salt, iterations=100000) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations,hash:"SHA-256"}, material, 256);
  return new Uint8Array(bits);
}
function constantEqual(a,b) {
  if (a.length !== b.length) return false;
  let diff=0; for(let i=0;i<a.length;i++) diff |= a[i]^b[i];
  return diff===0;
}
async function verifyPassword(password,user) {
  try {
    const actual=await passwordHash(password,b64url(user.password_salt),Number(user.password_iterations)||100000);
    return constantEqual(actual,b64url(user.password_hash));
  } catch { return false; }
}
async function bootstrapSuperAdmin(env) {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) return null;
  const count=await env.DB.prepare("SELECT COUNT(*) AS total FROM admin_users").first();
  if (Number(count?.total)>0) return null;
  const email=String(env.ADMIN_EMAIL).trim().toLowerCase();
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const iterations=100000;
  const hash=await passwordHash(env.ADMIN_PASSWORD,salt,iterations);
  await env.DB.prepare("INSERT OR IGNORE INTO admin_users (email,display_name,password_hash,password_salt,password_iterations,role,is_active,must_change_password) VALUES (?,?,?,?,?,'super_admin',1,0)")
    .bind(email,email.split("@")[0],encode64url(hash),encode64url(salt),iterations).run();
  return await env.DB.prepare("SELECT * FROM admin_users WHERE email=?").bind(email).first();
}
async function makeSession(admin, env) {
  const key=await sessionKey(env);
  if(!key) throw new Error("Admin session secret is not configured.");
  const csrf=randomToken(24);
  const payload=encode64url(new TextEncoder().encode(JSON.stringify({id:admin.id,email:admin.email,sv:admin.session_version,csrf,exp:Math.floor(Date.now()/1000)+8*60*60})));
  const signature=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload));
  return {token:payload+"."+encode64url(new Uint8Array(signature)),csrf};
}
async function verifySession(request,env) {
  const parts=cookieValue(request,"avz_admin_session").split(".");
  if(parts.length!==2) return null;
  try {
    const key=await sessionKey(env);
    if(!key || !await crypto.subtle.verify("HMAC",key,b64url(parts[1]),new TextEncoder().encode(parts[0]))) return null;
    const payload=JSON.parse(new TextDecoder().decode(b64url(parts[0])));
    if(!Number.isInteger(payload.id)||!Number.isFinite(payload.exp)||payload.exp<=Math.floor(Date.now()/1000)||typeof payload.csrf!=="string") return null;
    const admin=await env.DB.prepare("SELECT id,email,display_name,role,is_active,must_change_password,session_version FROM admin_users WHERE id=?").bind(payload.id).first();
    if(!admin || admin.is_active!==1 || Number(admin.session_version)!==Number(payload.sv)) return null;
    const overrides=await env.DB.prepare("SELECT permission,allowed FROM admin_permission_overrides WHERE admin_id=?").bind(admin.id).all();
    const permissions=new Set(ROLE_PERMISSIONS[admin.role]||[]);
    for(const row of overrides.results||[]) {
      if(SUPER_ONLY.has(row.permission) && admin.role!=="super_admin") continue;
      if(row.allowed===1) permissions.add(row.permission); else permissions.delete(row.permission);
    }
    return {...admin,csrf:payload.csrf,permissions:[...permissions]};
  } catch { return null; }
}
async function adminAuth(request,env,url) {
  if(url.pathname==="/api/admin/login" && request.method==="POST") {
    if(!isTrustedAdminOrigin(request.headers.get("origin"),request)) return fail("Login must be submitted from the admin site.",403);
    if(!env.DB || !env.ADMIN_SESSION_SECRET || env.ADMIN_SESSION_SECRET.length<32) return fail("Admin login is not configured yet.",503);
    let body; try{body=await request.json()}catch{return fail("Invalid login details.");}
    const email=safeText(body.email,254).toLowerCase(), password=typeof body.password==="string"?body.password:"";
    if(!email || !password || password.length>1024) return fail("Incorrect email or password.",401);
    const now=Math.floor(Date.now()/1000);
    const attempt=await env.DB.prepare("SELECT attempts,window_started_at,locked_until FROM admin_login_attempts WHERE email_key=?").bind(email).first();
    if(attempt && Number(attempt.locked_until)>now) return fail("Too many sign-in attempts. Try again later.",429);
    let admin=await env.DB.prepare("SELECT * FROM admin_users WHERE email=?").bind(email).first();
    if(!admin) {
      const total=await env.DB.prepare("SELECT COUNT(*) AS total FROM admin_users").first();
      if(Number(total?.total)===0 && email===String(env.ADMIN_EMAIL||"").toLowerCase()) {
        await bootstrapSuperAdmin(env);
        admin=await env.DB.prepare("SELECT * FROM admin_users WHERE email=?").bind(email).first();
      }
    }
    if(!admin || admin.is_active!==1 || !await verifyPassword(password,admin)) {
      const within=attempt && now-Number(attempt.window_started_at)<900;
      const attempts=within?Number(attempt.attempts)+1:1;
      await env.DB.prepare("INSERT INTO admin_login_attempts (email_key,attempts,window_started_at,locked_until) VALUES (?,?,?,?) ON CONFLICT(email_key) DO UPDATE SET attempts=excluded.attempts,window_started_at=excluded.window_started_at,locked_until=excluded.locked_until")
        .bind(email,attempts,within?Number(attempt.window_started_at):now,attempts>=5?now+900:0).run();
      return fail(attempts>=5?"Too many sign-in attempts. Try again in 15 minutes.":"Incorrect email or password.",attempts>=5?429:401);
    }
    await env.DB.prepare("DELETE FROM admin_login_attempts WHERE email_key=?").bind(email).run();
    await env.DB.prepare("UPDATE admin_users SET last_login_at=CURRENT_TIMESTAMP WHERE id=?").bind(admin.id).run();
    const session=await makeSession(admin,env);
    const overrides=await env.DB.prepare("SELECT permission,allowed FROM admin_permission_overrides WHERE admin_id=?").bind(admin.id).all();
    const permissionSet=new Set(ROLE_PERMISSIONS[admin.role]||[]);
    for(const row of overrides.results||[]){if(SUPER_ONLY.has(row.permission)&&admin.role!=="super_admin")continue;if(row.allowed===1)permissionSet.add(row.permission);else permissionSet.delete(row.permission);}
    const permissions=[...permissionSet];
    return json({ok:true,email:admin.email,display_name:admin.display_name,role:admin.role,permissions,must_change_password:admin.must_change_password===1,csrf:session.csrf},200,{"set-cookie":"avz_admin_session="+session.token+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800"});
  }
  if(url.pathname==="/api/admin/logout" && request.method==="POST") {
    if(!isTrustedAdminOrigin(request.headers.get("origin"),request)) return fail("Logout must be submitted from the admin site.",403);
    const admin=await verifySession(request,env);
    if(admin && request.headers.get("x-csrf-token")!==admin.csrf) return fail("Security token expired. Refresh and try again.",403);
    return json({ok:true},200,{"set-cookie":"avz_admin_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"});
  }
  if(url.pathname==="/api/admin/session" && request.method==="GET") {
    const admin=await verifySession(request,env);
    return admin?json({authenticated:true,email:admin.email,display_name:admin.display_name,role:admin.role,permissions:admin.permissions,must_change_password:admin.must_change_password===1,csrf:admin.csrf}):fail("Authentication required.",401);
  }
  return null;
}

async function createOrder(request, env) {
  let rawBody;
  try { rawBody = await request.text(); } catch { return fail("Could not read order details."); }
  if (new TextEncoder().encode(rawBody).byteLength > 32768) return fail("Order request is too large.", 413);
  let body;
  try { body = JSON.parse(rawBody); } catch { return fail("Invalid JSON body."); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("Invalid order details.");
  const customerName = safeText(body.customer_name, 100);
  const phone = safeText(body.phone, 30);
  const city = safeText(body.city || "Karachi", 80);
  const area = safeText(body.area, 100);
  const address = safeText(body.address, 500);
  const notes = safeText(body.notes, 500);
  const promoCode = safeText(body.promo_code, 40).toUpperCase();
  if (!customerName || !phone || phone.replace(/\D/g, "").length < 7 || !area || !address) return fail("Please provide a name, valid phone, delivery area and address.");
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) return fail("Order must contain between 1 and 30 item lines.");
  if (promoCode && !/^[A-Z0-9_-]{3,40}$/.test(promoCode)) return fail("Enter a valid promo code.");
  const normalized = [];
  for (const item of body.items) {
    const slug = safeText(item.slug, 100);
    const size = Number(item.size_ml);
    const quantity = Number(item.quantity);
    if (!slug || !SIZES.has(size) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) return fail("One or more order items are invalid.");
    const row = await env.DB.prepare(
      "SELECT p.id, p.name, p.category, p.active, pp.price_pkr FROM products p JOIN product_prices pp ON pp.product_id=p.id WHERE p.slug=? AND pp.size_ml=?"
    ).bind(slug, size).first();
    if (!row || row.active !== 1) return fail("A selected perfume is unavailable. Please refresh the catalogue.", 409);
    normalized.push({ product_id: row.id, product_name: row.name, category: row.category, size_ml: size, unit_price_pkr: Number(row.price_pkr), quantity, line_total_pkr: Number(row.price_pkr) * quantity });
  }

  // Calculate the existing Christmas offer from authoritative catalogue prices.
  const regularSubtotal = normalized.reduce((sum, item) => sum + item.line_total_pkr, 0);
  const christmasEnd = new Date("2026-12-25T00:00:00+05:00").getTime();
  let christmasSavings = 0;
  if (Date.now() < christmasEnd) {
    const groups = new Map();
    for (const item of normalized) {
      if ((item.size_ml !== 30 && item.size_ml !== 50) ||
          (item.category !== "budget" && item.category !== "exclusive")) continue;
      const key = item.category + "-" + item.size_ml;
      const group = groups.get(key) || {
        category: item.category, size_ml: item.size_ml, count: 0,
        regular_unit_pkr: item.unit_price_pkr,
        deal_pair_pkr: item.size_ml === 30
          ? (item.category === "budget" ? 2500 : 3000)
          : (item.category === "budget" ? 3000 : 4500)
      };
      group.count += item.quantity;
      groups.set(key, group);
    }
    for (const group of groups.values()) {
      const pairs = Math.floor(group.count / 2);
      if (pairs) christmasSavings += pairs * (group.regular_unit_pkr * 2 - group.deal_pair_pkr);
    }
  }

  // A promo code never stacks with Christmas pricing. Only the larger saving wins.
  let promo = null;
  let promoSavings = 0;
  if (promoCode) {
    promo = await env.DB.prepare(
      "SELECT id,name,code,discount_type,configuration_json,starts_at,ends_at,minimum_subtotal_pkr,usage_limit,usage_count,is_active FROM discounts WHERE code=? COLLATE NOCASE LIMIT 1"
    ).bind(promoCode).first();
    if (!promo || Number(promo.is_active) !== 1) return fail("This promo code is not available.", 422);
    const now = Date.now();
    const startsAt = promo.starts_at ? new Date(promo.starts_at).getTime() : null;
    const endsAt = promo.ends_at ? new Date(promo.ends_at).getTime() : null;
    if ((startsAt !== null && (!Number.isFinite(startsAt) || now < startsAt)) ||
        (endsAt !== null && (!Number.isFinite(endsAt) || now >= endsAt))) return fail("This promo code is not currently valid.", 422);
    if (promo.usage_limit !== null && promo.usage_limit !== undefined && Number(promo.usage_count) >= Number(promo.usage_limit)) return fail("This promo code has reached its usage limit.", 422);
    if (regularSubtotal < Number(promo.minimum_subtotal_pkr || 0)) return fail("Your order does not meet this promo code's minimum spend.", 422);
    let configuration;
    try { configuration = JSON.parse(promo.configuration_json || "{}"); } catch { return fail("This promo code is not configured correctly.", 422); }
    if (promo.discount_type === "percentage") {
      const percentage = Number(configuration.value);
      if (!Number.isFinite(percentage) || percentage <= 0 || percentage > 100) return fail("This promo code is not configured correctly.", 422);
      promoSavings = Math.min(regularSubtotal, Math.floor(regularSubtotal * percentage / 100));
    } else if (promo.discount_type === "fixed_amount") {
      const amount = Number(configuration.amount_pkr);
      if (!Number.isSafeInteger(amount) || amount < 1) return fail("This promo code is not configured correctly.", 422);
      promoSavings = Math.min(regularSubtotal, amount);
    } else {
      return fail("This promo code uses a bundle rule that is not supported at checkout yet. Please contact Avidezuri.", 422);
    }
    if (promoSavings < 1) return fail("This promo code does not reduce this order.", 422);
  }

  const promoWins = Boolean(promo && promoSavings > christmasSavings);
  const appliedDiscountPkr = promoWins ? promoSavings : christmasSavings;
  const appliedDiscountLabel = promoWins ? promo.name : (christmasSavings > 0 ? "Christmas bundle offer" : "");
  if (promoWins) {
    // Allocate the order-level promotion across rows so persisted item totals still add up exactly.
    let remaining = promoSavings;
    const allocations = normalized.map((item, index) => {
      const exact = promoSavings * item.line_total_pkr / regularSubtotal;
      const base = Math.floor(exact);
      return { index, amount: base, remainder: exact - base };
    });
    let allocated = allocations.reduce((sum, item) => sum + item.amount, 0);
    allocations.sort((a, b) => b.remainder - a.remainder || a.index - b.index);
    for (let i = 0; allocated < remaining; i++, allocated++) allocations[i % allocations.length].amount++;
    for (const allocation of allocations) {
      normalized[allocation.index].line_total_pkr -= allocation.amount;
    }
  } else if (christmasSavings > 0) {
    // Keep the existing Christmas per-unit bundle prices and split eligible pairs consistently.
    const groups = new Map();
    for (const item of normalized) {
      if ((item.size_ml !== 30 && item.size_ml !== 50) ||
          (item.category !== "budget" && item.category !== "exclusive")) continue;
      const key = item.category + "-" + item.size_ml;
      const group = groups.get(key) || { category: item.category, size_ml: item.size_ml, count: 0, deal_pair_pkr: item.size_ml === 30 ? (item.category === "budget" ? 2500 : 3000) : (item.category === "budget" ? 3000 : 4500) };
      group.count += item.quantity;
      groups.set(key, group);
    }
    const discountedRows = [];
    for (const group of groups.values()) {
      let unitsRemaining = Math.floor(group.count / 2) * 2;
      const discountedUnitPrice = group.deal_pair_pkr / 2;
      for (const item of normalized) {
        if (item.category !== group.category || item.size_ml !== group.size_ml || unitsRemaining <= 0) continue;
        const discountedUnits = Math.min(item.quantity, unitsRemaining);
        const regularUnits = item.quantity - discountedUnits;
        if (discountedUnits === item.quantity) {
          item.unit_price_pkr = discountedUnitPrice;
          item.line_total_pkr = discountedUnits * discountedUnitPrice;
        } else if (discountedUnits > 0) {
          discountedRows.push({ ...item, unit_price_pkr: discountedUnitPrice, quantity: discountedUnits, line_total_pkr: discountedUnits * discountedUnitPrice });
          item.quantity = regularUnits;
          item.line_total_pkr = regularUnits * item.unit_price_pkr;
        }
        unitsRemaining -= discountedUnits;
      }
    }
    normalized.push(...discountedRows);
  }

  const subtotal = normalized.reduce((sum, item) => sum + item.line_total_pkr, 0);
  const zone = await env.DB.prepare("SELECT fee_pkr FROM delivery_zones WHERE city=? AND area=? AND active=1").bind(city, area).first();
  if (!zone) return fail("The selected delivery area is unavailable. Please contact Avidezuri.", 422);
  const total = subtotal + zone.fee_pkr;
  if (!Number.isSafeInteger(total) || total < 0 || total > 10000000) return fail("Order total is outside the allowed range.");
  let number;
  try { number = await orderNumber(env); } catch (error) {
    console.error("Order number sequence unavailable.");
    return fail("Orders are temporarily unavailable. Please try again shortly.", 503);
  }
  let inserted = null;
  try {
    inserted = await env.DB.prepare(
      "INSERT INTO orders (order_number,customer_name,phone,city,area,address,notes,subtotal_pkr,delivery_fee_pkr,total_pkr,payment_method,status) VALUES (?,?,?,?,?,?,?,?,?,?, 'COD','Pending') RETURNING id, order_number, total_pkr, created_at"
    ).bind(number, customerName, phone, city, area, address, notes || null, subtotal, zone.fee_pkr, total).first();
    const statements = [];
    if (promoWins) {
      statements.push(env.DB.prepare(
        "UPDATE discounts SET usage_count=usage_count+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND is_active=1 AND (usage_limit IS NULL OR usage_count<usage_limit)"
      ).bind(promo.id));
      statements.push(env.DB.prepare(
        "INSERT INTO discount_redemptions (discount_id,order_id,customer_id,amount_pkr) SELECT ?,?,NULL,? WHERE changes()=1"
      ).bind(promo.id, inserted.id, promoSavings));
    }
    for (const item of normalized) statements.push(env.DB.prepare(
      "INSERT INTO order_items (order_id,product_id,product_name,size_ml,unit_price_pkr,quantity,line_total_pkr) VALUES (?,?,?,?,?,?,?)"
    ).bind(inserted.id, item.product_id, item.product_name, item.size_ml, item.unit_price_pkr, item.quantity, item.line_total_pkr));
    statements.push(env.DB.prepare("INSERT INTO order_status_history (order_id,old_status,new_status,changed_by) VALUES (?,NULL,'Pending','checkout')").bind(inserted.id));
    const results = await env.DB.batch(statements);
    if (promoWins && Number(results?.[0]?.meta?.changes ?? 0) !== 1) {
      await env.DB.batch([
        env.DB.prepare("DELETE FROM order_items WHERE order_id=?").bind(inserted.id),
        env.DB.prepare("DELETE FROM order_status_history WHERE order_id=?").bind(inserted.id),
        env.DB.prepare("DELETE FROM orders WHERE id=?").bind(inserted.id)
      ]);
      return fail("This promo code was just used up. Please place your order again without it.", 409);
    }
    return json({ ok: true, order: {
      order_number: inserted.order_number, regular_subtotal_pkr: regularSubtotal,
      christmas_savings_pkr: christmasSavings, promo_savings_pkr: promoWins ? promoSavings : 0,
      discount_pkr: appliedDiscountPkr, discount_label: appliedDiscountLabel,
      promo_code: promoWins ? promo.code : null, promo_applied: promoWins,
      promo_not_applied_reason: promo && !promoWins ? "The Christmas offer gives you a larger or equal saving. Discounts cannot be combined." : null,
      subtotal_pkr: subtotal, delivery_fee_pkr: zone.fee_pkr, total_pkr: total,
      christmas_offer_applied: !promoWins && christmasSavings > 0,
      payment_method: "COD", created_at: inserted.created_at
    }, items: normalized });
  } catch (error) {
    if (inserted?.id) {
      try { await env.DB.prepare("DELETE FROM orders WHERE id=?").bind(inserted.id).run(); }
      catch (cleanupError) { console.error("Order cleanup failed for order id:", inserted.id); }
    }
    return fail("Could not save your order. Please try again or contact Avidezuri.", 500);
  }
}
async function writeAudit(env,actor,target,action,details={}) {
  await env.DB.prepare("INSERT INTO admin_audit_log (actor_admin_id,target_admin_id,action,details_json) VALUES (?,?,?,?)")
    .bind(actor.id,target||null,action,JSON.stringify(details)).run();
}
function hasPermission(admin,permission) { return admin.role==="super_admin" || admin.permissions.includes(permission); }
async function adminApi(request,env,url) {
  const admin=await verifySession(request,env);
  if(!admin) return fail("Authentication required.",401);
  if(["POST","PATCH","DELETE"].includes(request.method) && request.headers.get("x-csrf-token")!==admin.csrf) return fail("Security token expired. Refresh and try again.",403);
  if(admin.must_change_password && !["/api/admin/session","/api/admin/logout","/api/admin/password"].includes(url.pathname)) return fail("Change your temporary password before continuing.",403);
  if(request.method==="POST" && url.pathname==="/api/admin/password") {
    let body;try{body=await request.json()}catch{return fail("Invalid password request.");}
    const password=typeof body.password==="string"?body.password:"";
    if(password.length<12 || password.length>256) return fail("Password must be between 12 and 256 characters.");
    const salt=crypto.getRandomValues(new Uint8Array(16)),iterations=100000,hash=await passwordHash(password,salt,iterations);
    await env.DB.prepare("UPDATE admin_users SET password_hash=?,password_salt=?,password_iterations=?,must_change_password=0,session_version=session_version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .bind(encode64url(hash),encode64url(salt),iterations,admin.id).run();
    await writeAudit(env,admin,admin.id,"admin.password_changed");
    return json({ok:true},200,{"set-cookie":"avz_admin_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"});
  }
  if(request.method==="GET" && url.pathname==="/api/admin/analytics") {
    if(!hasPermission(admin,"reports.read")) return fail("You do not have permission to view sales analytics.",403);
    const start=safeText(url.searchParams.get("start"),10),end=safeText(url.searchParams.get("end"),10);
    const period=safeText(url.searchParams.get("period"),10)||"day";
    const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+"T00:00:00Z"));
    if(!validDate(start)||!validDate(end)||start>end) return fail("Choose a valid date range.");
    if(!["day","week","month"].includes(period)) return fail("Choose a valid chart interval.");
    const range="date(created_at) BETWEEN date(?) AND date(?)";
    const totals=await env.DB.prepare(
      "SELECT COUNT(*) AS total_orders, SUM(CASE WHEN status='Pending' THEN 1 ELSE 0 END) AS pending_orders, SUM(CASE WHEN status='Delivered' THEN 1 ELSE 0 END) AS delivered_orders, SUM(CASE WHEN status='Cancelled' THEN 1 ELSE 0 END) AS cancelled_orders, COALESCE(SUM(CASE WHEN status!='Cancelled' THEN total_pkr ELSE 0 END),0) AS revenue_pkr, COALESCE(SUM(CASE WHEN status='Delivered' THEN total_pkr ELSE 0 END),0) AS delivered_revenue_pkr FROM orders WHERE "+range
    ).bind(start,end).first();
    const dateFormat=period==="month"?"%Y-%m":period==="week"?"%Y-W%W":"%Y-%m-%d";
    const trend=await env.DB.prepare(
      "SELECT strftime(?,created_at) AS bucket, COUNT(*) AS orders, COALESCE(SUM(CASE WHEN status!='Cancelled' THEN total_pkr ELSE 0 END),0) AS revenue_pkr FROM orders WHERE "+range+" GROUP BY bucket ORDER BY bucket"
    ).bind(dateFormat,start,end).all();
    const products=await env.DB.prepare(
      "SELECT oi.product_name, oi.size_ml, SUM(oi.quantity) AS units_sold, SUM(oi.line_total_pkr) AS revenue_pkr FROM order_items oi INNER JOIN orders o ON o.id=oi.order_id WHERE o.status!='Cancelled' AND "+range.replaceAll("created_at","o.created_at")+" GROUP BY oi.product_name,oi.size_ml ORDER BY units_sold DESC,revenue_pkr DESC LIMIT 8"
    ).bind(start,end).all();
    return json({start,end,period,totals:totals||{},trend:trend.results||[],top_products:products.results||[]});
  }
  if(request.method==="GET" && url.pathname==="/api/admin/customers") {
    if(!hasPermission(admin,"customers.read")) return fail("You do not have permission to view customers.",403);
    const q=safeText(url.searchParams.get("q"),100);
    const limit=Math.min(Math.max(Number(url.searchParams.get("limit"))||100,1),200);
    const where=q?"WHERE customer_name LIKE ? OR phone LIKE ?":"";
    const values=q?["%"+q+"%","%"+q+"%",limit]:[limit];
    const result=await env.DB.prepare(
      "SELECT phone, MAX(customer_name) AS customer_name, COUNT(*) AS order_count, COALESCE(SUM(CASE WHEN status!='Cancelled' THEN total_pkr ELSE 0 END),0) AS lifetime_spend_pkr, MAX(created_at) AS last_order_at FROM orders "+where+" GROUP BY phone ORDER BY last_order_at DESC LIMIT ?"
    ).bind(...values).all();
    return json({customers:result.results||[]});
  }
  const customerMatch=url.pathname.match(/^\/api\/admin\/customers\/(.+)$/);
  if(request.method==="GET" && customerMatch) {
    if(!hasPermission(admin,"customers.read")) return fail("You do not have permission to view customers.",403);
    let phone;try{phone=decodeURIComponent(customerMatch[1]);}catch{return fail("Invalid customer phone.",400);}
    phone=safeText(phone,30);
    if(!phone || phone.replace(/\D/g,"").length<7) return fail("Invalid customer phone.",400);
    const [ordersResult,addressesResult]=await Promise.all([
      env.DB.prepare("SELECT id,order_number,customer_name,city,area,address,subtotal_pkr,delivery_fee_pkr,total_pkr,status,created_at FROM orders WHERE phone=? ORDER BY created_at DESC LIMIT 100").bind(phone).all(),
      env.DB.prepare("SELECT city,area,address,MAX(created_at) AS last_used,COUNT(*) AS uses FROM orders WHERE phone=? GROUP BY city,area,address ORDER BY last_used DESC LIMIT 30").bind(phone).all()
    ]);
    const orders=ordersResult.results||[];
    if(!orders.length) return fail("Customer not found.",404);
    const ids=orders.map(o=>Number(o.id));
    const items=[];
    for(const id of ids) {
      const rows=await env.DB.prepare("SELECT product_name,size_ml,quantity,line_total_pkr FROM order_items WHERE order_id=? ORDER BY id").bind(id).all();
      items.push({order_id:id,items:rows.results||[]});
    }
    return json({customer:{phone,customer_name:orders[0].customer_name},orders,addresses:addressesResult.results||[],items});
  }
  if(request.method==="GET" && url.pathname==="/api/admin/orders") {
    if(!hasPermission(admin,"orders.read")) return fail("You do not have permission to view orders.",403);
    const q=safeText(url.searchParams.get("q"),100),status=safeText(url.searchParams.get("status"),20);
    const limit=Math.min(Math.max(Number(url.searchParams.get("limit"))||50,1),100);
    let sql="SELECT id,order_number,customer_name,phone,city,area,subtotal_pkr,delivery_fee_pkr,total_pkr,payment_method,status,created_at,updated_at FROM orders";
    const where=[],values=[];
    if(q){where.push("(order_number LIKE ? OR phone LIKE ? OR customer_name LIKE ?)");values.push("%"+q+"%","%"+q+"%","%"+q+"%");}
    if(status&&STATUSES.has(status)){where.push("status=?");values.push(status);}
    if(where.length)sql+=" WHERE "+where.join(" AND ");
    sql+=" ORDER BY created_at DESC LIMIT ?";values.push(limit);
    const result=await env.DB.prepare(sql).bind(...values).all();
    return json({orders:result.results||[]});
  }
  if(request.method==="GET" && url.pathname==="/api/admin/products") {
    if(!hasPermission(admin,"products.read")&&!hasPermission(admin,"inventory.read")) return fail("You do not have permission to view products or inventory.",403);
    const result=await env.DB.prepare(
      "SELECT p.id,p.slug,p.name,p.category,p.active,p.sort_order,p.description,p.image_url,p.sku,p.is_featured,p.track_inventory,pp.size_ml,pp.price_pkr,COALESCE(il.available_quantity,0) AS available_quantity,COALESCE(il.reserved_quantity,0) AS reserved_quantity,COALESCE(il.low_stock_threshold,5) AS low_stock_threshold FROM products p LEFT JOIN product_prices pp ON pp.product_id=p.id LEFT JOIN inventory_levels il ON il.product_id=p.id AND il.size_ml=pp.size_ml ORDER BY p.sort_order,p.name,pp.size_ml"
    ).all();
    const map=new Map(),canReadInventory=hasPermission(admin,"inventory.read");
    for(const row of result.results||[]) {
      if(!map.has(row.id)) map.set(row.id,{id:row.id,slug:row.slug,name:row.name,category:row.category,active:row.active,sort_order:row.sort_order,description:row.description||"",image_url:row.image_url||"",sku:row.sku||"",is_featured:row.is_featured===1,track_inventory:row.track_inventory===1,prices:{},inventory:{}});
      if(row.size_ml!==null) {
        map.get(row.id).prices[row.size_ml]=Number(row.price_pkr);
        if(canReadInventory)map.get(row.id).inventory[row.size_ml]={available_quantity:Number(row.available_quantity),reserved_quantity:Number(row.reserved_quantity),low_stock_threshold:Number(row.low_stock_threshold)};
      }
    }
    return json({products:[...map.values()]});
  }
  if(request.method==="POST" && url.pathname==="/api/admin/products") {
    if(!hasPermission(admin,"products.manage")) return fail("You do not have permission to manage products.",403);
    let body;try{body=await request.json()}catch{return fail("Invalid product details.");}
    if(!body||typeof body!=="object"||Array.isArray(body))return fail("Invalid product details.");
    const name=safeText(body.name,100),category=safeText(body.category,20),slug=slugify(body.slug||name),description=safeText(body.description,2000),sku=safeText(body.sku,80)||null,imageUrl=safeText(body.image_url,500)||null;
    if(!name||!slug||!["budget","exclusive"].includes(category)) return fail("Enter a product name and a valid category.");
    if(imageUrl){try{const u=new URL(imageUrl);if(!["https:","http:"].includes(u.protocol))return fail("Product image must use HTTP or HTTPS.");}catch{return fail("Enter a valid product image URL.");}}
    if(body.prices===null||typeof body.prices!=="object"||Array.isArray(body.prices)) return fail("Enter a price for each bottle size.");
    const prices={};for(const size of SIZES){const value=Number(body.prices[size]);if(!Number.isSafeInteger(value)||value<1||value>1000000)return fail("All three sizes need a valid price in PKR.");prices[size]=value;}
    const active=body.active===false?0:1,featured=body.is_featured===true?1:0,trackInventory=body.track_inventory===true?1:0;
    let inserted=null;
    try{
      inserted=await env.DB.prepare("INSERT INTO products (slug,name,category,active,sort_order,description,image_url,sku,is_featured,track_inventory) VALUES (?,?,?,?,COALESCE((SELECT MAX(sort_order)+1 FROM products),1),?,?,?,?,?) RETURNING id")
        .bind(slug,name,category,active,description,imageUrl,sku,featured,trackInventory).first();
      const statements=[];
      for(const size of SIZES){
        statements.push(env.DB.prepare("INSERT INTO product_prices (product_id,size_ml,price_pkr) VALUES (?,?,?)").bind(inserted.id,size,prices[size]));
        statements.push(env.DB.prepare("INSERT OR IGNORE INTO inventory_levels (product_id,size_ml,available_quantity,reserved_quantity,low_stock_threshold) VALUES (?,?,0,0,5)").bind(inserted.id,size));
      }
      await env.DB.batch(statements);
      await writeAudit(env,admin,null,"product.created",{product_id:inserted.id,slug,category});
      return json({ok:true,id:inserted.id},201);
    }catch(error){if(inserted?.id)await env.DB.prepare("DELETE FROM products WHERE id=?").bind(inserted.id).run();return fail("Could not create product. Check that its URL slug and SKU are unique.",409);}
  }
  const productMatch=url.pathname.match(/^\/api\/admin\/products\/(\d+)$/);
  if(request.method==="PATCH" && productMatch) {
    if(!hasPermission(admin,"products.manage")) return fail("You do not have permission to manage products.",403);
    const id=Number(productMatch[1]),current=await env.DB.prepare("SELECT id,slug FROM products WHERE id=?").bind(id).first();
    if(!current)return fail("Product not found.",404);
    let body;try{body=await request.json()}catch{return fail("Invalid product update.");}
    if(!body||typeof body!=="object"||Array.isArray(body))return fail("Invalid product update.");
    const updates=[],values=[];
    if(body.name!==undefined){const value=safeText(body.name,100);if(!value)return fail("Product name cannot be empty.");updates.push("name=?");values.push(value);}
    if(body.category!==undefined){if(!["budget","exclusive"].includes(body.category))return fail("Choose Budget or Exclusive.");updates.push("category=?");values.push(body.category);}
    if(body.active!==undefined){if(typeof body.active!=="boolean")return fail("Invalid product status.");updates.push("active=?");values.push(body.active?1:0);}
    if(body.description!==undefined){updates.push("description=?");values.push(safeText(body.description,2000));}
    if(body.image_url!==undefined){const value=safeText(body.image_url,500);if(value){try{const u=new URL(value);if(!["https:","http:"].includes(u.protocol))return fail("Product image must use HTTP or HTTPS.");}catch{return fail("Enter a valid product image URL.");}}updates.push("image_url=?");values.push(value||null);}
    if(body.sku!==undefined){updates.push("sku=?");values.push(safeText(body.sku,80)||null);}
    if(body.is_featured!==undefined){if(typeof body.is_featured!=="boolean")return fail("Invalid featured setting.");updates.push("is_featured=?");values.push(body.is_featured?1:0);}
    if(body.track_inventory!==undefined){if(typeof body.track_inventory!=="boolean")return fail("Invalid inventory tracking setting.");if(body.track_inventory===false){const activeReservations=await env.DB.prepare("SELECT COALESCE(SUM(quantity),0) AS quantity FROM inventory_reservations WHERE product_id=? AND status='reserved'").bind(id).first();if(Number(activeReservations?.quantity||0)>0)return fail("This product has active order reservations. Fulfil or cancel those orders before disabling stock tracking.",409);}updates.push("track_inventory=?");values.push(body.track_inventory?1:0);}
    if(body.sku!==undefined){const candidate=safeText(body.sku,80);if(candidate){const duplicate=await env.DB.prepare("SELECT id FROM products WHERE sku=? AND id<>?").bind(candidate,id).first();if(duplicate)return fail("That SKU is already assigned to another product.",409);}}
    if(body.prices!==undefined){
      if(!body.prices||typeof body.prices!=="object"||Array.isArray(body.prices))return fail("Invalid product prices.");
      const statements=[];
      for(const size of SIZES){const value=Number(body.prices[size]);if(!Number.isSafeInteger(value)||value<1||value>1000000)return fail("All three sizes need a valid price in PKR.");statements.push(env.DB.prepare("INSERT INTO product_prices (product_id,size_ml,price_pkr) VALUES (?,?,?) ON CONFLICT(product_id,size_ml) DO UPDATE SET price_pkr=excluded.price_pkr").bind(id,size,value));}
      await env.DB.batch(statements);
    }
    if(updates.length){updates.push("updated_at=CURRENT_TIMESTAMP");values.push(id);try{await env.DB.prepare("UPDATE products SET "+updates.join(",")+" WHERE id=?").bind(...values).run();}catch{return fail("Could not save product. Check that the SKU is unique.",409);}}
    await writeAudit(env,admin,null,"product.updated",{product_id:id,fields:Object.keys(body)});
    return json({ok:true});
  }
  if(request.method==="GET" && url.pathname==="/api/admin/discounts") {
    if(!hasPermission(admin,"discounts.read"))return fail("You do not have permission to view discounts.",403);
    const result=await env.DB.prepare("SELECT id,name,code,discount_type,configuration_json,starts_at,ends_at,minimum_subtotal_pkr,usage_limit,usage_count,is_active,created_at,updated_at FROM discounts ORDER BY is_active DESC,created_at DESC,id DESC LIMIT 200").all();
    return json({discounts:result.results||[]});
  }
  if(request.method==="POST" && url.pathname==="/api/admin/discounts") {
    if(!hasPermission(admin,"discounts.manage"))return fail("You do not have permission to manage discounts.",403);
    let body;try{body=await request.json()}catch{return fail("Invalid discount details.");}
    if(!body||typeof body!=="object"||Array.isArray(body))return fail("Invalid discount details.");
    const name=safeText(body.name,120),code=safeText(body.code,40).toUpperCase()||null,type=safeText(body.discount_type,20);
    const minimum=Number(body.minimum_subtotal_pkr||0),limit=body.usage_limit===null||body.usage_limit===""||body.usage_limit===undefined?null:Number(body.usage_limit);
    if(!name||!["percentage","fixed_amount","bundle"].includes(type))return fail("Enter a name and valid discount type.");
    if(code&&!/^[A-Z0-9_-]{3,40}$/.test(code))return fail("Code must be 3-40 letters, numbers, hyphens or underscores.");
    if(!Number.isSafeInteger(minimum)||minimum<0||minimum>10000000)return fail("Enter a valid minimum order amount.");
    if(limit!==null&&(!Number.isSafeInteger(limit)||limit<1||limit>10000000))return fail("Usage limit must be a positive whole number.");
    const configuration=body.configuration&&typeof body.configuration==="object"&&!Array.isArray(body.configuration)?body.configuration:{};
    if(JSON.stringify(configuration).length>10000)return fail("Discount configuration is too large.");
    const starts=safeText(body.starts_at,40)||null,ends=safeText(body.ends_at,40)||null;
    if(starts&&Number.isNaN(Date.parse(starts)))return fail("Enter a valid start date.");
    if(ends&&Number.isNaN(Date.parse(ends)))return fail("Enter a valid end date.");
    if(starts&&ends&&Date.parse(starts)>=Date.parse(ends))return fail("End date must be after start date.");
    const active=body.is_active===false?0:1;
    try{
      const row=await env.DB.prepare("INSERT INTO discounts (name,code,discount_type,configuration_json,starts_at,ends_at,minimum_subtotal_pkr,usage_limit,is_active) VALUES (?,?,?,?,?,?,?,?,?) RETURNING id").bind(name,code,type,JSON.stringify(configuration),starts,ends,minimum,limit,active).first();
      await writeAudit(env,admin,null,"discount.created",{discount_id:row.id,name,code,type});
      return json({ok:true,id:row.id},201);
    }catch{return fail("Could not create discount. Check that the code is unique.",409);}
  }
  const discountMatch=url.pathname.match(/^\/api\/admin\/discounts\/(\d+)$/);
  if(request.method==="PATCH" && discountMatch) {
    if(!hasPermission(admin,"discounts.manage"))return fail("You do not have permission to manage discounts.",403);
    const id=Number(discountMatch[1]),current=await env.DB.prepare("SELECT id,usage_count FROM discounts WHERE id=?").bind(id).first();
    if(!current)return fail("Discount not found.",404);
    let body;try{body=await request.json()}catch{return fail("Invalid discount update.");}
    if(!body||typeof body!=="object"||Array.isArray(body))return fail("Invalid discount update.");
    const updates=[],values=[];
    if(body.name!==undefined){const value=safeText(body.name,120);if(!value)return fail("Discount name cannot be empty.");updates.push("name=?");values.push(value);}
    if(body.code!==undefined){const value=safeText(body.code,40).toUpperCase()||null;if(value&&!/^[A-Z0-9_-]{3,40}$/.test(value))return fail("Discount code must be 3-40 letters, numbers, hyphens or underscores.");updates.push("code=?");values.push(value);}
    if(body.discount_type!==undefined){if(!["percentage","fixed_amount","bundle"].includes(body.discount_type))return fail("Invalid discount type.");updates.push("discount_type=?");values.push(body.discount_type);}
    if(body.configuration!==undefined){if(!body.configuration||typeof body.configuration!=="object"||Array.isArray(body.configuration)||JSON.stringify(body.configuration).length>10000)return fail("Invalid discount configuration.");updates.push("configuration_json=?");values.push(JSON.stringify(body.configuration));}
    if(body.starts_at!==undefined){const value=safeText(body.starts_at,40)||null;if(value&&Number.isNaN(Date.parse(value)))return fail("Enter a valid start date.");updates.push("starts_at=?");values.push(value);}
    if(body.ends_at!==undefined){const value=safeText(body.ends_at,40)||null;if(value&&Number.isNaN(Date.parse(value)))return fail("Enter a valid end date.");updates.push("ends_at=?");values.push(value);}
    if(body.minimum_subtotal_pkr!==undefined){const value=Number(body.minimum_subtotal_pkr);if(!Number.isSafeInteger(value)||value<0||value>10000000)return fail("Enter a valid minimum order amount.");updates.push("minimum_subtotal_pkr=?");values.push(value);}
    if(body.usage_limit!==undefined){const value=body.usage_limit===null||body.usage_limit===""?null:Number(body.usage_limit);if(value!==null&&(!Number.isSafeInteger(value)||value<Number(current.usage_count)||value>10000000))return fail("Usage limit cannot be lower than already recorded uses.");updates.push("usage_limit=?");values.push(value);}
    if(body.is_active!==undefined){if(typeof body.is_active!=="boolean")return fail("Invalid discount status.");updates.push("is_active=?");values.push(body.is_active?1:0);}
    if(!updates.length)return fail("No discount changes were provided.");
    updates.push("updated_at=CURRENT_TIMESTAMP");values.push(id);
    try{await env.DB.prepare("UPDATE discounts SET "+updates.join(",")+" WHERE id=?").bind(...values).run();}
    catch{return fail("Could not update discount. Check that the code is unique.",409);}
    await writeAudit(env,admin,null,"discount.updated",{discount_id:id,fields:Object.keys(body)});
    return json({ok:true});
  }
  if(request.method==="POST" && url.pathname.match(/^\/api\/admin\/inventory\/\d+\/\d+$/)) {
    if(!hasPermission(admin,"inventory.manage")) return fail("You do not have permission to manage inventory.",403);
    const match=url.pathname.match(/^\/api\/admin\/inventory\/(\d+)\/(\d+)$/),productId=Number(match[1]),size=Number(match[2]);
    if(!SIZES.has(size))return fail("Choose a valid bottle size.");
    const product=await env.DB.prepare("SELECT id,name FROM products WHERE id=?").bind(productId).first();
    if(!product)return fail("Product not found.",404);
    let body;try{body=await request.json()}catch{return fail("Invalid stock adjustment.");}
    if(!body||typeof body!=="object"||Array.isArray(body))return fail("Invalid stock adjustment.");
    const quantity=Number(body.available_quantity),threshold=Number(body.low_stock_threshold),reason=safeText(body.reason,40),reference=safeText(body.reference,120)||null;
    if(!Number.isSafeInteger(quantity)||quantity<0||quantity>100000||!Number.isSafeInteger(threshold)||threshold<0||threshold>100000)return fail("Enter valid non-negative stock and alert quantities.");
    if(!["restock","correction","damage","return","initial_count"].includes(reason))return fail("Choose a valid stock adjustment reason.");
    const current=await env.DB.prepare("SELECT available_quantity,reserved_quantity FROM inventory_levels WHERE product_id=? AND size_ml=?").bind(productId,size).first();
    const oldQuantity=Number(current?.available_quantity||0),reserved=Number(current?.reserved_quantity||0),change=quantity-oldQuantity;
    if(quantity<reserved)return fail("Available stock cannot be lower than stock already reserved.",409);
    const statements=[env.DB.prepare("INSERT INTO inventory_levels (product_id,size_ml,available_quantity,reserved_quantity,low_stock_threshold,updated_at) VALUES (?,?,?,0,?,CURRENT_TIMESTAMP) ON CONFLICT(product_id,size_ml) DO UPDATE SET available_quantity=excluded.available_quantity,low_stock_threshold=excluded.low_stock_threshold,updated_at=CURRENT_TIMESTAMP").bind(productId,size,quantity,threshold)];
    if(change!==0)statements.push(env.DB.prepare("INSERT INTO inventory_movements (product_id,size_ml,quantity_change,reason,reference,changed_by_admin_id) VALUES (?,?,?,?,?,?)").bind(productId,size,change,reason,reference,admin.id));
    await env.DB.batch(statements);
    await writeAudit(env,admin,null,"inventory.adjusted",{product_id:productId,size_ml:size,quantity_change:change,reason});
    return json({ok:true,available_quantity:quantity,quantity_change:change});
  }
  if(request.method==="GET" && url.pathname==="/api/admin/inventory/movements") {
    if(!hasPermission(admin,"inventory.read"))return fail("You do not have permission to view inventory.",403);
    const productId=Number(url.searchParams.get("product_id"))||0;
    const result=await env.DB.prepare("SELECT m.id,m.product_id,p.name AS product_name,m.size_ml,m.quantity_change,m.reason,m.reference,m.created_at,a.display_name AS changed_by FROM inventory_movements m JOIN products p ON p.id=m.product_id LEFT JOIN admin_users a ON a.id=m.changed_by_admin_id WHERE (?=0 OR m.product_id=?) ORDER BY m.created_at DESC,m.id DESC LIMIT 100").bind(productId,productId).all();
    return json({movements:result.results||[]});
  }
  if(request.method==="GET" && url.pathname==="/api/admin/catalog") {
    if(!hasPermission(admin,"orders.update"))return fail("You do not have permission to edit orders.",403);
    const result=await env.DB.prepare("SELECT p.slug,p.name,pp.size_ml,pp.price_pkr FROM products p JOIN product_prices pp ON pp.product_id=p.id WHERE p.active=1 ORDER BY p.sort_order,p.name,pp.size_ml").all();
    const map=new Map();
    for(const row of result.results||[]) { if(!map.has(row.slug))map.set(row.slug,{slug:row.slug,name:row.name,prices:{}}); map.get(row.slug).prices[row.size_ml]=row.price_pkr; }
    return json({products:[...map.values()]});
  }
  const detailMatch=url.pathname.match(/^\/api\/admin\/orders\/(\d+)$/);
  if(request.method==="GET" && detailMatch) {
    if(!hasPermission(admin,"orders.read")) return fail("You do not have permission to view orders.",403);
    const id=Number(detailMatch[1]),order=await env.DB.prepare("SELECT * FROM orders WHERE id=?").bind(id).first();
    if(!order)return fail("Order not found.",404);
    const [items,history]=await Promise.all([
      env.DB.prepare("SELECT oi.product_name,p.slug AS product_slug,oi.size_ml,oi.unit_price_pkr,oi.quantity,oi.line_total_pkr FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id=? ORDER BY oi.id").bind(id).all(),
      env.DB.prepare("SELECT old_status,new_status,changed_at,changed_by FROM order_status_history WHERE order_id=? ORDER BY changed_at DESC,id DESC").bind(id).all()
    ]);
    return json({order,items:items.results||[],history:history.results||[]});
  }
  const itemsMatch=url.pathname.match(/^\/api\/admin\/orders\/(\d+)\/items$/);
  if(request.method==="PATCH" && itemsMatch) {
    if(!hasPermission(admin,"orders.update"))return fail("You do not have permission to edit orders.",403);
    const id=Number(itemsMatch[1]),order=await env.DB.prepare("SELECT id,status,city,area FROM orders WHERE id=?").bind(id).first();
    if(!order)return fail("Order not found.",404);
    if(["Shipped","Delivered","Cancelled"].includes(order.status))return fail("Items cannot be edited after an order is shipped, delivered or cancelled.",409);
    let body;try{body=await request.json()}catch{return fail("Invalid JSON body.");}
    if(!Array.isArray(body.items)||body.items.length<1||body.items.length>30)return fail("Keep between 1 and 30 order articles.");
    const normalized=[];
    for(const item of body.items) {
      const slug=safeText(item.slug,100),size=Number(item.size_ml),quantity=Number(item.quantity);
      if(!slug||!SIZES.has(size)||!Number.isInteger(quantity)||quantity<1||quantity>20)return fail("One or more order articles have invalid details.");
      const product=await env.DB.prepare("SELECT p.id,p.name,p.active,pp.price_pkr FROM products p JOIN product_prices pp ON pp.product_id=p.id WHERE p.slug=? AND pp.size_ml=?").bind(slug,size).first();
      if(!product||product.active!==1)return fail("A selected article is unavailable or has no price for that size.",409);
      normalized.push({product_id:product.id,product_name:product.name,size_ml:size,unit_price_pkr:Number(product.price_pkr),quantity,line_total_pkr:Number(product.price_pkr)*quantity});
    }
    const zone=await env.DB.prepare("SELECT fee_pkr FROM delivery_zones WHERE city=? AND area=? AND active=1").bind(order.city,order.area).first();
    if(!zone)return fail("The order delivery fee could not be verified. No changes were saved.",409);
    const subtotal=normalized.reduce((sum,item)=>sum+item.line_total_pkr,0),total=subtotal+Number(zone.fee_pkr);
    if(!Number.isSafeInteger(total)||total>10000000)return fail("The revised order total is outside the allowed range.");
    const statements=[env.DB.prepare("DELETE FROM order_items WHERE order_id=?").bind(id)];
    for(const item of normalized)statements.push(env.DB.prepare("INSERT INTO order_items (order_id,product_id,product_name,size_ml,unit_price_pkr,quantity,line_total_pkr) VALUES (?,?,?,?,?,?,?)").bind(id,item.product_id,item.product_name,item.size_ml,item.unit_price_pkr,item.quantity,item.line_total_pkr));
    statements.push(env.DB.prepare("UPDATE orders SET subtotal_pkr=?,delivery_fee_pkr=?,total_pkr=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(subtotal,zone.fee_pkr,total,id));
    await env.DB.batch(statements);
    await writeAudit(env,admin,null,"order.items_updated",{order_id:id,item_count:normalized.length,subtotal_pkr:subtotal,delivery_fee_pkr:zone.fee_pkr,total_pkr:total});
    return json({ok:true,subtotal_pkr:subtotal,delivery_fee_pkr:zone.fee_pkr,total_pkr:total});
  }
  const statusMatch=url.pathname.match(/^\/api\/admin\/orders\/(\d+)\/status$/);
  if(request.method==="PATCH" && statusMatch) {
    if(!hasPermission(admin,"orders.update"))return fail("You do not have permission to update orders.",403);
    let body;try{body=await request.json()}catch{return fail("Invalid JSON body.");}
    const next=safeText(body.status,20);if(!STATUSES.has(next))return fail("Invalid order status.");
    const id=Number(statusMatch[1]),current=await env.DB.prepare("SELECT status FROM orders WHERE id=?").bind(id).first();
    if(!current)return fail("Order not found.",404);
    if(current.status===next)return json({ok:true,status:next});
    if(current.status==="Cancelled"&&["Shipped","Delivered"].includes(next))return fail("Reopen the cancelled order before shipping or delivery.",409);
    await env.DB.batch([
      env.DB.prepare("UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(next,id),
      env.DB.prepare("INSERT INTO order_status_history (order_id,old_status,new_status,changed_by) VALUES (?,?,?,?)").bind(id,current.status,next,"admin:"+admin.email)
    ]);
    await writeAudit(env,admin,null,"order.status_changed",{order_id:id,status:next});
    return json({ok:true,status:next});
  }
  if(url.pathname==="/api/admin/users" && request.method==="GET") {
    if(admin.role!=="super_admin")return fail("Super Admin access required.",403);
    const result=await env.DB.prepare("SELECT id,email,display_name,role,is_active,must_change_password,created_at,last_login_at FROM admin_users ORDER BY created_at DESC").all();
    return json({users:result.results||[]});
  }
  if(url.pathname==="/api/admin/users" && request.method==="POST") {
    if(admin.role!=="super_admin")return fail("Super Admin access required.",403);
    let body;try{body=await request.json()}catch{return fail("Invalid account details.");}
    const email=safeText(body.email,254).toLowerCase(),name=safeText(body.display_name,100),role=safeText(body.role,40);
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!name||!ROLE_PERMISSIONS[role]||role==="super_admin")return fail("Provide a valid email, name and non-super-admin role.");
    const temporaryPassword=randomToken(18),salt=crypto.getRandomValues(new Uint8Array(16)),iterations=100000,hash=await passwordHash(temporaryPassword,salt,iterations);
    try {
      const result=await env.DB.prepare("INSERT INTO admin_users (email,display_name,password_hash,password_salt,password_iterations,role,is_active,must_change_password) VALUES (?,?,?,?,?,?,1,1) RETURNING id")
        .bind(email,name,encode64url(hash),encode64url(salt),iterations,role).first();
      await writeAudit(env,admin,result.id,"admin.created",{email,role});
      return json({ok:true,user_id:result.id,temporary_password:temporaryPassword},201);
    } catch {return fail("Could not create account. Check whether this email is already registered.",409);}
  }
  const userMatch=url.pathname.match(/^\/api\/admin\/users\/(\d+)$/);
  if(request.method==="PATCH" && userMatch) {
    if(admin.role!=="super_admin")return fail("Super Admin access required.",403);
    const id=Number(userMatch[1]);if(id===admin.id)return fail("You cannot modify your own account permissions here.",403);
    let body;try{body=await request.json()}catch{return fail("Invalid account update.");}
    const target=await env.DB.prepare("SELECT id,role,is_active FROM admin_users WHERE id=?").bind(id).first();
    if(!target)return fail("Administrator not found.",404);
    if(body.role!==undefined) {
      if(!ROLE_PERMISSIONS[body.role]||body.role==="super_admin")return fail("Invalid role.");
      await env.DB.prepare("UPDATE admin_users SET role=?,session_version=session_version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(body.role,id).run();
    }
    if(body.is_active!==undefined) {
      if(typeof body.is_active!=="boolean")return fail("Invalid active state.");
      await env.DB.prepare("UPDATE admin_users SET is_active=?,session_version=session_version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(body.is_active?1:0,id).run();
    }
    if(body.permissions!==undefined) {
      if(!body.permissions||typeof body.permissions!=="object"||Array.isArray(body.permissions))return fail("Invalid permission overrides.");
      for(const [permission,allowed] of Object.entries(body.permissions)) {
        if(!Object.values(ROLE_PERMISSIONS).flat().includes(permission)||SUPER_ONLY.has(permission)||typeof allowed!=="boolean")return fail("Invalid permission override.");
        await env.DB.prepare("INSERT INTO admin_permission_overrides (admin_id,permission,allowed,updated_at) VALUES (?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(admin_id,permission) DO UPDATE SET allowed=excluded.allowed,updated_at=CURRENT_TIMESTAMP").bind(id,permission,allowed?1:0).run();
      }
      await env.DB.prepare("UPDATE admin_users SET session_version=session_version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
    }
    await writeAudit(env,admin,id,"admin.updated",{role:body.role,is_active:body.is_active,permissions:body.permissions?Object.keys(body.permissions):[]});
    return json({ok:true});
  }
  if(request.method==="POST" && url.pathname.match(/^\/api\/admin\/users\/\d+\/reset-password$/)) {
    if(admin.role!=="super_admin")return fail("Super Admin access required.",403);
    const id=Number(url.pathname.match(/\d+/)?.[0]);if(id===admin.id)return fail("Use your own password-change flow.",403);
    const target=await env.DB.prepare("SELECT id FROM admin_users WHERE id=?").bind(id).first();
    if(!target)return fail("Administrator not found.",404);
    const temporaryPassword=randomToken(18),salt=crypto.getRandomValues(new Uint8Array(16)),iterations=100000,hash=await passwordHash(temporaryPassword,salt,iterations);
    const result=await env.DB.prepare("UPDATE admin_users SET password_hash=?,password_salt=?,password_iterations=?,must_change_password=1,session_version=session_version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(encode64url(hash),encode64url(salt),iterations,id).run();
    if(!result.success)return fail("Could not reset administrator password.",500);
    await writeAudit(env,admin,id,"admin.password_reset");
    return json({ok:true,temporary_password:temporaryPassword});
  }
  if(request.method==="GET" && url.pathname==="/api/admin/audit") {
    if(admin.role!=="super_admin")return fail("Super Admin access required.",403);
    const result=await env.DB.prepare("SELECT id,actor_admin_id,target_admin_id,action,details_json,created_at FROM admin_audit_log ORDER BY created_at DESC,id DESC LIMIT 100").all();
    return json({events:result.results||[]});
  }
  return fail("Not found.",404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    const cors = corsHeaders(origin, request);
    if (request.method === "OPTIONS") {
      if (!cors["access-control-allow-origin"]) return secureResponse(new Response(null, { status: 403 }));
      return secureResponse(new Response(null, { status: 204, headers: cors }));
    }
    if (origin && !isAllowedOrigin(origin, request)) return fail("Origin not allowed.", 403);
    if (url.pathname === "/api/health" && request.method === "GET") return json({ ok: true, service: "avidezuri-api" }, 200, cors);
    if (url.pathname === "/api/track-order" && request.method === "GET") {
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const ipDigest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
      const ipHash = Array.from(new Uint8Array(ipDigest), byte => byte.toString(16).padStart(2, "0")).join("");
      const rate = await env.DB.prepare(
        "INSERT INTO order_tracking_attempts (ip_hash, window_started_at, attempts) VALUES (?, CAST(strftime('%s','now') AS INTEGER), 1) ON CONFLICT(ip_hash) DO UPDATE SET attempts = CASE WHEN CAST(strftime('%s','now') AS INTEGER) - window_started_at >= 900 THEN 1 ELSE attempts + 1 END, window_started_at = CASE WHEN CAST(strftime('%s','now') AS INTEGER) - window_started_at >= 900 THEN CAST(strftime('%s','now') AS INTEGER) ELSE window_started_at END RETURNING attempts"
      ).bind(ipHash).first();
      if (Number(rate?.attempts) > 20) return fail("Too many tracking attempts. Please try again in 15 minutes.", 429);
      const number = safeText(url.searchParams.get("number"), 20).toUpperCase();
      if (!/^ADZ\d{3,}$/.test(number)) return fail("Please enter a valid order number, such as ADZ001.");
      const order = await env.DB.prepare(
        "SELECT id, order_number, status, created_at, updated_at FROM orders WHERE order_number = ?"
      ).bind(number).first();
      if (!order) return fail("We could not find that order. Please check the order number.", 404);
      const history = await env.DB.prepare(
        "SELECT new_status, changed_at FROM order_status_history WHERE order_id = ? ORDER BY changed_at ASC, id ASC"
      ).bind(order.id).all();
      return json({
        order: { order_number: order.order_number, status: order.status, created_at: order.created_at, updated_at: order.updated_at },
        history: (history.results || []).map(entry => ({ status: entry.new_status, changed_at: entry.changed_at }))
      }, 200, cors);
    }
    if (url.pathname === "/api/orders" && request.method === "POST") {
      if (origin !== "https://avidezuri.com" && origin !== "https://www.avidezuri.com") {
        return fail("Orders must be submitted from the Avidezuri storefront.", 403);
      }
      const contentType = request.headers.get("content-type") || "";
      if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
        return fail("Order requests must use JSON.", 415);
      }
      const response = await createOrder(request, env);
      Object.entries(cors).forEach(([k,v]) => response.headers.set(k,v));
      return response;
    }
    if (url.pathname.startsWith("/api/admin/")) {
      if ((request.method === "POST" || request.method === "PATCH") && !isTrustedAdminOrigin(origin, request)) {
        return fail("Admin requests must come from the admin site.", 403);
      }
      const authResponse = await adminAuth(request, env, url);
      const response = authResponse || await adminApi(request, env, url);
      Object.entries(cors).forEach(([k,v]) => response.headers.set(k,v));
      return response;
    }
    if (url.hostname.toLowerCase() === "admin.avidezuri.com" && url.pathname === "/" && request.method === "GET" && env.ASSETS) {
      return secureResponse(await env.ASSETS.fetch(new Request(new URL("/admin/index.html", url), request)));
    }
    if (env.ASSETS) return secureResponse(await env.ASSETS.fetch(request));
    return fail("Not found.", 404);
  }
};
