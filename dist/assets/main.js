import { identity, projects } from './content.js';

const siteHeader = document.querySelector('.site-header');
const navToggle = document.querySelector('.menu-toggle');
const navMenu = document.querySelector('#nav-menu');
const navLinks = [...navMenu.querySelectorAll('a[href^="#"]')];
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(pointer: fine)');

const roleStrip = document.querySelector('.role-strip');
const roleTrack = roleStrip.querySelector('.role-track');
const rolePause = roleStrip.querySelector('.role-pause');
const repeatedRoles = roleTrack.firstElementChild.cloneNode(true);
repeatedRoles.setAttribute('aria-hidden', 'true');
roleTrack.append(repeatedRoles);

function syncRoleMotion() {
  const animate = !motionPreference.matches;
  roleStrip.classList.toggle('is-animated', animate);
  rolePause.hidden = !animate;
  repeatedRoles.hidden = !animate;
}
rolePause.addEventListener('click', () => {
  const paused = roleStrip.classList.toggle('is-paused');
  rolePause.setAttribute('aria-label', paused ? 'Play role animation' : 'Pause role animation');
});
motionPreference.addEventListener('change', syncRoleMotion);
syncRoleMotion();

function setMenu(open) {
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  navMenu.classList.toggle('is-open', open);
}

navToggle.addEventListener('click', () => setMenu(navToggle.getAttribute('aria-expanded') === 'false'));
navMenu.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && navMenu.classList.contains('is-open')) {
    setMenu(false);
    navToggle.focus();
  }
});

const sections = navLinks.map((link) => document.querySelector(link.hash));
let navFrame = 0;
function updateActiveLink() {
  navFrame = 0;
  siteHeader.classList.toggle('is-scrolled', scrollY > 16);
  const anchor = Math.min(innerHeight * .34, 240);
  let active = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= anchor) active = section;
  }
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 3) active = sections.at(-1);
  for (const link of navLinks) {
    if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
function scheduleActiveLink() {
  if (!navFrame) navFrame = requestAnimationFrame(updateActiveLink);
}
window.addEventListener('scroll', scheduleActiveLink, { passive: true });
window.addEventListener('resize', scheduleActiveLink);
scheduleActiveLink();

const workList = document.querySelector('#work-list');
for (const [index, project] of projects.entries()) {
  const card = document.createElement('article');
  const number = String(index + 1).padStart(2, '0');
  const projectAction = project.url
    ? '<a class="button button-outline project-button magnetic" target="_blank" rel="noopener noreferrer">View Project <i data-lucide="move-up-right"></i></a>'
    : '<button class="button button-outline project-button magnetic" type="button" aria-haspopup="dialog">View Project <i data-lucide="move-up-right"></i></button>';
  const imageWidth = project.imageWidth ?? 1050;
  const imageHeight = project.imageHeight ?? 700;
  card.className = 'project';
  card.style.setProperty('--tone', project.tone);
  card.setAttribute('data-reveal', '');
  card.innerHTML = `
    <figure class="project-art">
      <img class="project-image" width="${imageWidth}" height="${imageHeight}" loading="lazy" decoding="async" alt="">
      <figcaption></figcaption>
    </figure>
    <div class="project-body">
      <p class="project-index"><b>${number}</b><span></span></p>
      <h3 class="display project-title"></h3>
      <p class="project-description"></p>
      <p class="project-role"><strong>My role</strong> <span></span></p>
      <ul class="tags flex flex-wrap"></ul>
      ${projectAction}
    </div>`;
  const art = card.querySelector('.project-art');
  const image = art.querySelector('img');
  image.alt = project.imageAlt;
  if (project.imageFile) {
    image.src = 'assets/' + project.imageFile;
  } else {
    image.sizes = '(max-width: 760px) 90vw, 48vw';
    image.srcset = `assets/${project.id}-600.jpg 600w, assets/${project.id}-1050.jpg 1050w`;
    image.src = `assets/${project.id}-600.jpg`;
  }
  if (project.imageFit === 'contain') {
    const backdrop = project.imageFile ? 'assets/' + project.imageFile : 'assets/' + project.id + '-600.jpg';
    art.classList.add('is-contained');
    art.style.setProperty('--art-src', 'url("' + new URL(backdrop, document.baseURI).href + '")');
  }
  art.querySelector('figcaption').textContent = project.imageCaption ?? 'Illustrative mockup';
  card.querySelector('.project-index span').textContent = project.category;
  card.querySelector('.project-title').textContent = project.title;
  card.querySelector('.project-description').textContent = project.description;
  card.querySelector('.project-role span').textContent = '· ' + project.role;
  fillList(card.querySelector('.tags'), project.tags);
  const action = card.querySelector('.project-button');
  action.setAttribute('aria-label', 'View project: ' + project.title);
  if (project.url) action.href = project.url;
  else action.addEventListener('click', () => openProject(project));
  workList.append(card);
}

function fillList(list, values) {
  list.replaceChildren(...values.map((value) => {
    const item = document.createElement('li');
    item.textContent = value;
    return item;
  }));
}

const dialog = document.querySelector('#project-dialog');
function openProject(project) {
  dialog.querySelector('#dialog-category').textContent = project.category;
  dialog.querySelector('#dialog-title').textContent = project.title;
  dialog.querySelector('#dialog-description').textContent = project.description;
  fillList(dialog.querySelector('#dialog-roles'), project.contributions);
  fillList(dialog.querySelector('#dialog-tags'), project.tags);
  const note = dialog.querySelector('.dialog-note');
  note.textContent = project.credit ?? 'Professional work completed as part of my company team.';
  note.hidden = !note.textContent;
  dialog.showModal();
}
dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});

for (const element of document.querySelectorAll('[data-identity="brand"]')) {
  if (element.closest('.brand')) {
    const punctuation = document.createElement('span');
    punctuation.className = 'accent';
    punctuation.textContent = '.';
    element.replaceChildren(identity.brand.toUpperCase(), punctuation);
    element.closest('.brand').setAttribute('aria-label', identity.brand + ' home');
  } else element.textContent = identity.brand;
}
for (const link of document.querySelectorAll('[data-contact]')) {
  const type = link.dataset.contact;
  const value = identity[type];
  if (value) {
    link.href = type === 'email' ? 'mailto:' + value : value;
    if (/^https?:/.test(value)) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
  }
  else {
    link.setAttribute('role', 'link');
    link.setAttribute('aria-disabled', 'true');
  }
}

const heroPortrait = document.querySelector('.hero-portrait');
if (heroPortrait) {
  heroPortrait.addEventListener('pointermove', (event) => {
    const box = heroPortrait.getBoundingClientRect();
    heroPortrait.style.setProperty('--mx', ((event.clientX - box.left) / box.width * 100).toFixed(1) + '%');
    heroPortrait.style.setProperty('--my', ((event.clientY - box.top) / box.height * 100).toFixed(1) + '%');
  }, { passive: true });
}
document.querySelector('#year').textContent = new Date().getFullYear();

const form = document.querySelector('.contact-form');
const formStatus = form.querySelector('.form-status');
const formButton = form.querySelector('button[type="submit"]');
const contactNote = document.querySelector('#contact-note');
if (['email', 'linkedin', 'github', 'resume'].some((type) => !identity[type])) {
  contactNote.textContent = 'Personal links and résumé are pending.';
}
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const fieldRules = {
  name: (value) => !value ? 'Please enter your name.'
    : value.length < 2 ? 'Name must be at least 2 characters.'
    : /^[\p{L}\s.'-]+$/u.test(value) ? '' : 'Name can only contain letters, spaces and . \' -',
  email: (value) => !value ? 'Please enter your email address.'
    : emailPattern.test(value) ? '' : 'Please enter a valid email, like name@example.com.',
  message: (value) => !value ? 'Please write a message.'
    : value.length < 10 ? `Message is too short (${value.length}/10 characters).` : '',
};
function validateField(field) {
  const error = fieldRules[field.name](field.value.trim());
  const wrap = field.closest('.field');
  wrap.querySelector('.field-error').textContent = error;
  wrap.classList.toggle('is-invalid', Boolean(error));
  wrap.classList.toggle('is-valid', !error);
  field.setAttribute('aria-invalid', error ? 'true' : 'false');
  return !error;
}
for (const name of Object.keys(fieldRules)) {
  const field = form.elements.namedItem(name);
  field.addEventListener('blur', () => { if (field.value.trim()) validateField(field); });
  field.addEventListener('input', () => { if (field.closest('.field').classList.contains('is-invalid')) validateField(field); });
}
function setStatus(text, state = '') {
  formStatus.textContent = text;
  formStatus.dataset.state = state;
}
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const fields = Object.keys(fieldRules).map((name) => form.elements.namedItem(name));
  const results = fields.map(validateField);
  if (results.includes(false)) {
    fields[results.indexOf(false)].focus();
    setStatus('Please fix the highlighted fields.', 'error');
    return;
  }
  if (form.elements.namedItem('_honey').value) return;
  const [name, email, message] = fields.map((field) => field.value.trim());
  const label = formButton.querySelector('span');
  formButton.disabled = true;
  label.textContent = 'Sending…';
  setStatus('');
  try {
    const response = await fetch('https://formsubmit.co/ajax/' + identity.email, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        name, email, message,
        _subject: 'New portfolio inquiry from ' + name,
        _replyto: email,
        _template: 'table',
        _captcha: 'false',
      }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || String(result.success) === 'false') throw new Error(result.message || 'Send failed');
    form.reset();
    for (const wrap of form.querySelectorAll('.field')) wrap.classList.remove('is-valid', 'is-invalid');
    setStatus(`Thanks ${name}! Your message has been sent — I’ll reply to ${email} soon.`, 'success');
  } catch {
    const subject = encodeURIComponent('Portfolio inquiry from ' + name);
    const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
    formStatus.dataset.state = 'error';
    formStatus.replaceChildren('Message could not be sent right now. ',
      Object.assign(document.createElement('a'), { href: `mailto:${identity.email}?subject=${subject}&body=${body}`, textContent: 'Email me directly instead.' }));
  } finally {
    formButton.disabled = false;
    label.textContent = 'Send Message';
  }
});

import('./vendor-icons.js').then(({ hydrateIcons }) => hydrateIcons()).catch(() => {});
let motionVersion = 0;
let motionCleanups = [];
async function syncMotion() {
  const version = ++motionVersion;
  for (const cleanup of motionCleanups) cleanup();
  motionCleanups = [];
  if (motionPreference.matches) return;
  await Promise.allSettled([import('./motion.js'), import('./scene.js'), import('./vectors.js')].map(async (loadModule) => {
    try {
      const { mount } = await loadModule;
      if (version === motionVersion) motionCleanups.push(mount(finePointer.matches));
    } catch (error) {
      console.warn('An optional motion module did not start.', error);
    }
  }));
}
motionPreference.addEventListener('change', syncMotion);
finePointer.addEventListener('change', syncMotion);
syncMotion();
