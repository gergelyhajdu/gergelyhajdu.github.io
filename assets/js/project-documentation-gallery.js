(() => {
  const gallery = document.querySelector('[data-project-gallery]');
  if (!gallery) return;

  const track = gallery.querySelector('[data-project-track]');
  const slides = [...gallery.querySelectorAll('.project-gallery-slide')];
  const prev = gallery.querySelector('.project-gallery-prev');
  const next = gallery.querySelector('.project-gallery-next');
  const currentEl = gallery.querySelector('[data-project-current]');
  const totalEl = gallery.querySelector('[data-project-total]');
  const toolbarTitle = gallery.querySelector('[data-project-toolbar-title]');
  const toolbarDescription = gallery.querySelector('[data-project-toolbar-description]');
  const lightbox = document.querySelector('[data-project-lightbox]');
  const lightboxImage = lightbox?.querySelector('[data-project-lightbox-image]');
  const lightboxTitle = lightbox?.querySelector('[data-project-lightbox-title]');
  const lightboxDescription = lightbox?.querySelector('[data-project-lightbox-description]');
  const lightboxCurrentEl = lightbox?.querySelector('[data-project-lightbox-current]');
  const lightboxTotalEl = lightbox?.querySelector('[data-project-lightbox-total]');
  const lightboxPrev = lightbox?.querySelector('.project-lightbox-prev');
  const lightboxNext = lightbox?.querySelector('.project-lightbox-next');
  const closeButtons = lightbox ? [...lightbox.querySelectorAll('[data-project-close]')] : [];
  let current = 0;
  let lastFocus = null;
  let touchStartX = null;

  if (!slides.length) return;
  totalEl.textContent = String(slides.length);
  if (lightboxTotalEl) lightboxTotalEl.textContent = String(slides.length);

  function slideData(index) {
    const slide = slides[index];
    const img = slide.querySelector('img');
    return {
      img,
      title: slide.dataset.projectTitle || img?.alt || '',
      description: slide.dataset.projectDescription || ''
    };
  }

  function updateToolbar() {
    const { title, description } = slideData(current);
    if (toolbarTitle) toolbarTitle.textContent = `${current + 1}. ${title}`;
    if (toolbarDescription) toolbarDescription.textContent = description;
  }

  function update() {
    track.style.transform = `translateX(-${current * 100}%)`;
    currentEl.textContent = String(current + 1);
    prev.disabled = current === 0;
    next.disabled = current === slides.length - 1;
    updateToolbar();
  }

  function goTo(index) {
    current = Math.max(0, Math.min(slides.length - 1, index));
    update();
    if (lightbox && !lightbox.hidden) syncLightbox();
  }

  function syncLightbox() {
    if (!lightboxImage) return;
    const { img, title, description } = slideData(current);
    lightboxImage.src = img.currentSrc || img.src;
    lightboxImage.alt = img.alt || '';
    if (lightboxTitle) lightboxTitle.textContent = `${current + 1}. ${title}`;
    if (lightboxCurrentEl) lightboxCurrentEl.textContent = String(current + 1);
    if (lightboxDescription) lightboxDescription.textContent = description;
    if (lightboxPrev) lightboxPrev.disabled = current === 0;
    if (lightboxNext) lightboxNext.disabled = current === slides.length - 1;
  }

  function openLightbox(index, trigger) {
    if (!lightbox) return;
    lastFocus = trigger || document.activeElement;
    current = index;
    update();
    syncLightbox();
    lightbox.hidden = false;
    document.body.classList.add('project-lightbox-open');
    lightbox.querySelector('.project-lightbox-close')?.focus();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.classList.remove('project-lightbox-open');
    if (lightboxImage) lightboxImage.removeAttribute('src');
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  prev.addEventListener('click', () => goTo(current - 1));
  next.addEventListener('click', () => goTo(current + 1));

  slides.forEach((slide, index) => {
    slide.querySelector('.project-gallery-open')?.addEventListener('click', (event) => openLightbox(index, event.currentTarget));
  });

  closeButtons.forEach(button => button.addEventListener('click', closeLightbox));
  lightboxPrev?.addEventListener('click', () => goTo(current - 1));
  lightboxNext?.addEventListener('click', () => goTo(current + 1));

  gallery.querySelector('.project-gallery-viewport')?.addEventListener('touchstart', (event) => {
    touchStartX = event.touches[0]?.clientX ?? null;
  }, { passive: true });

  gallery.querySelector('.project-gallery-viewport')?.addEventListener('touchend', (event) => {
    if (touchStartX == null) return;
    const endX = event.changedTouches[0]?.clientX ?? touchStartX;
    const delta = endX - touchStartX;
    touchStartX = null;
    if (Math.abs(delta) < 45) return;
    if (delta < 0) goTo(current + 1); else goTo(current - 1);
  }, { passive: true });

  document.addEventListener('keydown', (event) => {
    const isOpen = lightbox && !lightbox.hidden;
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      closeLightbox();
      return;
    }
    if (event.key === 'ArrowLeft' && (isOpen || gallery.matches(':hover'))) {
      event.preventDefault();
      goTo(current - 1);
    }
    if (event.key === 'ArrowRight' && (isOpen || gallery.matches(':hover'))) {
      event.preventDefault();
      goTo(current + 1);
    }
  });

  update();
})();
