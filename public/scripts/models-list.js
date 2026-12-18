const buttons = [...document.querySelectorAll('#brandFilter .filter-btn')];
const shoes = [...document.querySelectorAll('.shoe')];

const filterBy = (brand) => {
  buttons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.brand === brand)));
  shoes.forEach(shoe => { shoe.hidden = brand !== '' && shoe.dataset.brand !== brand; });
};

buttons.forEach(btn => btn.addEventListener('click', () => filterBy(btn.dataset.brand)));

// Llega con la marca ya elegida desde el inicio (?marca=nike)
const brandParam = new URLSearchParams(location.search).get('marca')?.toLowerCase();
if (buttons.some(btn => btn.dataset.brand === brandParam)) filterBy(brandParam);
