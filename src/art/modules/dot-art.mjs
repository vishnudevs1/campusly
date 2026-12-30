// Campusly dot-matrix art. Lazy chunk: loaded with import("./dot-art.mjs").
// Draws an SVG silhouette as grey bars and dots; colour follows the pointer.
// Campusly dot-matrix engine. Shared by the demo and the static art exporter.
// Samples an SVG silhouette (alpha) on a grid and draws vertical bars + dots.
export const PALETTE = {
  coral: "#FF6B57", lime: "#C6F432", lilac: "#B69CFF", sky: "#5BC0FF", sun: "#FFC83D",
};
export const CATEGORY = { notes: "lilac", code: "lime", events: "coral", news: "sky", chat: "sun" };

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Rasterise an SVG string into an alpha mask of size w x h.
export async function maskFromSvg(svgText, w, h) {
  const img = new Image();
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgText);
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  const a = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3];
  return a;
}

// Build drawable primitives. Each column is split into vertical runs of filled cells.
// Long runs become thin bars; short runs and run ends become dots. Seeded, so static.
export function buildArt(mask, w, h, opts = {}) {
  const cell = opts.cell ?? 8;
  const rnd = mulberry32(opts.seed ?? 7);
  const cols = Math.floor(w / cell), rows = Math.floor(h / cell);
  const filled = (cx, cy) => {
    const x = Math.min(w - 1, Math.round(cx * cell + cell / 2));
    const y = Math.min(h - 1, Math.round(cy * cell + cell / 2));
    return mask[y * w + x] > 110;
  };
  const items = [];
  for (let cx = 0; cx < cols; cx++) {
    let run = [];
    const flush = () => {
      if (!run.length) return;
      const dotty = rnd() < 0.34;
      if (run.length >= 3 && !dotty) {
        // bar, sometimes split so the texture breathes
        const y0 = run[0], y1 = run[run.length - 1];
        if (run.length > 9 && rnd() < 0.5) {
          const cut = y0 + 2 + Math.floor(rnd() * (run.length - 4));
          items.push({ t: "bar", cx, y0, y1: cut - 1 });
          items.push({ t: "bar", cx, y0: cut + 1, y1 });
        } else items.push({ t: "bar", cx, y0, y1 });
      } else {
        for (const cy of run) items.push({ t: "dot", cx, cy });
      }
      run = [];
    };
    for (let cy = 0; cy < rows; cy++) {
      if (filled(cx, cy)) run.push(cy); else flush();
    }
    flush();
  }
  // background dot grid, very faint, only outside the motif
  const bg = [];
  for (let cx = 0; cx < cols; cx++) for (let cy = 0; cy < rows; cy++) if (!filled(cx, cy)) bg.push({ cx, cy });
  return { items, bg, cell, cols, rows };
}

export function itemCenter(it, cell) {
  if (it.t === "dot") return [it.cx * cell + cell / 2, it.cy * cell + cell / 2];
  return [it.cx * cell + cell / 2, ((it.y0 + it.y1 + 1) / 2) * cell];
}


export const MOTIFS = [{"name":"chai-cup","title":"Chai cup","short":"chai","category":"chat","svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" viewBox=\"0 0 256 256\"><title>Chai cup</title><path fill-rule=\"evenodd\" d=\"M52 104h132v14h-6l-8 78c-2 14-12 22-26 22H92c-14 0-24-8-26-22l-8-78h-6Zm8 18h116l-1 6H61Z\"/><path fill-rule=\"evenodd\" d=\"M180 126c34-4 46 20 38 40-6 16-22 22-42 18l2-14c12 2 22-2 25-11 4-11-3-21-23-19ZM40 226h156c-4 10-16 14-32 14H72c-16 0-28-4-32-14\"/><path fill=\"none\" stroke=\"#000\" stroke-linecap=\"round\" stroke-width=\"7\" d=\"M100 88c-8-12 8-20 0-34-4-8 2-14 4-18m28 54c-8-12 8-20 0-34-4-8 2-14 4-18\"/></svg>"},{"name":"laptop-code","title":"Laptop with code","short":"laptop","category":"code","svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" viewBox=\"0 0 256 256\"><title>Laptop with code bracket</title><path fill-rule=\"evenodd\" d=\"M52 52h152c6 0 10 4 10 10v114H42V62c0-6 4-10 10-10m4 14v96h144V66ZM24 182h208l8 18c2 6-2 10-8 10H24c-6 0-10-4-8-10Z\"/><path fill-rule=\"evenodd\" d=\"m104 90-26 24 26 24-8 8-34-32 34-32Zm48 0 26 24-26 24 8 8 34-32-34-32Zm-18-10 12 4-24 66-12-4Z\"/></svg>"},{"name":"notes-stack","title":"Stack of notes","short":"notes","category":"notes","svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" viewBox=\"0 0 256 256\"><title>Stack of notes</title><path fill-rule=\"evenodd\" d=\"M78 30h136c6 0 10 4 10 10v136c0 6-4 10-10 10H78c-6 0-10-4-10-10V40c0-6 4-10 10-10M60 40h162v142h-8V48H60Z\"/><path fill-rule=\"evenodd\" d=\"M56 48h140c6 0 10 4 10 10v138c0 6-4 10-10 10H56c-6 0-10-4-10-10V58c0-6 4-10 10-10m0 12v134h140V60Zm-18-2h166v144h-8V66H38Z\"/><path fill-rule=\"evenodd\" d=\"M36 66h140c6 0 10 4 10 10v140c0 6-4 10-10 10H36c-6 0-10-4-10-10V76c0-6 4-10 10-10m120 160 30-30v30ZM46 96h104v8H46Zm0 24h120v8H46Zm0 24h94v8H46Zm0 24h74v8H46Z\"/></svg>"},{"name":"pencil","title":"Pencil","short":"pencil","category":"notes","svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" viewBox=\"0 0 256 256\"><title>Pencil</title><path fill-rule=\"evenodd\" d=\"m40 216 12-40L176 52l28 28L80 204ZM170 58l28 28-6 6-28-28ZM50 186l20 20-6 4-18-18ZM182 46c8-8 20-8 28 0l12 12c8 8 8 20 0 28l-12-12Z\"/></svg>"},{"name":"event-ticket","title":"Event ticket","short":"ticket","category":"events","svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" viewBox=\"0 0 256 256\"><title>Event ticket</title><path fill-rule=\"evenodd\" d=\"M36 72h184c6 0 10 4 10 10v30c-12 0-20 8-20 16s8 16 20 16v30c0 6-4 10-10 10H36c-6 0-10-4-10-10v-30c12 0 20-8 20-16s-8-16-20-16V82c0-6 4-10 10-10m124 12h8v12h-8Zm0 22h8v12h-8Zm0 22h8v12h-8Zm0 22h8v12h-8Zm0 20h8v8h-8ZM92 96l8 18 20 2-15 13 5 19-18-10-18 10 5-19-15-13 20-2Z\"/></svg>"},{"name":"chat-bubble","title":"Chat bubble","short":"chat bubble","category":"chat","svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" viewBox=\"0 0 256 256\"><title>Chat bubble</title><path fill-rule=\"evenodd\" d=\"M56 44h144c16 0 28 12 28 28v68c0 16-12 28-28 28h-88l-40 40v-40H56c-16 0-28-12-28-28V72c0-16 12-28 28-28m20 48a12 12 0 1 0 24 0 12 12 0 1 0-24 0m40 0a12 12 0 1 0 24 0 12 12 0 1 0-24 0m40 0a12 12 0 1 0 24 0 12 12 0 1 0-24 0\"/></svg>"},{"name":"paper-plane","title":"Paper plane","short":"paper plane","category":"news","svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" viewBox=\"0 0 256 256\"><title>Paper plane</title><path fill-rule=\"evenodd\" d=\"m20 124 216-88-60 186-52-62Zm104 36L236 36l-90 140-10 38z\"/><path fill-rule=\"evenodd\" d=\"m124 160 22 16-10 38Z\"/></svg>"},{"name":"graduation-cap","title":"Graduation cap","short":"graduation cap","category":"events","svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" viewBox=\"0 0 256 256\"><title>Graduation cap</title><path fill-rule=\"evenodd\" d=\"m128 44 116 48-116 48L12 92Z\"/><path fill-rule=\"evenodd\" d=\"M64 118v48c0 18 28 32 64 32s64-14 64-32v-48l-64 26Zm158-18v50h8v-50Zm-8 50h24l6 34c0 8-36 8-36 0Z\"/></svg>"},{"name":"hawa-mahal","title":"Hawa Mahal","short":"Hawa Mahal","category":"news","svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" viewBox=\"0 0 256 256\"><title>Hawa Mahal, Jaipur</title><path fill-rule=\"evenodd\" d=\"M28 232v-82h16v-32h16V92h20V70h20V52h12V40h32v12h12v18h20v22h20v26h16v32h16v82Zm28-52v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14ZM44 216v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14ZM72 144v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm-92-26v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm28 0v-14a6 6 0 0 1 12 0v14Zm16 0v-14a6 6 0 0 1 12 0v14Zm-52-22V82a6 6 0 0 1 12 0v14Zm24 0V82a6 6 0 0 1 12 0v14Zm-20 136v-18a12 12 0 0 1 24 0v18Zm-4-192c0-16 32-16 32 0Zm13-18h6V12h-6Z\"/></svg>"}];
export const CAT = { notes: ["lilac", PALETTE.lilac], code: ["lime", PALETTE.lime], events: ["coral", PALETTE.coral], news: ["sky", PALETTE.sky], chat: ["sun", PALETTE.sun] };

export function mountDotArt(env) {
  const { root, isStatic, coarse } = env;
  const canvas = env.canvas || document.getElementById("art");
  const ctx = canvas.getContext("2d");
  const stage = env.stage || document.getElementById("stage");
  let art = null, motif = MOTIFS[0], W = 0, H = 0, dpr = 1;
  let pointer = null;
  let glow = { x: 0, y: 0, r: 0 };
  let reveal = null;
  let visible = true, raf = 0, last = 0;
  let artDirty = true;
  let pointerInside = false;
  let frames = 0;
  const dark = () => root.dataset.theme === "dark";

  async function loadMotif(m) {
    motif = m;
    const size = 512;
    const mask = await maskFromSvg(m.svg, size, size);
    art = buildArt(mask, size, size, { cell: 7, seed: m.name.length * 13 + m.name.charCodeAt(0) });
    const headline = document.getElementById("headline");
    if (headline) headline.textContent = "Move your cursor over the " + m.short;
    artDirty = true;
    scriptedReveal();
    schedule();
  }

  function resize() {
    const r = stage.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    artDirty = true;
    schedule();
  }

  function fit() {
    const s = Math.min(W, H) * 0.92;
    return { s, ox: (W - s) / 2 + W * 0.04, oy: (H - s) / 2, k: s / 512 };
  }

  function drawArt() {
    if (!art) return;
    frames++;
    const { ox, oy, k } = fit();
    const cell = art.cell * k;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = dark() ? "rgba(255,255,255,0.07)" : "rgba(22,21,20,0.07)";
    const g = cell;
    for (let x = g / 2; x < W; x += g) for (let y = g / 2; y < H; y += g) { ctx.beginPath(); ctx.arc(x, y, 1.1, 0, Math.PI * 2); ctx.fill(); }
    const grey = dark() ? "rgba(255,255,255,0.26)" : "rgba(22,21,20,0.22)";
    const color = CAT[motif.category][1];
    for (const it of art.items) {
      const [ax, ay] = itemCenter(it, art.cell);
      const x = ox + ax * k, y = oy + ay * k;
      let t = 0;
      if (glow.r > 0.5) {
        const d = Math.hypot(x - glow.x, y - glow.y);
        t = Math.max(0, Math.min(1, 1 - (d - glow.r * 0.55) / (glow.r * 0.45)));
      }
      if (reveal && reveal.alpha > 0) {
        const d = Math.hypot(x - reveal.x, y - reveal.y);
        const tt = Math.max(0, Math.min(1, 1 - (d - reveal.r * 0.55) / (reveal.r * 0.45))) * reveal.alpha;
        t = Math.max(t, tt);
      }
      ctx.fillStyle = t > 0.5 ? color : grey;
      if (it.t === "dot") {
        ctx.beginPath(); ctx.arc(x, y, cell * (0.3 + 0.06 * t), 0, Math.PI * 2); ctx.fill();
      } else {
        const bw = cell * 0.32, bh = (it.y1 - it.y0 + 1) * cell - cell * 0.36;
        ctx.beginPath(); ctx.roundRect(x - bw / 2, oy + (it.y0 * art.cell + art.cell * 0.18) * k, bw, bh, bw / 2); ctx.fill();
      }
    }
  }

  function scriptedReveal() {
    if (!art) return;
    const { ox, oy, s } = fit();
    if (isStatic()) { reveal = { x: ox + s * 0.5, y: oy + s * 0.55, r: s * 0.26, alpha: 1 }; return; }
    reveal = { x: ox + s * 0.5, y: oy + s * 0.55, r: s * 0.26, alpha: 0, start: performance.now() };
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const minDelta = coarse ? 1000 / 30 : 0;
    if (now - last < minDelta) { raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(64, now - (last || now));
    last = now;
    let animating = false;

    if (reveal && reveal.start) {
      const t = (now - reveal.start) / 1400;
      if (t >= 1 || isStatic()) { reveal = isStatic() ? { ...reveal, alpha: 1, start: 0 } : null; }
      else { reveal.alpha = t < 0.3 ? t / 0.3 : t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35; animating = true; }
      artDirty = true;
    }
    const targetR = pointer && pointerInside && !isStatic() ? Math.min(W, H) * 0.2 : 0;
    if (pointer) {
      const ease = isStatic() ? 1 : 1 - Math.pow(1 - 0.22, dt / 16.7);
      glow.x += (pointer.x - glow.x) * ease;
      glow.y += (pointer.y - glow.y) * ease;
    }
    const easeR = isStatic() ? 1 : 1 - Math.pow(1 - 0.12, dt / 16.7);
    if (Math.abs(glow.r - targetR) > 0.3) { glow.r += (targetR - glow.r) * easeR; animating = true; artDirty = true; }
    else glow.r = targetR;
    if (pointer && pointerInside && (Math.abs(glow.x - pointer.x) > 0.3 || Math.abs(glow.y - pointer.y) > 0.3)) { animating = true; artDirty = true; }

    if (artDirty) { drawArt(); artDirty = false; }
    if (animating) raf = requestAnimationFrame(frame);
  }
  function schedule() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); }

  function setPointer(e) {
    if (isStatic()) return;
    const r = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (!glow.r) { glow.x = pointer.x; glow.y = pointer.y; }
    pointerInside = true;
    artDirty = true;
    schedule();
  }
  stage.addEventListener("pointermove", setPointer);
  stage.addEventListener("pointerdown", setPointer);
  stage.addEventListener("pointerleave", () => { pointerInside = false; schedule(); });

  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) schedule();
  }, { threshold: 0.01 }).observe(stage);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) schedule(); });
  new ResizeObserver(resize).observe(stage);

  const motifBar = document.getElementById("motifs");
  if (motifBar) MOTIFS.forEach((m, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = m.title; b.setAttribute("aria-pressed", String(i === 0));
    b.addEventListener("click", () => {
      [...motifBar.children].forEach(c => c.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", "true");
      loadMotif(m);
    });
    motifBar.appendChild(b);
  });
  const chips = document.getElementById("chips");
  if (chips) for (const [cat, [hue]] of Object.entries(CAT)) {
    const c = document.createElement("span");
    c.className = "chip";
    c.style.cssText = "font:500 12px var(--sans);border:1px solid var(--line);border-radius:999px;padding:4px 9px;background:var(--bg)";
    c.innerHTML = '<i style="background:var(--' + hue + ')"></i>' + cat;
    chips.appendChild(c);
  }

  resize();
  const start = MOTIFS.find((m) => m.name === env.motif) || MOTIFS[0];
  const ready = loadMotif(start);
  return {
    ready,
    replay() { scriptedReveal(); schedule(); },
    refresh() { if (isStatic()) { pointerInside = false; glow.r = 0; scriptedReveal(); } artDirty = true; schedule(); },
    get motif() { return motif.name; },
    get frames() { return frames; },
    get running() { return raf !== 0; },
    get revealAlpha() { return reveal ? reveal.alpha : null; },
    get glowRadius() { return glow.r; },
  };
}
