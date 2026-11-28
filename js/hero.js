// 01 · HERO — the tower crane carries the last "I" of GJERGJI (an HEA beam) and lowers it into place.
// Plain DOM + CSS transforms, no 3D library, so it works on every phone.
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

function progressOf(el) {
  const r = el.getBoundingClientRect();
  const total = r.height - window.innerHeight;
  return total > 0 ? clamp(-r.top / total) : 0;
}
function inView(el, margin = 0) {
  const r = el.getBoundingClientRect();
  return r.bottom > -margin && r.top < window.innerHeight + margin;
}

// =====================================================================
// 01 · HERO CRANE
// =====================================================================
function createHero() {
  const sec = document.querySelector('.hero');
  if (!sec) return null;
  const pin = sec.querySelector('.hero-pin');
  const $ = (s) => pin.querySelector(s);
  const trolley = $('.trolley'), cable = $('.cable'), hook = $('.hook'), slings = $('.slings'), beam = $('.beam');
  const slot = $('.slot'), stamp = $('.stamp'), pct = $('.hero-pct'), bar = $('.hero-meter .bar i'), tag = $('.beam-tag');
  const s1 = slings.querySelector('.s1'), s2 = slings.querySelector('.s2');
  const pend = $('.pendants'), jib = $('.jib'), mast = $('.mast'), word = $('.wordmark');
  hook.style.transformOrigin = '50% 0';
  slings.style.transformOrigin = '50% 0';
  const HOOK_H = 30;
  let L = null;
  let vel = 0, lastP = 0;

  function fitWord() {
    word.style.fontSize = '';
    const avail = pin.clientWidth - 2 * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pad')) || 20);
    const w = word.scrollWidth;
    if (w > avail) word.style.fontSize = (parseFloat(getComputedStyle(word).fontSize) * avail / w) + 'px';
  }
  function layout() {
    fitWord();
    const P = pin.getBoundingClientRect();
    const sr = slot.getBoundingClientRect();
    const jr = jib.getBoundingClientRect();
    const mr = mast.getBoundingClientRect();
    L = {
      jibY: jr.bottom - P.top,
      slotX: sr.left - P.left + sr.width / 2,
      slotY: sr.top - P.top,
      slotR: sr.right - P.left,
      w: sr.width, h: sr.height,
      mastX: mr.left - P.left + mr.width / 2,
      jibL: jr.left - P.left, jibR: jr.right - P.left,
      wordTop: word.getBoundingClientRect().top - P.top,
    };
    L.slingH = Math.max(16, L.w * 0.42);
    // Where does the beam start? Above the wordmark if there is room, otherwise just right of the slot
    // (it then travels left into its own column, never crossing the other letters).
    const need = 9 + 44 + HOOK_H + L.slingH + L.h + 18;
    L.above = L.wordTop - L.jibY >= need;
    L.startX = L.above
      ? L.mastX + (L.slotX - L.mastX) * 0.4
      : Math.min(L.jibR - L.w / 2 - 6, L.slotR + L.w / 2 + 34);
    beam.style.width = L.w + 'px';
    beam.style.height = L.h + 'px';
    slings.setAttribute('width', L.w);
    slings.setAttribute('height', L.slingH);
    slings.style.width = L.w + 'px';
    slings.style.height = L.slingH + 'px';
    [[s1, 0.12], [s2, 0.88]].forEach(([l, f]) => {
      l.setAttribute('x1', L.w / 2); l.setAttribute('y1', 0);
      l.setAttribute('x2', L.w * f); l.setAttribute('y2', L.slingH);
    });
    const ax = ((L.mastX - L.jibL) / (L.jibR - L.jibL)) * 100;
    pend.innerHTML = `<line x1="${ax}" y1="3" x2="0.3" y2="72"/><line x1="${ax}" y1="3" x2="99.7" y2="72"/><line x1="${ax}" y1="3" x2="${(ax + 100) / 2}" y2="72"/>`;
    const pinW = P.width;
    if (L.slotR + 14 + stamp.offsetWidth < pinW - 8) {
      stamp.style.left = L.slotR + 14 + 'px';
      stamp.style.top = L.slotY + 'px';
    } else {
      stamp.style.left = Math.min(pinW - stamp.offsetWidth - 8, L.slotX - stamp.offsetWidth / 2) + 'px';
      stamp.style.top = L.slotY - stamp.offsetHeight - 10 + 'px';
    }
  }

  function update(p, time) {
    if (!L) return;
    if (reduced) p = 1;
    vel = lerp(vel, p - lastP, 0.1); lastP = p;
    const a = ease(clamp(p / 0.32));
    const b = ease(clamp((p - 0.26) / 0.5));
    const c = easeOut(clamp((p - 0.8) / 0.14));
    const P0y = L.jibY + 9;
    const tx = lerp(L.startX, L.slotX, a);
    const topStart = P0y + 48 + HOOK_H + L.slingH;
    const beamTop = lerp(topStart, L.slotY, b);

    // pendulum swing — strongest while the trolley travels, zero once seated
    let amp = 0;
    if (!reduced && b < 1) amp = (1.1 + Math.min(4, Math.abs(vel) * 700)) * (1 - smooth(0.8, 1, b));
    const th = (amp * Math.sin(time * 0.0021) * Math.PI) / 180;
    const sin = Math.sin(th), cos = Math.cos(th);

    const carryCable = beamTop - L.slingH - HOOK_H - P0y;
    const hookTop = lerp(beamTop - L.slingH - HOOK_H, P0y + 36, c);
    const Lc = c > 0 ? hookTop - P0y : carryCable;

    trolley.style.transform = `translate3d(${tx}px,0,0)`;
    cable.style.height = Math.max(0, Lc) + 'px';
    cable.style.transform = `translate3d(${tx}px,${P0y}px,0) rotate(${th}rad)`;
    hook.style.transform = `translate3d(${tx - Lc * sin}px,${P0y + Lc * cos}px,0) rotate(${th}rad)`;
    const sd = Lc + HOOK_H;
    slings.style.transform = `translate3d(${tx - sd * sin - L.w / 2}px,${P0y + sd * cos}px,0) rotate(${th}rad)`;
    slings.style.opacity = String(1 - clamp(c * 4));
    const bd = beamTop - P0y;
    const bx = c > 0 ? L.slotX : tx - bd * sin;
    const by = c > 0 ? L.slotY : P0y + bd * cos;
    beam.style.transform = `translate3d(${bx - L.w / 2}px,${by}px,0) rotate(${c > 0 ? 0 : th}rad)`;
    tag.style.opacity = String(1 - smooth(0.4, 0.8, b));
    slot.style.opacity = String(1 - smooth(0.9, 1, b));
    stamp.classList.toggle('show', c > 0.35);
    const k = Math.round(clamp(p / 0.85) * 100);
    pct.textContent = k + '%';
    bar.style.width = k + '%';
  }

  layout();
  return { sec, layout, update };
}


const hero = createHero();
if (hero) {
  const relayout = () => hero.layout();
  window.addEventListener('resize', relayout);
  window.addEventListener('orientationchange', () => setTimeout(relayout, 250));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  window.addEventListener('load', relayout);
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  let cur = progressOf(hero.sec);
  const tick = (time) => {
    const target = progressOf(hero.sec);
    cur = reduced ? target : lerp(cur, target, coarse ? 0.3 : 0.14);
    if (Math.abs(cur - target) < 0.0004) cur = target;
    if (inView(hero.sec, 100)) hero.update(cur, time);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
