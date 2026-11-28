// Quote form: no server needed — builds a message and opens WhatsApp or the email app.
const form = document.getElementById('oferte');
const PHONE = '355682000246';
const EMAIL = 'gjergji.konstruksion@gmail.com';

if (form) {
  let via = 'wa';
  form.querySelectorAll('button[type="submit"]').forEach((b) =>
    b.addEventListener('click', () => { via = b.dataset.via; })
  );

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    const name = form.elements.emri;
    if (!d.emri.trim()) {
      name.focus();
      name.setAttribute('aria-invalid', 'true');
      name.style.borderColor = '#FF5A1F';
      return;
    }
    name.removeAttribute('aria-invalid');
    name.style.borderColor = '';

    const lines = [
      'Përshëndetje Gjergji Konstruksion,',
      'Dëshiroj një ofertë për një strukturë çeliku.',
      '',
      `Emri: ${d.emri}`,
      `Lloji: ${d.lloji}`,
      d.permasat && `Përmasat: ${d.permasat} m`,
      d.lartesia && `Lartësia: ${d.lartesia} m`,
      d.vendi && `Vendndodhja: ${d.vendi}`,
      d.mesazh && `\n${d.mesazh}`,
    ].filter(Boolean);
    const text = lines.join('\n');

    if (via === 'mail') {
      const subject = `Kërkesë oferte — ${d.lloji}`;
      window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
    } else {
      window.open(`https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    }
  });
}
