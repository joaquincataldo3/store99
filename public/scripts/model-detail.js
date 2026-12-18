// ===== GALERÍA =====
// La pista se desliza con el dedo; flechas y miniaturas la mueven a la misma posición
const track = document.getElementById('galleryTrack');
const thumbs = [...document.querySelectorAll('#galleryThumbs button')];

if (track && thumbs.length) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;

  const setCurrent = (index) => {
    current = index;
    thumbs.forEach((thumb, i) => {
      if (i === index) thumb.setAttribute('aria-current', 'true');
      else thumb.removeAttribute('aria-current');
    });
  };

  const goTo = (index, smooth = true) => {
    const next = (index + thumbs.length) % thumbs.length;
    const isNeighbour = Math.abs(next - current) === 1;
    setCurrent(next);
    track.scrollTo({
      left: next * track.clientWidth,
      behavior: smooth && isNeighbour && !reducedMotion.matches ? 'smooth' : 'instant'
    });
  };

  thumbs.forEach((thumb, index) => thumb.addEventListener('click', () => goTo(index)));
  document.getElementById('prevPhoto').addEventListener('click', () => goTo(current - 1));
  document.getElementById('nextPhoto').addEventListener('click', () => goTo(current + 1));

  track.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    goTo(current + (e.key === 'ArrowRight' ? 1 : -1));
  });

  // Al terminar de deslizar, marca la miniatura de la foto que quedó a la vista
  let scrollTimer;
  track.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => setCurrent(Math.round(track.scrollLeft / track.clientWidth)), 100);
  }, { passive: true });

  // Al girar el celular o cambiar el ancho, se queda en la misma foto
  let width = track.clientWidth;
  new ResizeObserver(() => {
    if (track.clientWidth === width) return;
    width = track.clientWidth;
    clearTimeout(scrollTimer);
    goTo(current, false);
  }).observe(track);
}

// ===== ELIMINAR (solo administradores) =====
const deleteBtn = document.getElementById('deleteModel');
const modal = document.getElementById('deleteModal');
const confirmBtn = document.getElementById('confirmDelete');
const cancelBtn = document.getElementById('cancelDelete');

deleteBtn?.addEventListener('click', () => { modal.style.display = 'flex'; });
cancelBtn?.addEventListener('click', () => { modal.style.display = 'none'; });

confirmBtn?.addEventListener('click', async () => {
  try {
    const modelId = deleteBtn.dataset.modelId;
    const response = await fetch(`/api/model/${modelId}`, {
      method: 'DELETE'
    });
    if (response.ok) {
      alert('Eliminado correctamente');
      const categoryId = deleteBtn.dataset.categoryId || '1';
      window.location.href = `/zapatillas-encargue?categoryId=${categoryId}`;
    } else {
      alert('Error al eliminar');
    }
  } catch (error) {
    console.error('Error:', error);
    alert('Error de conexión');
  } finally {
    modal.style.display = 'none';
  }
});
