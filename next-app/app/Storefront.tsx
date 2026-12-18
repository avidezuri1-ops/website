"use client";

import { useEffect, useMemo, useState } from "react";

type Product = {
  name: string;
  slug: string;
  category: "budget" | "exclusive";
  isNew?: boolean;
  prices: [number, number, number];
};
const sizes = [30, 50, 100] as const;
const products: Product[] = [
  { name: "DE MARJ", slug: "de-marj", category: "exclusive", isNew: true, prices: [1750, 2550, 4500] },
  { name: "DE IGNITE OUD", slug: "de-ignite-oud", category: "exclusive", isNew: true, prices: [1750, 2550, 4500] },
  { name: "DE SUMMER OUD", slug: "de-summer-oud", category: "exclusive", isNew: true, prices: [1750, 2550, 4500] },
  { name: "DE WANTED", slug: "de-wanted", category: "budget", prices: [1450, 1750, 2250] },
  { name: "DE NIGHT", slug: "de-night", category: "exclusive", isNew: true, prices: [1750, 2550, 4500] },
  { name: "DE FLORA", slug: "de-flora", category: "budget", prices: [1450, 1750, 2250] },
  { name: "DE SWIM", slug: "de-swim", category: "exclusive", isNew: true, prices: [1750, 2550, 4500] },
  { name: "DE CREVENTUS", slug: "de-creventus", category: "budget", prices: [1450, 1750, 2250] },
  { name: "DE MOVEMENT", slug: "de-movement", category: "budget", prices: [1450, 1750, 2250] },
  { name: "DE ANGEL", slug: "de-angel", category: "exclusive", prices: [1750, 2550, 4500] },
  { name: "DE ALEE’SHA", slug: "de-aleesha", category: "exclusive", prices: [1750, 2550, 4500] },
  { name: "DE BOMB", slug: "de-bomb", category: "budget", prices: [1450, 1750, 2250] },
  { name: "DE OCEAN", slug: "de-ocean", category: "budget", prices: [1450, 1750, 2250] },
  { name: "IN DE SEA", slug: "in-de-sea", category: "budget", prices: [1450, 1750, 2250] },
  { name: "DE SAV WILD", slug: "de-sav-wild", category: "budget", prices: [1450, 1750, 2250] },
  { name: "DE TRUE BOND", slug: "de-true-bond", category: "budget", prices: [1450, 1750, 2250] },
  { name: "DE AQUA", slug: "de-aqua", category: "exclusive", prices: [1750, 2550, 4500] },
  { name: "DE CRISTAL ROUGE", slug: "de-cristal-rouge", category: "exclusive", prices: [1750, 2550, 4500] },
  { name: "DE DESIRE", slug: "de-desire", category: "exclusive", prices: [1750, 2550, 4500] },
  { name: "DE WOMEN", slug: "de-women", category: "exclusive", prices: [1750, 2550, 4500] },
  { name: "DE LEATHER", slug: "de-leather", category: "budget", prices: [1450, 1750, 2250] },
  { name: "DE FANTASY", slug: "de-fantasy", category: "exclusive", prices: [1750, 2550, 4500] },
  { name: "DE MOUNTAIN", slug: "de-mountain", category: "exclusive", prices: [1750, 2550, 4500] },
  { name: "DE BLACK", slug: "de-black", category: "exclusive", isNew: true, prices: [1750, 2550, 4500] },
  { name: "DE NOIR", slug: "de-noir", category: "exclusive", isNew: true, prices: [1750, 2550, 4500] },
];

type ScentProfile = { inspiredBy: string; referenceUrl: string; top?: string[]; heart?: string[]; base?: string[]; notes?: string[] };
const scentProfiles: Record<string, ScentProfile> = {
"de-marj":{inspiredBy:"Ahmed Al Maghribi Marj",referenceUrl:"https://www.fragrantica.com/perfume/Ahmed-Al-Maghribi/Marj-104339.html",top:["Oud","Honey","Elemi","Pink Pepper","Nutmeg","Bergamot","Mandarin"],heart:["Cashmere Wood","Saffron","Orange Blossom","Jasmine","Cinnamon","Patchouli","Vetiver"],base:["Agarwood","Leather","Saffron","Amber","Raspberry","Sandalwood","Ambergris","Musk","Oakmoss","Violet","Pear"]},
"de-ignite-oud":{inspiredBy:"Ahmed Al Maghribi Ignite Oud",referenceUrl:"https://www.fragrantica.com/perfume/Ahmed-Al-Maghribi/Ignite-Oud-99960.html",top:["Leather","Geranium"],heart:["Patchouli","Cedar"],base:["Amber","Sandalwood","Musk","Moss"]},
"de-summer-oud":{inspiredBy:"Ahmed Al Maghribi Summer Oud",referenceUrl:"https://www.fragrantica.com/perfume/Ahmed-Al-Maghribi/Summer-Oud-99965.html",top:["Saffron","Mandarin Orange","Incense","Cypriol"],heart:["Rose","Amber","Cashmere Wood","Patchouli","Caramel"],base:["Oud","Leather","Musk","Oakmoss","Vetiver"]},
"de-wanted":{inspiredBy:"Azzaro Wanted",referenceUrl:"https://www.fragrantica.com/perfume/Azzaro/Wanted-38686.html",top:["Lemon","Ginger","Lavender","Mint"],heart:["Apple","Guatemalan Cardamom","Juniper","Geranium"],base:["Tonka Bean","Amberwood","Haitian Vetiver"]},
"de-night":{inspiredBy:"Al Rehab Dalal",referenceUrl:"https://www.fragrantica.com/perfume/ALREHAB-PERFUMES/Dalal-20120.html",notes:["Caramel","Vanilla","Orange","Sandalwood"]},
"de-flora":{inspiredBy:"Gucci Flora by Gucci Eau de Parfum",referenceUrl:"https://www.fragrantica.com/perfume/Gucci/Flora-by-Gucci-Eau-de-Parfum-7610.html",top:["Peony","Citruses","Mandarin Orange"],heart:["Osmanthus","Rose"],base:["Sandalwood","Patchouli"]},
"de-swim":{inspiredBy:"Louis Vuitton Afternoon Swim",referenceUrl:"https://www.fragrantica.com/perfume/Louis-Vuitton/Afternoon-Swim-53947.html",notes:["Sicilian Orange","Bergamot","Mandarin Orange","Ambergris","Ginger"]},
"de-creventus":{inspiredBy:"Creed Absolu Aventus 2023",referenceUrl:"https://www.fragrantica.com/perfume/Creed/Absolu-Aventus-2023-84112.html",top:["Grapefruit","Bergamot","Pink Pepper","Black Currant","Pineapple","Nutmeg","Cloves"],heart:["Ginger","Cinnamon","Citron","Cardamom","Rose"],base:["Patchouli","Vetiver","Oakmoss","Ambroxan","Sandalwood","Musk","Tonka","Evernyl"]},
"de-movement":{inspiredBy:"Gucci Envy",referenceUrl:"https://www.fragrantica.com/perfume/Gucci/Envy-97.html",top:["Bergamot","Freesia","Pineapple","Magnolia","Peach"],heart:["Lily-of-the-Valley","Hyacinth","Jasmine","Iris","Violet","Rose"],base:["Oakmoss","Jasmine","Cedar","Musk","Sandalwood"]},
"de-angel":{inspiredBy:"Kilian Angels’ Share",referenceUrl:"https://www.fragrantica.com/perfume/By-Kilian/Angels-Share-62615.html",top:["Cognac"],heart:["Cinnamon","Tonka Bean","Oak","Hedione"],base:["Vanilla","Praline","Sandalwood","Candied Almond"]},
"de-aleesha":{inspiredBy:"Rasasi Hawas Ice",referenceUrl:"https://www.fragrantica.com/perfume/Rasasi/Hawas-Ice-89050.html",top:["Apple","Italian Lemon","Sicilian Bergamot","Star Anise"],heart:["Plum","Orange Blossom","Cardamom"],base:["Musk","Amber","Driftwood","Moss"]},
"de-bomb":{inspiredBy:"Victoria’s Secret Bombshell",referenceUrl:"https://www.fragrantica.com/perfume/Victoria-s-Secret/Bombshell-10190.html",top:["Passionfruit","Grapefruit","Pineapple","Tangerine","Big Strawberry"],heart:["Peony","Vanilla Orchid","Red Berries","Jasmine","Lily-of-the-Valley"],base:["Musk","Woody Notes","Oakmoss"]},
"de-ocean":{inspiredBy:"Iceberg",referenceUrl:"https://www.fragrantica.com/perfume/Iceberg/Iceberg-5203.html",top:["Galbanum","Bergamot","Basil","Orange Blossom","Lemon","Peach"],heart:["Lily","Lily-of-the-Valley","Jasmine","Orris Root","Rose","Ylang-Ylang"],base:["Oakmoss","Cedar","Vetiver","Sandalwood","Musk","Amber"]},
"in-de-sea":{inspiredBy:"Chanel Bleu de Chanel",referenceUrl:"https://www.fragrantica.com/perfume/Chanel/Bleu-de-Chanel-9099.html",top:["Grapefruit","Lemon","Mint","Pink Pepper"],heart:["Ginger","Nutmeg","Jasmine","Iso E Super"],base:["Incense","Cedar","Vetiver","Sandalwood","Patchouli","Labdanum","White Musk"]},
"de-sav-wild":{inspiredBy:"Tom Ford Tobacco Vanille",referenceUrl:"https://www.fragrantica.com/perfume/Tom-Ford/Tobacco-Vanille-1825.html",top:["Tobacco Leaf","Spicy Notes"],heart:["Vanilla","Cacao","Tonka Bean","Tobacco Blossom"],base:["Dried Fruits","Woody Notes"]},
"de-true-bond":{inspiredBy:"BellaVita White Oud",referenceUrl:"https://www.fragrantica.com/perfume/BellaVita/White-Oud-107183.html",top:["Orange","Wormwood"],heart:["Freesia","Agarwood","Patchouli","Blackcurrant"],base:["Musk","Woody Notes","Tobacco","Amber"]},
"de-aqua":{inspiredBy:"Rabanne Pure XS For Her",referenceUrl:"https://www.fragrantica.com/perfume/Rabanne/Pure-XS-For-Her-51424.html",notes:["Popcorn","Vanilla","Ylang-Ylang","Coconut","Peach","Orange Blossom","White Musk","Sandalwood","Amberwood","Ambrette"]},
"de-cristal-rouge":{inspiredBy:"Fragrance World Barakkat Rouge 540 Extrait de Parfum",referenceUrl:"https://www.fragrantica.com/perfume/Fragrance-World/Barakkat-Rouge-540-Extrait-de-Parfum-107710.html",top:["Bitter Almond","Saffron"],heart:["Cedar","Jasmine"],base:["Woody Notes","Ambergris","Musk"]},
"de-desire":{inspiredBy:"Alfred Dunhill Desire Blue",referenceUrl:"https://www.fragrantica.com/perfume/Alfred-Dunhill/Desire-Blue-1937.html",top:["Lychee","Mandarin Orange","Bergamot","Lotus"],heart:["Marine Notes","Orange","Brazilian Rosewood"],base:["Tonka Bean","Musk","Amber","Benzoin"]},
"de-women":{inspiredBy:"Davidoff Echo Woman",referenceUrl:"https://www.fragrantica.com/perfume/Davidoff/Echo-Woman-588.html",top:["Vodka","White Musk"],heart:["Peony","Violet","Osmanthus","Iris"],base:["Woody Notes","Crystal Amber","Cinnamon"]},
"de-leather":{inspiredBy:"Tom Ford Tuscan Leather",referenceUrl:"https://www.fragrantica.com/perfume/Tom-Ford/Tuscan-Leather-1849.html",top:["Raspberry","Saffron","Thyme"],heart:["Olibanum","Jasmine"],base:["Leather","Suede","Woody Notes","Amber"]},
"de-fantasy":{inspiredBy:"Louis Vuitton Imagination",referenceUrl:"https://www.fragrantica.com/perfume/Louis-Vuitton/Imagination-67370.html",top:["Citron","Calabrian Bergamot","Sicilian Orange"],heart:["Tunisian Neroli","Nigerian Ginger","Ceylon Cinnamon"],base:["Chinese Black Tea","Ambroxan","Guaiac Wood","Olibanum"]},
"de-mountain":{inspiredBy:"Creed Silver Mountain Water",referenceUrl:"https://www.fragrantica.com/perfume/Creed/Silver-Mountain-Water-472.html",top:["Bergamot","Mandarin Orange"],heart:["Green Tea","Black Currant"],base:["Musk","Petitgrain","Sandalwood","Galbanum"]},
"de-black":{inspiredBy:"Yves Saint Laurent Black Opium",referenceUrl:"https://www.fragrantica.com/perfume/Yves-Saint-Laurent/Black-Opium-25324.html",top:["Pear","Pink Pepper","Orange Blossom"],heart:["Coffee","Jasmine","Bitter Almond","Licorice"],base:["Vanilla","Patchouli","Cashmere Wood","Cedar"]},
"de-noir":{inspiredBy:"Louis Vuitton Ombre Nomade",referenceUrl:"https://www.fragrantica.com/perfume/Louis-Vuitton/Ombre-Nomade-49755.html",notes:["Agarwood (Oud)","Rose","Raspberry","Saffron","Amberwood","Benzoin","Birch","Incense","Geranium"]}
};

type CartLine = { product: Product; sizeIndex: number; quantity: number };
const money = (value: number) => `Rs ${value.toLocaleString("en-PK")}`;
const deliveryZones = [
  { fee: 200, areas: ["Saddar", "Clifton", "DHA (Defence)", "PECHS", "Tariq Road", "Gulshan-e-Iqbal", "Gulistan-e-Jauhar", "North Nazimabad", "Nazimabad", "Federal B Area", "Garden", "Bahadurabad"] },
  { fee: 300, areas: ["Korangi", "Landhi", "Malir", "Shah Faisal Colony", "Scheme 33", "Gulshan-e-Maymar", "North Karachi", "New Karachi", "Orangi Town", "SITE", "Liaquatabad", "Lyari", "Baldia", "Keamari"] },
  { fee: 400, areas: ["Bin Qasim", "Steel Town", "Gadap", "Surjani Town", "Hawksbay", "Manghopir", "Bahria Town Karachi", "DHA City", "Gulshan-e-Hadeed", "Other area in Karachi"] },
];
const deliveryAreas = deliveryZones.flatMap((zone) => zone.areas.map((area) => ({ area, fee: zone.fee }))).sort((a, b) => a.area.localeCompare(b.area));
const arrivals = products.filter((product) => product.isNew);

export default function Storefront() {
  const [category, setCategory] = useState<"all" | "budget" | "exclusive">("all");
  const [search, setSearch] = useState("");
  const [selectedSizes, setSelectedSizes] = useState<Record<string, number>>({});
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkout, setCheckout] = useState({ customer_name: "", phone: "", area: "", address: "", notes: "" });
  const [submitting, setSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState<{ order_number: string; total_pkr: number; preview_only: boolean; whatsapp_url: string | null; whatsapp_message: string } | null>(null);
  const [orderMessageCopied, setOrderMessageCopied] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [christmasTime, setChristmasTime] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0, expired: false });
  const [discoveryProduct, setDiscoveryProduct] = useState<Product | null>(null);
  const [sprayActivated, setSprayActivated] = useState(false);
  const [visibleNoteCount, setVisibleNoteCount] = useState(0);

  useEffect(() => {
    const christmas = new Date("2026-12-25T00:00:00+05:00").getTime();
    const updateCountdown = () => {
      const remaining = Math.max(0, christmas - Date.now());
      setChristmasTime({
        days: Math.floor(remaining / 86400000),
        hours: Math.floor((remaining % 86400000) / 3600000),
        minutes: Math.floor((remaining % 3600000) / 60000),
        seconds: Math.floor((remaining % 60000) / 1000),
        expired: remaining === 0,
      });
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, []);



  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>(".scroll-reveal"));
    if (!("IntersectionObserver" in window)) { nodes.forEach((node) => node.classList.add("is-visible")); return; }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: "0px 0px -45px 0px" });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!sprayActivated) { setVisibleNoteCount(0); return; }
    const timers = [550, 1650, 2750].map((delay, index) => window.setTimeout(() => setVisibleNoteCount(index + 1), delay));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [sprayActivated, discoveryProduct?.slug]);

  const visibleProducts = useMemo(() => products.filter((product) => {
    const matchesCategory = category === "all" || product.category === category;
    return matchesCategory && product.name.toLowerCase().includes(search.trim().toLowerCase());
  }), [category, search]);
  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const christmasOfferActive = !christmasTime.expired && Date.now() < new Date("2026-12-25T00:00:00+05:00").getTime();
  const regularSubtotal = cart.reduce((sum, line) => sum + line.product.prices[line.sizeIndex] * line.quantity, 0);
  const bundleGroups = new Map<string, { category: Product["category"]; size: number; count: number; pairPrice: number; regularPairPrice: number }>();
  for (const line of cart) {
    const size = sizes[line.sizeIndex];
    if (size !== 30 && size !== 50) continue;
    const key = `${line.product.category}-${size}`;
    const current = bundleGroups.get(key) ?? {
      category: line.product.category, size, count: 0,
      pairPrice: size === 30 ? (line.product.category === "budget" ? 2500 : 3000) : (line.product.category === "budget" ? 3000 : 4500),
      regularPairPrice: line.product.prices[line.sizeIndex] * 2,
    };
    current.count += line.quantity;
    bundleGroups.set(key, current);
  }
  const offerSavings = christmasOfferActive
    ? [...bundleGroups.values()].reduce((sum, group) => sum + Math.floor(group.count / 2) * (group.regularPairPrice - group.pairPrice), 0)
    : 0;
  const subtotal = regularSubtotal - offerSavings;
  const deliveryFee = deliveryAreas.find((entry) => entry.area === checkout.area)?.fee ?? 0;
  const orderTotal = subtotal + deliveryFee;

  function add(product: Product) {
    const sizeIndex = selectedSizes[product.slug] ?? 0;
    setCart((current) => {
      const existing = current.find((line) => line.product.slug === product.slug && line.sizeIndex === sizeIndex);
      if (existing) return current.map((line) => line === existing ? { ...line, quantity: line.quantity + 1 } : line);
      return [...current, { product, sizeIndex, quantity: 1 }];
    });
    setCartOpen(true);
  }

  function changeQuantity(slug: string, sizeIndex: number, delta: number) {
    setCart((current) => current.map((line) =>
      line.product.slug === slug && line.sizeIndex === sizeIndex ? { ...line, quantity: line.quantity + delta } : line
    ).filter((line) => line.quantity > 0));
  }

  async function submitOrder() {
    setCheckoutError("");
    if (!checkout.customer_name.trim() || checkout.phone.replace(/\\D/g, "").length < 7 || !checkout.area || !checkout.address.trim()) {
      setCheckoutError("Please complete your name, valid phone number, delivery area and address.");
      return;
    }
    if (!cart.length) {
      setCheckoutError("Add at least one fragrance to your bag.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customer_name: checkout.customer_name,
          phone: checkout.phone,
          city: "Karachi",
          area: checkout.area,
          address: checkout.address,
          notes: checkout.notes,
          items: cart.map((line) => ({ slug: line.product.slug, size_ml: sizes[line.sizeIndex], quantity: line.quantity })),
        }),
      });
      const data = await response.json();
      if (!response.ok || !data?.ok || !data?.order?.order_number) {
        throw new Error(data?.error || "We could not save your preview order. Please try again.");
      }
      const previewOnly = data.preview_only === true;
      const itemLines = Array.isArray(data.items) ? data.items.map((item: { product_name?: string; size_ml?: number; quantity?: number; line_total_pkr?: number }) =>
        `• ${item.product_name || "Fragrance"} ${item.size_ml || ""}ml × ${item.quantity || 1} — ${money(Number(item.line_total_pkr || 0))}`
      ).join("\n") : cart.map((line) => `• ${line.product.name} ${sizes[line.sizeIndex]}ml × ${line.quantity}`).join("\n");
      const whatsappMessage = [
        "Hello Avidezuri! I have placed an order on your website.",
        `Order: ${data.order.order_number}`,
        itemLines,
        `Regular subtotal: ${money(Number(data.order.regular_subtotal_pkr ?? regularSubtotal))}`,
        Number(data.order.discount_pkr ?? offerSavings) > 0 ? `Christmas bundle savings: -${money(Number(data.order.discount_pkr ?? offerSavings))}` : "",
        `Subtotal after offers: ${money(Number(data.order.subtotal_pkr ?? subtotal))}`,
        `Delivery: ${money(Number(data.order.delivery_fee_pkr ?? deliveryFee))}`,
        `Total: ${money(Number(data.order.total_pkr))}`,
        `Name: ${checkout.customer_name}`,
        `Phone: ${checkout.phone}`,
        `Area: ${checkout.area}`,
        `Address: ${checkout.address}`,
        checkout.notes ? `Notes: ${checkout.notes}` : "",
        "Payment: Cash on delivery",
      ].filter(Boolean).join("\n");
      const whatsappUrl = previewOnly ? null : `https://wa.me/923181230098?text=${encodeURIComponent(whatsappMessage)}`;
      setOrderResult({ order_number: data.order.order_number, total_pkr: data.order.total_pkr, preview_only: previewOnly, whatsapp_url: whatsappUrl, whatsapp_message: whatsappMessage });
      setOrderMessageCopied(false);
      setCart([]);
      setCheckout({ customer_name: "", phone: "", area: "", address: "", notes: "" });
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function productCard(product: Product, index: number, compact = false) {
    const sizeIndex = selectedSizes[product.slug] ?? 0;
    return (
      <article className={`fragrance-card reveal scroll-reveal ${compact ? "arrival-card" : ""}`} key={product.slug}>
        <div className="fragrance-art">
          {product.isNew && <span className="new-label">JUST ARRIVED</span>}
          <img src={`/images/${product.slug}.webp`} alt={product.name} loading={index < 5 ? "eager" : "lazy"} />
          <button className="discover-spray-trigger" type="button" onClick={() => { setDiscoveryProduct(product); setSprayActivated(false); setVisibleNoteCount(0); }} aria-label={`Explore the fragrance notes for ${product.name}`}>EXPLORE SCENT <span>✦</span></button>
          <span className="art-index">{String(index + 1).padStart(2, "0")}</span>
        </div>
        <div className="fragrance-info">
          <div className="fragrance-name-row"><div><h3>{product.name}</h3><p>{product.category === "exclusive" ? "EXCLUSIVE COLLECTION" : "EVERYDAY COLLECTION"}</p></div><span className="fragrance-price">{money(product.prices[sizeIndex])}</span></div>
          <div className="size-picker" aria-label={`Choose size for ${product.name}`}>
            {sizes.map((size, i) => <button type="button" key={size} aria-pressed={sizeIndex === i} onClick={() => setSelectedSizes((current) => ({ ...current, [product.slug]: i }))}>{size} ml</button>)}
          </div>
          <button className="add-button" type="button" onClick={() => add(product)}>ADD TO BAG <span>↗</span></button>
        </div>
      </article>
    );
  }

  return (
    <main className="plum-store reference-store">
      <div className="topline reference-announcement">
        <span>WELCOME TO AVIDEZURI</span><span>COMPLIMENTARY FRAGRANCE DISCOVERY</span><span>CASH ON DELIVERY ACROSS KARACHI</span>
      </div>
      <header className="plum-header reference-header">
        <button className="mobile-menu-trigger" type="button" onClick={() => document.getElementById("reference-mobile-nav")?.classList.toggle("is-open")} aria-label="Open navigation">☰</button>
        <a className="plum-logo" href="#top" aria-label="Avidezuri home"><img src="/black%20logo.png" alt="Avidezuri Customized Perfume" /></a>
        <nav aria-label="Main navigation" className="reference-main-nav">
          <a href="#top">HOME</a>
          <a href="#collection" onClick={() => setCategory("all")}>PERFUMES <span>⌄</span></a>
          <a href="#collection" onClick={() => setCategory("exclusive")}>EXCLUSIVE</a>
          <a href="#collection" onClick={() => setCategory("budget")}>EVERYDAY</a>
          <a href="#arrivals">NEW ARRIVALS</a>
          <a href="/track-order.html">TRACK ORDER</a>
        </nav>
        <div className="reference-header-actions">
          <button type="button" className="reference-search-trigger" onClick={() => { document.getElementById("collection")?.scrollIntoView({behavior:"smooth"}); window.setTimeout(() => document.getElementById("fragrance-search")?.focus(),350); }} aria-label="Search fragrances">⌕</button>
          <button className="bag-trigger" type="button" onClick={() => setCartOpen(true)} aria-label={`Open bag, ${itemCount} items`}>BAG <span>{itemCount}</span></button>
        </div>
      </header>
      <nav id="reference-mobile-nav" className="reference-mobile-nav" aria-label="Mobile navigation">
        <a href="#collection" onClick={() => setCategory("all")}>All perfumes</a><a href="#collection" onClick={() => setCategory("exclusive")}>Exclusive collection</a><a href="#collection" onClick={() => setCategory("budget")}>Everyday collection</a><a href="#arrivals">New arrivals</a><a href="/track-order.html">Track my order</a>
      </nav>
      <div className="reference-promo-strip"><span>THE AVIDEZURI EDIT</span><b>DISCOVER YOUR SIGNATURE SCENT</b><a href="#collection">SHOP THE COLLECTION →</a></div>

      <section className="reference-hero" id="top" aria-label="Avidezuri fragrance collection">
        <img className="reference-hero-image" src="/images/de-marj.webp" alt="Avidezuri fragrance campaign" fetchPriority="high" />
        <div className="reference-hero-shade" />
        <div className="reference-hero-copy">
          <p className="reference-kicker">AVIDEZURI · CUSTOMIZED PERFUME</p>
          <h1>Find the scent<br/><em>that stays.</em></h1>
          <p>Discover a considered collection of fragrances, crafted to become part of your signature.</p>
          <div className="reference-hero-actions"><a href="#collection" className="reference-primary-cta">SHOP ALL PERFUMES <span>→</span></a><a href="#arrivals" className="reference-secondary-cta">DISCOVER NEW ARRIVALS</a></div>
          {!christmasTime.expired && <div className="reference-campaign-note"><span>THE CHRISTMAS EDIT</span><b>Pairing offers automatically applied at checkout</b><small>30ml & 50ml · While stocks last</small></div>}
        </div>
        <div className="reference-hero-index"><span>01</span><i/> AVIDEZURI COLLECTION</div>
      </section>

      <section className="reference-benefits" aria-label="Shopping benefits">
        <div><b>01</b><span>CURATED FRAGRANCES</span></div><div><b>02</b><span>THREE SIZES · 30 / 50 / 100 ML</span></div><div><b>03</b><span>SECURE ORDER PLACEMENT</span></div><div><b>04</b><span>CASH ON DELIVERY</span></div>
      </section>

      <section className="reference-categories scroll-reveal">
        <div className="reference-section-title"><p>EXPLORE AVIDEZURI</p><h2>Find your <em>fragrance.</em></h2><span>Two collections. A signature for every moment.</span></div>
        <div className="reference-category-grid">
          <button type="button" className="reference-category-tile category-exclusive" onClick={() => {setCategory("exclusive");document.getElementById("collection")?.scrollIntoView({behavior:"smooth"});}}>
            <img src="/images/de-marj.webp" alt="Exclusive fragrance collection" loading="lazy"/><span className="reference-category-overlay"/><span className="reference-category-copy"><small>THE REFINED EDIT</small><strong>Exclusive<br/>Collection</strong><i>EXPLORE COLLECTION →</i></span>
          </button>
          <button type="button" className="reference-category-tile category-everyday" onClick={() => {setCategory("budget");document.getElementById("collection")?.scrollIntoView({behavior:"smooth"});}}>
            <img src="/images/de-wanted.webp" alt="Everyday fragrance collection" loading="lazy"/><span className="reference-category-overlay"/><span className="reference-category-copy"><small>MADE FOR EVERY DAY</small><strong>Everyday<br/>Collection</strong><i>EXPLORE COLLECTION →</i></span>
          </button>
        </div>
      </section>

      <section className="arrivals-section reference-bestsellers scroll-reveal" id="arrivals">
        <div className="reference-section-heading"><div><p>OUR MOST COVETED FRAGRANCES</p><h2>The curated <em>bestsellers.</em></h2></div><a href="#collection" onClick={() => setCategory("all")}>VIEW ALL PERFUMES →</a></div>
        <div className="reference-quick-tabs" aria-label="Bestseller categories">
          <button type="button" className={category==="all"?"active":""} onClick={()=>setCategory("all")}>ALL</button><button type="button" className={category==="budget"?"active":""} onClick={()=>setCategory("budget")}>EVERYDAY</button><button type="button" className={category==="exclusive"?"active":""} onClick={()=>setCategory("exclusive")}>EXCLUSIVE</button>
        </div>
        <div className="arrivals-track">{[...arrivals,...products.filter(p=>!p.isNew).slice(0,3)].slice(0,8).map((product,index)=>productCard(product,index,true))}</div>
      </section>

      <section className="collection-section reference-full-catalogue scroll-reveal" id="collection">
        <div className="reference-section-heading"><div><p>THE AVIDEZURI FRAGRANCE HOUSE</p><h2>Explore all <em>perfumes.</em></h2><span>Choose your collection, select your size and make it yours.</span></div>
          <label className="search-field"><span>⌕</span><input id="fragrance-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search fragrances" aria-label="Search fragrances"/></label>
        </div>
        <div className="reference-catalogue-toolbar"><div className="reference-quick-tabs" aria-label="Filter fragrances">
          {(["all","budget","exclusive"] as const).map(value=><button key={value} type="button" className={category===value?"active":""} onClick={()=>setCategory(value)}>{value==="all"?"ALL PERFUMES":value==="budget"?"EVERYDAY":"EXCLUSIVE"}</button>)}
        </div><span>{visibleProducts.length} FRAGRANCES</span></div>
        {visibleProducts.length?<div className="fragrance-grid">{visibleProducts.map((product,index)=>productCard(product,index))}</div>:<p className="no-results">No fragrance matches that search. Try another name.</p>}
      </section>

      <section className="reference-editorial-band scroll-reveal">
        <div className="editorial-image"><img src="/images/de-marj.webp" alt="Avidezuri signature fragrance" loading="lazy"/></div>
        <div className="editorial-copy"><p>THE ART OF YOUR SIGNATURE</p><h2>Made to be<br/><em>remembered.</em></h2><span>A scent is more than a finishing touch. It is a feeling, a first impression, and a memory that follows you.</span><a href="#collection">DISCOVER YOUR SCENT ↗</a></div>
      </section>
      <section className="reference-values scroll-reveal">
        <div className="values-heading"><p>THE AVIDEZURI PROMISE</p><h2>Thoughtful details.<br/><em>Beautifully personal.</em></h2></div>
        <div className="values-grid">
          <article><b>01</b><h3>Your scent, your choice</h3><p>Explore a varied fragrance wardrobe and choose the character that feels like you.</p></article>
          <article><b>02</b><h3>Made for your rhythm</h3><p>Choose 30ml, 50ml or 100ml to suit your everyday and special moments.</p></article>
          <article><b>03</b><h3>Easy ordering</h3><p>Build your bag online and share your delivery details in a simple checkout.</p></article>
          <article><b>04</b><h3>Pay on delivery</h3><p>Cash on delivery available across Karachi, with delivery fees shown by area.</p></article>
        </div>
      </section>
      <section className="reference-testimonials scroll-reveal">
        <p className="testimonial-kicker">THE SCENT JOURNAL</p><h2>Find a fragrance<br/><em>that feels like you.</em></h2>
        <div className="testimonial-rule"></div><p className="testimonial-note">A personal collection for the moments, moods and memories that make you unmistakably you.</p>
        <a href="#collection">EXPLORE THE COLLECTION ↗</a>
      </section>
      <section className="reference-faq scroll-reveal" id="faq">
        <div><p>HERE TO HELP</p><h2>Good to <em>know.</em></h2><span>Everything you need to know before your fragrance arrives.</span></div>
        <div className="faq-list">
          <details><summary>What fragrance sizes are available?</summary><p>Each fragrance is available in 30ml, 50ml and 100ml sizes. Select your preferred size on any product card.</p></details>
          <details><summary>Do you offer cash on delivery?</summary><p>Yes. Cash on delivery is available across Karachi. Your delivery fee is calculated from the area selected at checkout.</p></details>
          <details><summary>How do I place an order?</summary><p>Add your chosen fragrances to the bag, complete your delivery details and submit your order. You can then continue to WhatsApp with your order summary.</p></details>
          <details><summary>How do the Christmas pairing offers work?</summary><p>Eligible pairs receive an automatic discount when both fragrances are from the same collection and the same size. The offer applies to 30ml and 50ml pairs; 100ml is excluded.</p></details>
          <details><summary>How can I track my order?</summary><p>Use the Track Order link in the navigation and enter your order details to check its progress.</p></details>
        </div>
      </section>
      <section className="reference-story scroll-reveal">
        <div><p>THE AVIDEZURI EXPERIENCE</p><h2>A fragrance is<br/>a memory <em>in the making.</em></h2></div>
        <div><p>Discover a scent that reflects your style. Select from 30ml, 50ml or 100ml, place your order online and pay conveniently on delivery.</p><a href="#collection">FIND YOUR SIGNATURE →</a></div>
      </section>
      <section className="story-section scroll-reveal" id="how-to-order">
        <div className="story-label">THE EXPERIENCE</div><div className="story-content"><p className="eyebrow">SIMPLE. PERSONAL. YOURS.</p><h2>Your fragrance journey,<br/><em>made effortless.</em></h2><p>Choose your scent, select your preferred size, share your delivery details and enjoy cash on delivery across Karachi.</p><div className="order-steps"><div><b>01</b><strong>Choose your scent</strong><span>Explore the full collection.</span></div><div><b>02</b><strong>Place your order</strong><span>Share your delivery details securely.</span></div><div><b>03</b><strong>Pay on delivery</strong><span>Cash on delivery across Karachi.</span></div></div></div><div className="story-monogram">A<span>.</span></div>
      </section>
      <footer className="plum-footer reference-footer"><div className="reference-footer-top"><div><p>THE AVIDEZURI EDIT</p><h2>Your next signature<br/><em>starts here.</em></h2><a href="#collection">SHOP FRAGRANCES ↗</a></div><div className="footer-links"><strong>EXPLORE</strong><a href="#top">Home</a><a href="#collection">All perfumes</a><a href="#arrivals">New arrivals</a><a href="#faq">FAQs</a></div><div className="footer-links"><strong>ASSISTANCE</strong><a href="/track-order.html">Track order</a><a href="https://wa.me/923181230098" target="_blank" rel="noreferrer">WhatsApp support</a><span>Karachi, Pakistan</span></div></div><a className="footer-mark" href="#top"><img src="/black%20logo.png" alt="Avidezuri"/></a><p>AVIDEZURI · CUSTOMIZED PERFUME</p><a href="https://wa.me/923181230098" target="_blank" rel="noreferrer">WHATSAPP · 0318 1230098</a><span>© {new Date().getFullYear()} AVIDEZURI</span></footer>

      {cartOpen && <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false); }}>
        <aside className="order-drawer" role="dialog" aria-modal="true" aria-label="Your order">
          <div className="drawer-heading"><div><p className="eyebrow">YOUR SELECTION</p><h2>Your order <em>({itemCount})</em></h2></div><button type="button" onClick={() => setCartOpen(false)} aria-label="Close order">×</button></div>
          {orderResult ? <div className="order-success"><p className="eyebrow">{orderResult.preview_only ? "PREVIEW ORDER SAVED" : "ORDER SAVED"}</p><h3>{orderResult.preview_only ? "Your preview order has been recorded." : "Thank you. Your order has been saved."}</h3><strong>{orderResult.order_number}</strong><p>Total: {money(orderResult.total_pkr)} · Cash on delivery</p>{orderResult.preview_only ? <small>This test order is saved in the isolated preview database only. It has not been sent to the live store or WhatsApp.</small> : <><div className="whatsapp-order-instruction"><strong>ONE LAST STEP — SEND YOUR ORDER</strong><p>Your order is saved on our website, but Avidezuri has not received your WhatsApp message yet. Tap below, then press <b>Send</b> in WhatsApp to notify us.</p></div><a className="submit-order" href={orderResult.whatsapp_url || "https://wa.me/923181230098"} target="_blank" rel="noreferrer">OPEN WHATSAPP — SEND ORDER ↗</a><button type="button" className="submit-order" onClick={async () => { try { await navigator.clipboard.writeText(orderResult.whatsapp_message); setOrderMessageCopied(true); } catch { setCheckoutError("Copy is unavailable in this browser. Please use the WhatsApp button above."); } }}> {orderMessageCopied ? "ORDER DETAILS COPIED ✓" : "COPY ORDER DETAILS"}</button></>}<button type="button" className="submit-order" onClick={() => { setOrderResult(null); setCartOpen(false); }}>CONTINUE SHOPPING ↗</button></div> :
          !cart.length ? <div className="drawer-empty"><p>Your order is waiting for a signature scent.</p><button type="button" onClick={() => { setCartOpen(false); document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" }); }}>EXPLORE THE COLLECTION ↗</button></div> :
          <><div className="drawer-lines">{cart.map((line) => <div className="drawer-line" key={line.product.slug + line.sizeIndex}><img src={`/images/${line.product.slug}.webp`} alt={line.product.name} /><div className="drawer-line-info"><b>{line.product.name}</b><span>{sizes[line.sizeIndex]} ml · {money(line.product.prices[line.sizeIndex])}</span><div className="quantity-buttons"><button type="button" onClick={() => changeQuantity(line.product.slug, line.sizeIndex, -1)} aria-label="Decrease quantity">−</button><span>{line.quantity}</span><button type="button" onClick={() => changeQuantity(line.product.slug, line.sizeIndex, 1)} aria-label="Increase quantity">+</button></div></div><strong>{money(line.product.prices[line.sizeIndex] * line.quantity)}</strong></div>)}</div>
          {christmasOfferActive ? <p className="preview-note">Christmas bundle savings are applied automatically to every eligible pair (same size and collection).</p> : <p className="preview-note">Christmas bundle offers have ended. Regular prices apply.</p>}
          <div className="delivery-form"><p className="eyebrow">DELIVERY DETAILS</p>
            <label>Full name<input value={checkout.customer_name} onChange={(event) => setCheckout((current) => ({ ...current, customer_name: event.target.value }))} maxLength={100} autoComplete="name" placeholder="Your full name" /></label>
            <label>Contact number<input value={checkout.phone} onChange={(event) => setCheckout((current) => ({ ...current, phone: event.target.value }))} maxLength={30} inputMode="tel" autoComplete="tel" placeholder="03XX XXXXXXX" /></label>
            <label>Karachi delivery area<select value={checkout.area} onChange={(event) => setCheckout((current) => ({ ...current, area: event.target.value }))}><option value="">Select your area</option>{deliveryAreas.map((entry) => <option key={entry.area} value={entry.area}>{entry.area} · {money(entry.fee)} delivery</option>)}</select></label>
            <label>Complete delivery address<textarea value={checkout.address} onChange={(event) => setCheckout((current) => ({ ...current, address: event.target.value }))} maxLength={500} rows={3} autoComplete="street-address" placeholder="House / flat, street, block and nearby landmark" /></label>
            <label>Order notes <span className="optional">OPTIONAL</span><textarea value={checkout.notes} onChange={(event) => setCheckout((current) => ({ ...current, notes: event.target.value }))} maxLength={500} rows={2} placeholder="Any delivery instructions?" /></label>
          </div>
          <div className="drawer-totals"><div><span>Regular subtotal</span><strong>{money(regularSubtotal)}</strong></div>{christmasOfferActive && offerSavings > 0 && <div className="offer-saving"><span>Christmas bundle discount</span><strong>−{money(offerSavings)}</strong></div>}<div><span>Subtotal after offers</span><strong>{money(subtotal)}</strong></div><div><span>Delivery {checkout.area ? `· ${checkout.area}` : ""}</span><strong>{checkout.area ? money(deliveryFee) : "Select area"}</strong></div><div className="grand-total"><span>Total · Cash on delivery</span><strong>{money(orderTotal)}</strong></div></div>
          {checkoutError && <p className="form-error" role="alert">{checkoutError}</p>}<button type="button" className="submit-order" onClick={submitOrder} disabled={submitting}>{submitting ? "SAVING YOUR ORDER…" : "PLACE ORDER ↗"}</button>
          <p className="preview-note">Your order is securely recorded. Cash on delivery is available across Karachi.</p></>}
        </aside>
      </div>}

      {discoveryProduct && <div className="scent-discovery-backdrop" role="presentation" onClick={() => setDiscoveryProduct(null)}>
        <section className={`scent-discovery-modal ${sprayActivated ? "is-sprayed" : ""}`} role="dialog" aria-modal="true" aria-labelledby="scent-discovery-title" onClick={(event) => event.stopPropagation()}>
          <button className="scent-discovery-close" type="button" onClick={() => setDiscoveryProduct(null)} aria-label="Close fragrance discovery">×</button>
          <div className="scent-discovery-visual">
            <span className="scent-discovery-kicker">THE AVIDEZURI SCENT EXPERIENCE</span>
            <div className="scent-bottle-stage">
              <span className="scent-orbit scent-orbit-one" aria-hidden="true" />
              <span className="scent-orbit scent-orbit-two" aria-hidden="true" />
              <span className="scent-mist" aria-hidden="true">{Array.from({ length: 72 }, (_, index) => <i key={index} style={{ left: `${(index * 37) % 100}%`, bottom: `${(index * 53) % 55}%`, animationDelay: `${(index % 13) * 0.035}s` }} />)}</span>
              <img src={`/images/${discoveryProduct.slug}.webp`} alt={discoveryProduct.name} />
              <button className="scent-pump-button" type="button" onClick={() => { setVisibleNoteCount(0); setSprayActivated(false); window.setTimeout(() => setSprayActivated(true), 20); }} aria-label="Press the perfume pump to reveal its fragrance notes"><span className="pump-icon">⌁</span><b>{sprayActivated ? "SPRAY AGAIN" : "SPRAY HERE"}</b></button>
            </div>
            <p className="scent-discovery-hint">{sprayActivated ? "A fragrance unfolds in three layers." : "Press the atomizer to discover the fragrance."}</p>
          </div>
          <div className="scent-discovery-content">
            <p className="eyebrow">{discoveryProduct.category === "exclusive" ? "EXCLUSIVE COLLECTION" : "EVERYDAY COLLECTION"}</p>
            <h2 id="scent-discovery-title">{discoveryProduct.name}</h2>
            <p className="scent-discovery-intro">Press the atomizer to reveal the fragrance notes.</p>
            {(() => {
              const profile = scentProfiles[discoveryProduct.slug];
              if (!profile) return <p className="scent-note-disclaimer">Fragrance notes coming soon.</p>;
              return <div className={`scent-note-pyramid ${sprayActivated ? "notes-revealed" : ""}`}>
                {profile.top && <article className={visibleNoteCount >= 1 ? "note-layer-visible" : ""}><span>01 · THE FIRST IMPRESSION</span><h3>Top notes</h3><p>{profile.top.join(" · ")}</p></article>}
                {profile.heart && <article className={visibleNoteCount >= 2 ? "note-layer-visible" : ""}><span>02 · THE HEART</span><h3>Heart notes</h3><p>{profile.heart.join(" · ")}</p></article>}
                {profile.base && <article className={visibleNoteCount >= 3 ? "note-layer-visible" : ""}><span>03 · THE LASTING TRAIL</span><h3>Base notes</h3><p>{profile.base.join(" · ")}</p></article>}
                {profile.notes && <article className={visibleNoteCount >= 1 ? "note-layer-visible" : ""}><span>THE FRAGRANCE</span><h3>Listed notes</h3><p>{profile.notes.join(" · ")}</p></article>}
              </div>;
            })()}
            <div className="scent-discovery-footer"><strong>{money(discoveryProduct.prices[selectedSizes[discoveryProduct.slug] ?? 0])}</strong><button type="button" onClick={() => { add(discoveryProduct); setDiscoveryProduct(null); }}>ADD TO BAG ↗</button></div>
          </div>
        </section>
      </div>}
    </main>
  );
}
