import { gsap, ScrollTrigger, Lenis, SplitType } from './vendor-motion.js';

gsap.registerPlugin(ScrollTrigger);

export function mount(usePointer) {
  const lenis = new Lenis({ anchors: { offset: -78 }, smoothWheel: usePointer });
  function updateScroll(time) {
    lenis.raf(time * 1000);
  }
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(updateScroll);

  const titleLines = [...document.querySelectorAll('.hero-line')];
  const title = document.querySelector('.hero-title');
  const titleText = title.textContent.replace(/\s+/g, ' ').trim();
  title.setAttribute('aria-label', titleText);
  const split = new SplitType(titleLines, { types: 'chars', tagName: 'span' });
  titleLines.forEach((line) => line.setAttribute('aria-hidden', 'true'));

  const context = gsap.context(() => {
    gsap.from(split.chars, { yPercent: 31, opacity: 0, duration: .72, stagger: .017, ease: 'power3.out', clearProps: 'transform,opacity' });
    gsap.from('.hero-label, .hero-subtitle, .hero-intro, .actions', { y: 10, opacity: 0, duration: .55, delay: .11, stagger: .085, clearProps: 'transform,opacity' });

    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 94%',
      once: true,
      onEnter: (batch) => gsap.from(batch, { y: 16, opacity: .42, duration: .65, stagger: .09, ease: 'power2.out', clearProps: 'transform,opacity' }),
    });
    for (const art of document.querySelectorAll('.project-art')) {
      gsap.from(art, { clipPath: 'inset(3% 0 7% 0 round 10px)', duration: .75, clearProps: 'clipPath', scrollTrigger: { trigger: art, start: 'top 94%', once: true } });
    }
    const timeline = document.querySelector('.timeline');
    gsap.fromTo(timeline, { '--timeline-progress': 0 }, { '--timeline-progress': 1, ease: 'none', scrollTrigger: { trigger: timeline, start: 'top 87%', end: 'bottom 59%', scrub: true } });
  });

  const controls = new AbortController();
  const options = { signal: controls.signal, passive: true };
  const ring = document.querySelector('.cursor-ring');
  if (usePointer) {
    document.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      ring.style.translate = (event.clientX - 12.5) + 'px ' + (event.clientY - 12.5) + 'px';
      ring.classList.add('is-visible');
      ring.classList.toggle('is-link', Boolean(event.target.closest('button, a[href]')));
    }, options);
    document.documentElement.addEventListener('pointerleave', () => ring.classList.remove('is-visible'), options);

    for (const button of document.querySelectorAll('.magnetic')) {
      button.addEventListener('pointermove', (event) => {
        const box = button.getBoundingClientRect();
        gsap.to(button, { x: (event.clientX - box.left - box.width / 2) * .10, y: (event.clientY - box.top - box.height / 2) * .13, duration: .27, overwrite: 'auto' });
      }, options);
      button.addEventListener('pointerleave', () => gsap.to(button, { x: 0, y: 0, duration: .35, overwrite: 'auto', clearProps: 'transform' }), options);
    }
    for (const card of document.querySelectorAll('.project-art, [data-tilt]')) {
      card.addEventListener('pointermove', (event) => {
        const box = card.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width;
        const y = (event.clientY - box.top) / box.height;
        if (card.matches('[data-tilt]')) {
          card.style.setProperty('--tilt-x', (0.5 - y) * 7 + 'deg');
          card.style.setProperty('--tilt-y', (x - 0.5) * 7 + 'deg');
        } else {
          card.style.setProperty('--art-x', x * 100 + '%');
          card.style.setProperty('--art-y', y * 100 + '%');
        }
      }, options);
      card.addEventListener('pointerleave', () => {
        card.style.removeProperty('--tilt-x');
        card.style.removeProperty('--tilt-y');
      }, options);
    }
  }
  document.fonts.ready.then(() => {
    if (!controls.signal.aborted) ScrollTrigger.refresh();
  });
  return () => {
    controls.abort();
    ring.classList.remove('is-visible');
    for (const item of document.querySelectorAll('.magnetic')) {
      gsap.killTweensOf(item);
      gsap.set(item, { clearProps: 'transform' });
    }
    for (const item of document.querySelectorAll('[data-tilt]')) {
      item.style.removeProperty('--tilt-x');
      item.style.removeProperty('--tilt-y');
    }
    gsap.ticker.remove(updateScroll);
    lenis.destroy();
    context.revert();
    split.revert();
    title.removeAttribute('aria-label');
    titleLines.forEach((line) => line.removeAttribute('aria-hidden'));
  };
}
