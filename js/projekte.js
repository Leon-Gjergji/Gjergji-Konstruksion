// Project filter chips (Kapanone, Industriale, Ferma, Kulla, Terasa)
const buttons = document.querySelectorAll('.filters button');
const cards = document.querySelectorAll('.pgrid .pcard');

buttons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    buttons.forEach((b) => b.classList.toggle('active', b === btn));
    cards.forEach((c) => {
      const types = c.dataset.type.split(' ');
      c.classList.toggle('hide', f !== 'all' && !types.includes(f));
      c.classList.add('in'); // make sure filtered-in cards are visible
    });
  });
});
