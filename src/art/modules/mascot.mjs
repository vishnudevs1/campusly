// Campusly mascot. Lazy chunk: loaded with import("./mascot.mjs").
// Corner help button: blinks, eyes follow the pointer, click cycles expressions.
export const MASCOTS = {"idle":"<rect x=\"84\" y=\"92\" width=\"22\" height=\"52\" rx=\"11\" fill=\"#161514\"/><rect x=\"150\" y=\"92\" width=\"22\" height=\"52\" rx=\"11\" fill=\"#161514\"/>","blink":"<rect x=\"80\" y=\"114\" width=\"30\" height=\"9\" rx=\"4.5\" fill=\"#161514\"/><rect x=\"146\" y=\"114\" width=\"30\" height=\"9\" rx=\"4.5\" fill=\"#161514\"/>","happy":"<path d=\"M80 126 C86 104 108 104 114 126\" fill=\"none\" stroke=\"#161514\" stroke-width=\"12\" stroke-linecap=\"round\"/><path d=\"M146 126 C152 104 174 104 180 126\" fill=\"none\" stroke=\"#161514\" stroke-width=\"12\" stroke-linecap=\"round\"/>","sleepy":"<path d=\"M80 112 C88 124 106 124 114 112\" fill=\"none\" stroke=\"#161514\" stroke-width=\"11\" stroke-linecap=\"round\"/><path d=\"M146 112 C154 124 172 124 180 112\" fill=\"none\" stroke=\"#161514\" stroke-width=\"11\" stroke-linecap=\"round\"/><path d=\"M196 70 h18 l-18 20 h18\" fill=\"none\" stroke=\"#161514\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" opacity=\"0.7\"/>","curious":"<rect x=\"82\" y=\"80\" width=\"26\" height=\"62\" rx=\"13\" fill=\"#161514\"/><rect x=\"150\" y=\"98\" width=\"20\" height=\"44\" rx=\"10\" fill=\"#161514\"/><circle cx=\"95\" cy=\"96\" r=\"5\" fill=\"#FFF8EC\"/><path d=\"M78 66 C86 58 100 58 108 64\" fill=\"none\" stroke=\"#161514\" stroke-width=\"7\" stroke-linecap=\"round\"/>","wink":"<rect x=\"84\" y=\"92\" width=\"22\" height=\"52\" rx=\"11\" fill=\"#161514\"/><path d=\"M146 122 C152 108 174 108 180 122\" fill=\"none\" stroke=\"#161514\" stroke-width=\"12\" stroke-linecap=\"round\"/>","typing":"<rect x=\"86\" y=\"84\" width=\"20\" height=\"40\" rx=\"10\" fill=\"#161514\"/><rect x=\"150\" y=\"84\" width=\"20\" height=\"40\" rx=\"10\" fill=\"#161514\"/><circle cx=\"98\" cy=\"160\" r=\"9\" fill=\"#161514\"/><circle cx=\"128\" cy=\"160\" r=\"9\" fill=\"#161514\" opacity=\"0.65\"/><circle cx=\"158\" cy=\"160\" r=\"9\" fill=\"#161514\" opacity=\"0.35\"/>"};

export function mountMascot(env) {
  const { isStatic } = env;
  const eyesG = env.eyes || document.getElementById("mascotEyes");
  const btn = env.button || document.getElementById("mascotBtn");
  const EXPRESSIONS = ["idle", "happy", "curious", "wink", "typing", "sleepy"];
  let expr = "idle", exprIdx = 0, blinking = false, nextBlink = performance.now() + 2400;
  let look = { x: 0, y: 0, tx: 0, ty: 0 };
  let raf = 0, last = 0, blinkTimer = 0, renders = 0;

  function eyeMarkup() {
    const state = blinking && (expr === "idle" || expr === "curious") ? "blink" : expr;
    return MASCOTS[state] || MASCOTS.idle;
  }
  function renderEyes() {
    renders++;
    eyesG.innerHTML = eyeMarkup();
    eyesG.setAttribute("transform", "translate(" + look.x.toFixed(2) + " " + look.y.toFixed(2) + ")");
    btn.setAttribute("aria-label", "Help. Mascot, " + (blinking ? "blink" : expr));
  }
  function frame(now) {
    raf = 0;
    if (document.hidden) return;
    const dt = Math.min(64, now - (last || now));
    last = now;
    if (isStatic()) {
      blinking = false; look.x = look.y = look.tx = look.ty = 0;
      renderEyes();
      return; // static: no loop
    }
    if (now > nextBlink && !blinking) {
      blinking = true;
      blinkTimer = setTimeout(() => { blinking = false; renderEyes(); }, 140);
      nextBlink = now + 2600 + Math.random() * 3200;
    }
    const e = 1 - Math.pow(1 - 0.18, dt / 16.7);
    look.x += (look.tx - look.x) * e;
    look.y += (look.ty - look.y) * e;
    renderEyes();
    if (expr === "typing") {
      const dots = eyesG.querySelectorAll("circle");
      dots.forEach((d, i) => { const p = (Math.sin(now / 180 - i * 0.9) + 1) / 2; d.setAttribute("opacity", (0.3 + 0.7 * p).toFixed(2)); d.setAttribute("cy", (160 - p * 5).toFixed(1)); });
    }
    raf = requestAnimationFrame(frame);
  }
  function schedule() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }

  addEventListener("pointermove", (e) => {
    if (isStatic()) return;
    const r = btn.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const dx = e.clientX - cx, dy = e.clientY - cy;
    const d = Math.hypot(dx, dy) || 1;
    const m = Math.min(1, d / 300) * 14;
    look.tx = (dx / d) * m; look.ty = (dy / d) * m;
    schedule();
  }, { passive: true });
  btn.addEventListener("click", () => { exprIdx = (exprIdx + 1) % EXPRESSIONS.length; expr = EXPRESSIONS[exprIdx]; renderEyes(); schedule(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) schedule(); });

  const row = document.getElementById("mascotRow");
  if (row) ["idle", "blink", "happy", "sleepy", "curious", "wink", "typing"].forEach(s => {
    const f = document.createElement("figure");
    f.innerHTML = '<svg viewBox="0 0 256 256" aria-hidden="true"><use href="#mascot-' + s + '"/></svg><figcaption>' + s + '</figcaption>';
    row.appendChild(f);
  });

  renderEyes();
  schedule();
  return {
    refresh() { if (isStatic()) { clearTimeout(blinkTimer); } schedule(); },
    get expr() { return expr; },
    get look() { return { x: look.x, y: look.y }; },
    get transform() { return eyesG.getAttribute("transform"); },
    get running() { return raf !== 0; },
    get renders() { return renders; },
  };
}
