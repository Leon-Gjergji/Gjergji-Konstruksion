// Shared behaviour for every page: mobile menu, header colour, reveal-on-scroll, counters, project rail.

const hdr = document.querySelector('.hdr');
const nav = document.querySelector('.nav');
const menuBtn = document.querySelector('.menu-btn');

// --- Mobile menu ---
if (menuBtn && nav) {
  const icon = menuBtn.querySelector('use');
  const setOpen = (open) => {
    nav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    icon.setAttribute('href', open ? '#i-x' : '#i-menu');
  };
  menuBtn.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
  nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
}

// --- Header: background after scrolling, white text over dark sections ---
const darkSections = [...document.querySelectorAll('[data-theme="dark"]')];
function updateHeader() {
  if (!hdr) return;
  hdr.classList.toggle('scrolled', window.scrollY > 40);
  const probe = 34; // y-position of the header's middle
  let onDark = false;
  for (const s of darkSections) {
    const r = s.getBoundingClientRect();
    if (r.top <= probe && r.bottom >= probe) { onDark = true; break; }
  }
  // The 3D hall fades to dark at its end — main thread tells us via a data flag.
  if (document.body.dataset.forceDark === '1') onDark = true;
  hdr.classList.toggle('on-dark', onDark);
}
window.addEventListener('scroll', updateHeader, { passive: true });
window.addEventListener('resize', updateHeader);
window.addEventListener('gk:header', updateHeader);
updateHeader();

// --- Reveal on scroll + count-up numbers ---
const fmt = (n, sep) => (sep ? Math.round(n).toLocaleString('de-DE').replace(/\./g, ' ') : String(Math.round(n)));
function countUp(el) {
  const target = Number(el.dataset.count);
  const sep = el.dataset.sep === '1';
  const t0 = performance.now();
  const dur = 1600;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(target * e, sep);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const revealEls = document.querySelectorAll('.reveal, .bp-draw');
if ('IntersectionObserver' in window && !reduced) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      e.target.querySelectorAll('[data-count]').forEach(countUp);
      io.unobserve(e.target);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
  revealEls.forEach((el) => io.observe(el));
} else {
  revealEls.forEach((el) => {
    el.classList.add('in');
    el.querySelectorAll('[data-count]').forEach((c) => (c.textContent = fmt(Number(c.dataset.count), c.dataset.sep === '1')));
  });
}

// --- Project rail arrows ---
const rail = document.querySelector('.rail');
document.querySelectorAll('.rail-ctrl button').forEach((b) => {
  b.addEventListener('click', () => {
    if (!rail) return;
    const card = rail.querySelector('.pcard');
    const step = card ? card.getBoundingClientRect().width + 18 : 400;
    rail.scrollBy({ left: step * Number(b.dataset.dir), behavior: reduced ? 'auto' : 'smooth' });
  });
});
