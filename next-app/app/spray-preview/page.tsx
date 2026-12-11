"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

type Product = { name: string; slug: string };
type Profile = { top?: string[]; heart?: string[]; base?: string[]; notes?: string[] };

const products: Product[] = [
  { name: "DE MARJ", slug: "de-marj" }, { name: "DE IGNITE OUD", slug: "de-ignite-oud" },
  { name: "DE SUMMER OUD", slug: "de-summer-oud" }, { name: "DE WANTED", slug: "de-wanted" },
  { name: "DE NIGHT", slug: "de-night" }, { name: "DE FLORA", slug: "de-flora" },
  { name: "DE SWIM", slug: "de-swim" }, { name: "DE CREVENTUS", slug: "de-creventus" },
  { name: "DE MOVEMENT", slug: "de-movement" }, { name: "DE ANGEL", slug: "de-angel" },
  { name: "DE ALEE’SHA", slug: "de-aleesha" }, { name: "DE BOMB", slug: "de-bomb" },
  { name: "DE OCEAN", slug: "de-ocean" }, { name: "IN DE SEA", slug: "in-de-sea" },
  { name: "DE SAV WILD", slug: "de-sav-wild" }, { name: "DE TRUE BOND", slug: "de-true-bond" },
  { name: "DE AQUA", slug: "de-aqua" }, { name: "DE CRISTAL ROUGE", slug: "de-cristal-rouge" },
  { name: "DE DESIRE", slug: "de-desire" }, { name: "DE WOMEN", slug: "de-women" },
  { name: "DE LEATHER", slug: "de-leather" }, { name: "DE FANTASY", slug: "de-fantasy" },
  { name: "DE MOUNTAIN", slug: "de-mountain" }, { name: "DE BLACK", slug: "de-black" },
  { name: "DE NOIR", slug: "de-noir" },
];

// These are the note lists already assigned to the Avidezuri catalogue.
// Products without a formal pyramid remain a single "Listed notes" group.
const profiles: Record<string, Profile> = {
  "de-marj": { top:["Oud","Honey","Elemi","Pink Pepper","Nutmeg","Bergamot","Mandarin"], heart:["Cashmere Wood","Saffron","Orange Blossom","Jasmine","Cinnamon","Patchouli","Vetiver"], base:["Agarwood","Leather","Amber","Raspberry","Sandalwood","Ambergris","Musk","Oakmoss","Violet","Pear"] },
  "de-ignite-oud": { top:["Leather","Geranium"], heart:["Patchouli","Cedar"], base:["Amber","Sandalwood","Musk","Moss"] },
  "de-summer-oud": { top:["Saffron","Mandarin Orange","Incense","Cypriol"], heart:["Rose","Amber","Cashmere Wood","Patchouli","Caramel"], base:["Oud","Leather","Musk","Oakmoss","Vetiver"] },
  "de-wanted": { top:["Lemon","Ginger","Lavender","Mint"], heart:["Apple","Guatemalan Cardamom","Juniper","Geranium"], base:["Tonka Bean","Amberwood","Haitian Vetiver"] },
  "de-night": { notes:["Caramel","Vanilla","Orange","Sandalwood"] },
  "de-flora": { top:["Peony","Citruses","Mandarin Orange"], heart:["Osmanthus","Rose"], base:["Sandalwood","Patchouli"] },
  "de-swim": { notes:["Sicilian Orange","Bergamot","Mandarin Orange","Ambergris","Ginger"] },
  "de-creventus": { top:["Grapefruit","Bergamot","Pink Pepper","Black Currant","Pineapple","Nutmeg","Cloves"], heart:["Ginger","Cinnamon","Citron","Cardamom","Rose"], base:["Patchouli","Vetiver","Oakmoss","Ambroxan","Sandalwood","Musk","Tonka","Evernyl"] },
  "de-movement": { top:["Bergamot","Freesia","Pineapple","Magnolia","Peach"], heart:["Lily-of-the-Valley","Hyacinth","Jasmine","Iris","Violet","Rose"], base:["Oakmoss","Jasmine","Cedar","Musk","Sandalwood"] },
  "de-angel": { top:["Cognac"], heart:["Cinnamon","Tonka Bean","Oak","Hedione"], base:["Vanilla","Praline","Sandalwood","Candied Almond"] },
  "de-aleesha": { top:["Apple","Italian Lemon","Sicilian Bergamot","Star Anise"], heart:["Plum","Orange Blossom","Cardamom"], base:["Musk","Amber","Driftwood","Moss"] },
  "de-bomb": { top:["Passionfruit","Grapefruit","Pineapple","Tangerine","Big Strawberry"], heart:["Peony","Vanilla Orchid","Red Berries","Jasmine","Lily-of-the-Valley"], base:["Musk","Woody Notes","Oakmoss"] },
  "de-ocean": { top:["Galbanum","Bergamot","Basil","Orange Blossom","Lemon","Peach"], heart:["Lily","Lily-of-the-Valley","Jasmine","Orris Root","Rose","Ylang-Ylang"], base:["Oakmoss","Cedar","Vetiver","Sandalwood","Musk","Amber"] },
  "in-de-sea": { top:["Grapefruit","Lemon","Mint","Pink Pepper"], heart:["Ginger","Nutmeg","Jasmine","Iso E Super"], base:["Incense","Cedar","Vetiver","Sandalwood","Patchouli","Labdanum","White Musk"] },
  "de-sav-wild": { top:["Tobacco Leaf","Spicy Notes"], heart:["Vanilla","Cacao","Tonka Bean","Tobacco Blossom"], base:["Dried Fruits","Woody Notes"] },
  "de-true-bond": { top:["Orange","Wormwood"], heart:["Freesia","Agarwood","Patchouli","Blackcurrant"], base:["Musk","Woody Notes","Tobacco","Amber"] },
  "de-aqua": { notes:["Popcorn","Vanilla","Ylang-Ylang","Coconut","Peach","Orange Blossom","White Musk","Sandalwood","Amberwood","Ambrette"] },
  "de-cristal-rouge": { top:["Bitter Almond","Saffron"], heart:["Cedar","Jasmine"], base:["Woody Notes","Ambergris","Musk"] },
  "de-desire": { top:["Lychee","Mandarin Orange","Bergamot","Lotus"], heart:["Marine Notes","Orange","Brazilian Rosewood"], base:["Tonka Bean","Musk","Amber","Benzoin"] },
  "de-women": { top:["Vodka","White Musk"], heart:["Peony","Violet","Osmanthus","Iris"], base:["Woody Notes","Crystal Amber","Cinnamon"] },
  "de-leather": { top:["Raspberry","Saffron","Thyme"], heart:["Olibanum","Jasmine"], base:["Leather","Suede","Woody Notes","Amber"] },
  "de-fantasy": { top:["Citron","Calabrian Bergamot","Sicilian Orange"], heart:["Tunisian Neroli","Nigerian Ginger","Ceylon Cinnamon"], base:["Chinese Black Tea","Ambroxan","Guaiac Wood","Olibanum"] },
  "de-mountain": { top:["Bergamot","Mandarin Orange"], heart:["Green Tea","Black Currant"], base:["Musk","Petitgrain","Sandalwood","Galbanum"] },
  "de-black": { top:["Pear","Pink Pepper","Orange Blossom"], heart:["Coffee","Jasmine","Bitter Almond","Licorice"], base:["Vanilla","Patchouli","Cashmere Wood","Cedar"] },
  "de-noir": { notes:["Agarwood (Oud)","Rose","Raspberry","Saffron","Amberwood","Benzoin","Birch","Incense","Geranium"] },
};

const tiers = [
  { key: "top", title: "Top notes", eyebrow: "01 · THE FIRST IMPRESSION", tint: "rgba(218,188,128,.30)" },
  { key: "heart", title: "Heart notes", eyebrow: "02 · THE HEART", tint: "rgba(212,168,164,.28)" },
  { key: "base", title: "Base notes", eyebrow: "03 · THE LASTING TRAIL", tint: "rgba(182,146,108,.30)" },
] as const;

type Particle = { x:number; y:number; vx:number; vy:number; size:number; alpha:number; life:number; max:number; color:string };

export default function SprayPreviewPage() {
  const [selectedSlug, setSelectedSlug] = useState("de-wanted");
  const [visibleCount, setVisibleCount] = useState(0);
  const [flatRevealed, setFlatRevealed] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const nozzleRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timersRef = useRef<number[]>([]);
  const frameRef = useRef<number | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const product = products.find((item) => item.slug === selectedSlug) ?? products[3];
  const profile = profiles[selectedSlug] ?? {};
  const hasPyramid = Boolean(profile.top || profile.heart || profile.base);
  const noteGroups = hasPyramid ? tiers.filter((tier) => profile[tier.key]?.length) : [];

  const stopAnimation = useCallback(() => {
    timersRef.current.forEach(window.clearTimeout);
    timersRef.current = [];
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    particlesRef.current = [];
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const resize = () => {
      const rect = stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const context = canvas.getContext("2d");
      context?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => stopAnimation(), [stopAnimation]);

  const spray = () => {
    stopAnimation();
    setVisibleCount(0);
    setFlatRevealed(false);
    const stage = stageRef.current;
    const anchor = nozzleRef.current;
    const canvas = canvasRef.current;
    if (!stage || !anchor || !canvas) return;
    const stageRect = stage.getBoundingClientRect();
    const nozzleRect = anchor.getBoundingClientRect();
    const origin = { x: nozzleRect.left - stageRect.left + nozzleRect.width / 2, y: nozzleRect.top - stageRect.top + nozzleRect.height / 2 };
    const mobile = window.innerWidth <= 720;
    const colors = ["255,252,245", "229,210,174", "242,232,216", "255,255,255"];
    // A broad, high-volume atomizer burst: across the full notes column on desktop,
    // and upward over the complete notes stack on mobile.
    particlesRef.current = Array.from({ length: 620 }, () => {
      const angle = (mobile ? -Math.PI / 2 : -0.04) + (Math.random() - .5) * (mobile ? 1.18 : 1.02);
      const speed = 5.5 + Math.random() * 10.5;
      const delay = Math.random() * 22;
      return { x:origin.x, y:origin.y, vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed, size:2+Math.random()*17, alpha:0, life:-delay, max:85+Math.random()*95, color:colors[Math.floor(Math.random()*colors.length)] };
    });
    const context = canvas.getContext("2d");
    if (context) {
      const draw = () => {
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const rect = stage.getBoundingClientRect();
        ctx.clearRect(0,0,rect.width,rect.height);
        const particles = particlesRef.current;
        for (let i=particles.length-1;i>=0;i--) {
          const p=particles[i];
          if (p.life < 0) { p.life++; continue; }
          p.life++; p.vx*=.982; p.vy=p.vy*.982-.008; p.x+=p.vx; p.y+=p.vy; p.size+=.19;
          const progress=p.life/p.max;
          p.alpha=progress<.16?.62*(progress/.16):.62*Math.pow(1-(progress-.16)/.84,1.35);
          if(progress>=1){particles.splice(i,1);continue;}
          const gradient=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.size);
          gradient.addColorStop(0,`rgba(${p.color},${p.alpha})`);
          gradient.addColorStop(.55,`rgba(${p.color},${p.alpha*.45})`);
          gradient.addColorStop(1,`rgba(${p.color},0)`);
          ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();
        }
        if(particles.length) frameRef.current=requestAnimationFrame(draw);
        else { frameRef.current=null; ctx.clearRect(0,0,rect.width,rect.height); }
      };
      frameRef.current=requestAnimationFrame(draw);
    }
    if (hasPyramid) {
      noteGroups.forEach((tier,index) => {
        timersRef.current.push(window.setTimeout(() => setVisibleCount(index + 1), 600 + index * 1150));
      });
    } else {
      timersRef.current.push(window.setTimeout(() => setFlatRevealed(true), 600));
    }
  };

  const changeProduct = (slug: string) => {
    stopAnimation();
    setVisibleCount(0);
    setFlatRevealed(false);
    setSelectedSlug(slug);
  };

  return (
    <main className="spray-preview-page">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Inter:wght@300;400;500;600&display=swap');
        .spray-preview-page{min-height:100vh;padding:34px 22px 50px;background:radial-gradient(circle at 50% 30%,#fffdf9 0%,#f2ece3 100%);color:#221f1c;font-family:Inter,Arial,sans-serif}
        .sp-heading{text-align:center;margin:0 auto 24px}.sp-heading h1{font:500 clamp(29px,4vw,42px)/1.05 'Cormorant Garamond',Georgia,serif;letter-spacing:.11em;margin:0}.sp-heading p{font-size:9px;letter-spacing:.28em;color:#8a7c6d;margin:10px 0 0}
        .sp-select-row{display:flex;justify-content:center;align-items:center;gap:12px;margin:0 auto 18px;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#837365}
        .sp-select-row select{max-width:240px;border:1px solid #d8c5a8;border-radius:30px;padding:10px 15px;background:#fffdf9;color:#332b25;font:11px Inter,Arial}
        .sp-stage{position:relative;isolation:isolate;width:min(100%,900px);min-height:550px;margin:0 auto;border:1px solid rgba(197,164,114,.25);border-radius:20px;background:linear-gradient(145deg,rgba(255,255,255,.82),rgba(247,242,234,.62));box-shadow:0 24px 60px rgba(34,31,28,.06);overflow:hidden;display:grid;grid-template-columns:.92fr 1.08fr;align-items:center;padding:36px 42px;gap:24px}
        .sp-canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:6}
        .sp-bottle-col{position:relative;z-index:4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;min-width:0}
        .sp-bottle-frame{position:relative;width:min(100%,260px);height:405px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 15px 18px rgba(34,31,28,.10))}
        .sp-bottle-img{width:100%;height:100%;object-fit:contain;display:block;background:transparent;mix-blend-mode:multiply;filter:contrast(1.08) saturate(1.04)}
        .sp-nozzle{position:absolute;top:23%;left:50%;width:2px;height:2px;transform:translate(-50%,-50%);pointer-events:none}
        .sp-pump{position:absolute;top:23%;left:50%;transform:translate(-50%,-50%);z-index:7;white-space:nowrap;border:1px solid #c5a472;border-radius:999px;background:rgba(255,253,249,.94);color:#514337;padding:9px 13px;box-shadow:0 5px 18px rgba(34,31,28,.12);font:600 9px Inter,Arial;letter-spacing:.17em;cursor:pointer;animation:spPulse 1.5s ease-in-out infinite}
        @keyframes spPulse{50%{opacity:.58;box-shadow:0 0 22px rgba(197,164,114,.55)}}
        .sp-bottle-hint{margin:0;color:#8b7c6c;font:italic 13px 'Cormorant Garamond',Georgia,serif;text-align:center}
        .sp-notes{position:relative;z-index:4;display:flex;flex-direction:column;gap:15px;min-width:0}
        .sp-notes-heading{margin:0 0 2px;color:#827568;font:italic 15px 'Cormorant Garamond',Georgia,serif}
        .sp-note-card{position:relative;overflow:visible;padding:17px 21px;border-radius:14px;background:rgba(255,253,249,.76);border:1px solid rgba(197,164,114,.32);box-shadow:0 10px 28px rgba(34,31,28,.04);opacity:0;transform:translate(-35px,28px) scale(.97);filter:blur(3px);transition:opacity 1.15s ease,transform 1.35s cubic-bezier(.22,1,.36,1),filter 1.1s ease}
        .sp-note-card:before{content:"";position:absolute;inset:-12px;border-radius:24px;background:radial-gradient(circle at 20% 50%,var(--wisp),transparent 70%);filter:blur(14px);z-index:-1;pointer-events:none}
        .sp-note-card.visible{opacity:1;transform:translate(0,0) scale(1);filter:blur(0)}
        .sp-note-card small{display:flex;align-items:center;gap:8px;margin-bottom:6px;color:#b18d5c;font-size:9px;letter-spacing:.18em;text-transform:uppercase}
        .sp-note-card small:before{content:"";width:17px;height:1px;background:#c5a472}
        .sp-note-card h2{margin:0 0 4px;font:500 24px/1.05 'Cormorant Garamond',Georgia,serif}
        .sp-note-card p{margin:0;color:#63584d;font:400 15px/1.55 'Cormorant Garamond',Georgia,serif}
        .sp-flat-notes{padding:23px;border:1px solid rgba(197,164,114,.32);background:rgba(255,253,249,.76);border-radius:14px;opacity:0;transform:translateY(22px);transition:opacity 1s,transform 1.2s}
        .sp-flat-notes.visible{opacity:1;transform:none}.sp-flat-notes small{color:#b18d5c;letter-spacing:.18em;font-size:9px}.sp-flat-notes p{font:22px/1.45 'Cormorant Garamond',Georgia,serif;margin:8px 0 0}
        .sp-footer{text-align:center;color:#9b8977;font-size:9px;letter-spacing:.17em;margin:19px auto 0}
        @media(max-width:720px){.spray-preview-page{padding:25px 13px 35px}.sp-stage{grid-template-columns:1fr;min-height:720px;padding:25px 17px 30px;gap:18px}.sp-notes{order:1;gap:10px}.sp-bottle-col{order:2;gap:14px}.sp-bottle-frame{height:340px;width:220px}.sp-note-card{padding:13px 16px;transform:translateY(25px) scale(.97)}.sp-note-card h2{font-size:21px}.sp-note-card p{font-size:14px}.sp-nozzle,.sp-pump{top:23%}}
        @media(prefers-reduced-motion:reduce){.sp-pump{animation:none}.sp-note-card,.sp-flat-notes{transition:none}}
      `}</style>
      <header className="sp-heading"><h1>THE ART OF FRAGRANCE</h1><p>AVIDEZURI · SCENT DISCOVERY</p></header>
      <div className="sp-select-row"><label htmlFor="sp-product">Preview bottle</label><select id="sp-product" value={selectedSlug} onChange={(event) => changeProduct(event.target.value)}>{products.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></div>
      <section className="sp-stage" ref={stageRef}>
        <canvas className="sp-canvas" ref={canvasRef} aria-hidden="true" />
        <div className="sp-bottle-col">
          <div className="sp-bottle-frame">
            <img className="sp-bottle-img" src={`/images/${product.slug}.webp`} alt="Avidezuri perfume bottle" />
            <span className="sp-nozzle" ref={nozzleRef} />
            <button className="sp-pump" type="button" onClick={spray}>✦ &nbsp; SPRAY HERE</button>
          </div>
          <p className="sp-bottle-hint">Press the atomizer to reveal the fragrance</p>
        </div>
        <div className="sp-notes" aria-live="polite">
          <p className="sp-notes-heading">A fragrance, revealed in layers</p>
          {hasPyramid ? noteGroups.map((tier,index) => <article key={tier.key} className={`sp-note-card ${visibleCount > index ? "visible" : ""}`} style={{"--wisp":tier.tint} as CSSProperties}>
            <small>{tier.eyebrow}</small><h2>{tier.title}</h2><p>{profile[tier.key]?.join(" · ")}</p>
          </article>) : <article className={`sp-flat-notes ${flatRevealed ? "visible" : ""}`}><small>THE FRAGRANCE · LISTED NOTES</small><p>{(profile.notes ?? []).join(" · ")}</p></article>}

        </div>
      </section>
      <p className="sp-footer">INTERACTIVE PREVIEW · YOUR LIVE STOREFRONT IS UNCHANGED</p>
    </main>
  );
}
