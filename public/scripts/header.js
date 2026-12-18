const burger = document.getElementById('burger');
const nav = document.getElementById('mainNav');

const setMenu = (open) => {
  nav.classList.toggle('open', open);
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
};

if (burger && nav) {
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('open')));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setMenu(false);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.site-header')) setMenu(false);
  });

  // Marca la sección actual
  nav.querySelectorAll('a').forEach(link => {
    if (link.pathname === location.pathname && link.search === location.search) {
      link.setAttribute('aria-current', 'page');
    }
  });
}
