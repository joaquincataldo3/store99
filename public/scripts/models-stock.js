const toggle = document.getElementById('filterToggle');
const options = document.getElementById('sizeOptions');
const label = document.getElementById('filterLabel');
const clear = document.getElementById('filterClear');

if (toggle) {
  const buttons = [...options.querySelectorAll('.filter-btn')];
  const shoes = [...document.querySelectorAll('.shoe')];
  const selected = new Set();

  const update = () => {
    buttons.forEach(btn => btn.setAttribute('aria-pressed', String(selected.has(btn.dataset.size))));

    shoes.forEach(shoe => {
      const sizes = shoe.dataset.sizes.split(' ');
      shoe.hidden = selected.size > 0 && !sizes.some(size => selected.has(size));
      shoe.querySelectorAll('.shoe-size').forEach(tag => tag.classList.toggle('active', selected.has(tag.dataset.size)));
    });

    // Con el filtro cerrado se sigue viendo qué talle está elegido
    const names = buttons.map(btn => btn.dataset.size).filter(size => selected.has(size));
    label.textContent = names.length ? `Talle ${names.join(', ')} US` : 'Filtrar por talle';
    clear.hidden = names.length === 0;
  };

  toggle.addEventListener('click', () => {
    options.hidden = !options.hidden;
    toggle.setAttribute('aria-expanded', String(!options.hidden));
  });

  buttons.forEach(btn => btn.addEventListener('click', () => {
    const { size } = btn.dataset;
    if (!selected.delete(size)) selected.add(size);
    update();
  }));

  clear.addEventListener('click', () => {
    selected.clear();
    update();
    toggle.focus();
  });
}
