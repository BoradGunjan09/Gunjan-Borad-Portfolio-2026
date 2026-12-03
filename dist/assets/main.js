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
  art.querySelector('figcaption').textContent = project.imageCaption ?? 'Illustrative mockup';
  if (project.imageHeight) {
    art.style.aspectRatio = imageWidth + ' / ' + imageHeight;
    art.style.minHeight = '0';
  }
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
  if (value) link.href = type === 'email' ? 'mailto:' + value : value;
  else {
    link.setAttribute('role', 'link');
    link.setAttribute('aria-disabled', 'true');
  }
}
document.querySelector('#year').textContent = new Date().getFullYear();

const form = document.querySelector('.contact-form');
const formStatus = form.querySelector('.form-status');
const contactNote = document.querySelector('#contact-note');
if (['email', 'linkedin', 'github', 'resume'].some((type) => !identity[type])) {
  contactNote.textContent = 'Personal links and résumé are pending.';
}
if (!identity.email) {
  formStatus.textContent = 'You can copy your message while the contact address is pending.';
  form.querySelector('button span').textContent = 'Copy Message';
}
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const name = data.get('name').trim();
  const message = data.get('message').trim();
  if (!name || !message) {
    formStatus.textContent = 'Please enter your name and a message.';
    form.elements.namedItem(name ? 'message' : 'name').focus();
    return;
  }
  const body = `Name: ${name}\nEmail: ${data.get('email')}\n\n${message}`;
  if (identity.email) {
    const subject = encodeURIComponent('Portfolio inquiry from ' + name);
    window.location.href = `mailto:${identity.email}?subject=${subject}&body=${encodeURIComponent(body)}`;
    formStatus.textContent = 'Your email app can open the draft. Review it before sending.';
    return;
  }
  try {
    await navigator.clipboard.writeText(body);
    formStatus.textContent = 'Message copied to your clipboard.';
  } catch {
    form.elements.namedItem('message').select();
    formStatus.textContent = 'Clipboard access is unavailable. Copy the selected message manually.';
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
  await Promise.allSettled([import('./motion.js'), import('./scene.js')].map(async (loadModule) => {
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
