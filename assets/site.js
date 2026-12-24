'use strict';

// Keep anchors fully functional even if interactive controls are unavailable.
const all = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const one = (selector, parent = document) => parent.querySelector(selector);
// Also allow a locally unzipped, offline copy to navigate back home.
if (location.protocol === 'file:') {
  for (const link of all('a[href^="../#"]')) {
    link.setAttribute('href', '../index.html' + link.hash);
  }
}
const menu = one('button.menu');
const navigation = one('#navigation');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  navigation.classList.toggle('open', open);
}
menu.addEventListener('click', () => {
  const open = !navigation.classList.contains('open');
  toggleMenu(open);
  if (open) one('a', navigation).focus({preventScroll: true});
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.masthead')) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
matchMedia('(max-width: 940px)').addEventListener('change', () => toggleMenu(false));

// Enhance visible content only. Reading and navigation never depend on an animation.
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
function setupIntro() {
  const hero = one('.hero');
  const controls = one('.intro-tools', hero);
  const replay = one('.play-intro', controls);
  const pause = one('.toggle-flight', controls);
  let inView = hero.getBoundingClientRect().bottom > 0;

  function pauseBirds(paused) {
    hero.classList.toggle('paused', paused);
    pause.title = paused ? 'Resume birds' : 'Pause birds';
    pause.setAttribute('aria-label', pause.title);
  }

  function start() {
    pauseBirds(false);
    hero.classList.toggle('once', !motion.matches);
    hero.classList.remove('playing');
    // Reset the CSS timeline without reloading any images or moving focus.
    void hero.offsetWidth;
    hero.classList.add('playing');
    one('span', replay).textContent = 'Replay intro';
  }

  function syncVisibility() {
    const visible = inView && !document.hidden;
    hero.classList.toggle('offscreen', !visible);
    if (visible && motion.matches && !hero.classList.contains('playing')) start();
  }
  function syncPreference() {
    if (!motion.matches) {
      hero.classList.remove('playing', 'paused', 'once');
      one('span', replay).textContent = 'Play intro';
    }
    pause.hidden = !motion.matches;
    syncVisibility();
  }
  replay.addEventListener('click', () => {
    if (hero.getBoundingClientRect().top < 0) {
      hero.scrollIntoView({behavior:'instant', block:'start'});
    }
    start();
  });
  pause.addEventListener('click', () => pauseBirds(!hero.classList.contains('paused')));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncVisibility();
    }).observe(hero);
  }
  motion.addEventListener('change', syncPreference);
  document.addEventListener('visibilitychange', syncVisibility);
  controls.hidden = false;
  syncPreference();
}

function entrance(element, firstFrame, duration, delay = 0) {
  if (!motion.matches || !element.animate || element.matches(':focus-within')) return;
  element.getAnimations().filter(a => a.id === 'entrance').forEach(a => a.cancel());
  element.animate([firstFrame, {opacity: 1, translate: '0 0'}], {
    id: 'entrance', duration, delay, fill: 'backwards', easing: 'cubic-bezier(.22,.7,.25,1)'
  });
}
motion.addEventListener('change', () => {
  if (!motion.matches) {
    document.getAnimations().filter(a => a.id === 'entrance').forEach(a => a.cancel());
  }
});

// Reveal each row once, then stop observing it until the user changes the results.
const reveal = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
  let order = 0;
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    reveal.unobserve(target);
    entrance(target, {opacity: .4, translate: '0 10px'}, 400, Math.min(order++, 2) * 55);
  }
});
function watchRows(rows) {
  if (!reveal) return;
  for (const row of rows) {
    reveal.unobserve(row);
    if (!row.hidden) reveal.observe(row);
  }
}
watchRows(all('.job, .cert-head, .evidence'));

function markSection() {
  const links = [...all('a', navigation), one('.contact-link')];
  const sections = links.map(link => one(link.hash));
  let previous;
  function update() {
    const current = sections.findLastIndex(section => section.getBoundingClientRect().top <= 120);
    if (previous === current) return;
    links.forEach((link, index) => {
      if (index === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    previous = current;
  }
  update();
  window.addEventListener('scroll', update, {passive:true});
  window.addEventListener('resize', update);
}

function setupWork() {
  const projects = one('.projects');
  const items = all('.project');
  const buttons = all('[data-filter]');
  const layouts = all('[data-view]');
  const select = one('.filter-select select');
  // Remember the index layout when the reader returns from a case study.
  function apply(filter, view, announce = true) {
    if (announce && one('[data-filter][aria-pressed=true]').dataset.filter === filter &&
        currentView() === view) return;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
    select.value = filter;
    projects.classList.toggle('list', view === 'list');
    layouts.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
    items.forEach(item => {
      item.hidden = filter !== '0' && !item.dataset.groups.split(' ').includes(filter);
    });
    watchRows(items);
    const count = items.filter(item => !item.hidden).length;
    one('#count').textContent = '(' + String(count).padStart(2,'0') + ')';
    if (announce) {
      one('#work-status').textContent = count + (count === 1 ? ' case study' : ' case studies') +
          ' in ' + select.selectedOptions[0].text + ', ' + view + ' view';
      history.replaceState({...history.state,filter,view},'');
    }
  }
  const currentView = () => projects.classList.contains('list') ? 'list' : 'grid';
  buttons.forEach(button => button.addEventListener('click', () => apply(button.dataset.filter, currentView())));
  layouts.forEach(button => button.addEventListener('click', () => apply(select.value, button.dataset.view)));
  select.addEventListener('change', () => apply(select.value, currentView()));
  const state = history.state || {};
  apply(state.filter || '0', state.view || 'grid', false);
  window.addEventListener('pageshow', () => {
    select.value = one('[data-filter][aria-pressed=true]').dataset.filter;
  });
}

// One accessible native dialog serves the portrait, event photos and certificates.
function setupViewer() {
  const dialog = one('dialog');
  const frame = one('.frame',dialog);
  const image = one('img',frame);
  const zoomButton = one('[data-zoom]',dialog);
  let entries, index, zoom, rotated, onSelect;

  function sizeImage() {
    if (!image.naturalWidth || !dialog.open) return;
    const width = rotated ? image.naturalHeight : image.naturalWidth;
    const height = rotated ? image.naturalWidth : image.naturalHeight;
    const fit = Math.min(frame.clientWidth / width, frame.clientHeight / height, 1);
    const fullSize = entries.length === 1 ? 1 : Math.max(1,fit * 2);
    const scale = zoom ? fullSize : fit;
    const canvas = frame.firstElementChild;
    canvas.style.width = width * scale + 'px';
    canvas.style.height = height * scale + 'px';
    image.style.width = image.naturalWidth * scale + 'px';
    image.style.height = image.naturalHeight * scale + 'px';
    if (zoom) {
      frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2;
      frame.scrollTop = (frame.scrollHeight - frame.clientHeight) / 2;
    }
  }
  function setZoom(value) {
    zoom = value;
    frame.classList.toggle('zoomed', zoom);
    zoomButton.textContent = zoom ? 'Zoom out' : 'Zoom in';
    zoomButton.setAttribute('aria-pressed',String(zoom));
    sizeImage();
  }
  function display(position) {
    index = (position + entries.length) % entries.length;
    const entry = entries[index];
    rotated = Boolean(one('.rotated',entry));
    image.classList.toggle('rotated',rotated);
    image.alt = one('img',entry).alt;
    image.src = entry.href;
    one('#viewer-caption').textContent = entry.dataset.caption;
    one('#viewer-desc').textContent = entry.dataset.desc || '';
    one('#viewer-index').textContent = entries.length === 1 ? 'Portrait' : (index + 1) + ' / ' + entries.length;
    setZoom(false);
    if (onSelect) onSelect(index);
  }
  function show(group, position, select) {
    entries = group;
    onSelect = select;
    dialog.classList.toggle('single', group.length === 1);
    dialog.showModal();
    display(position);
  }
  image.addEventListener('load', () => {
    sizeImage();
    entrance(image, {opacity: .5}, 240);
  });
  window.addEventListener('resize',sizeImage);
  zoomButton.addEventListener('click', () => setZoom(!zoom));
  frame.addEventListener('click', () => setZoom(!zoom));
  one('[data-close]',dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  all('[data-shift]',dialog).forEach(button => {
    button.addEventListener('click', () => display(index + Number(button.dataset.shift)));
  });
  dialog.addEventListener('keydown', event => {
    if (entries.length > 1 && !zoom && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      event.preventDefault();
      display(index + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  const portrait = one('.view-portrait');
  portrait.addEventListener('click', event => {
    event.preventDefault();
    show([portrait], 0);
  });
  const certificates = all('.certificate');
  certificates.forEach((link, position) => {
    link.addEventListener('click', event => {
      event.preventDefault();
      show(certificates, position);
    });
  });
  all('.album').forEach(album => {
    const photos = all('.thumb', album);
    const main = one('.main-photo',album);
    const target = one('img', main);
    target.addEventListener('load', () => {
      if (!dialog.open) entrance(target, {opacity: .5}, 260);
    });
    let selected = 0;
    function choose(position) {
      selected = (position + photos.length) % photos.length;
      const link = photos[selected];
      if (main.href === link.href) return;
      photos.forEach(photo => photo.removeAttribute('aria-current'));
      link.setAttribute('aria-current','true');
      main.href = target.src = link.href;
      target.alt = one('img',link).alt;
      one('figcaption strong', album).textContent = link.dataset.caption;
      one('figcaption span', album).textContent = link.dataset.desc;
    }
    photos.forEach((photo, position) => photo.addEventListener('click', event => {
      event.preventDefault();
      choose(position);
    }));
    all('[data-shift]',album).forEach(button => {
      button.addEventListener('click', () => choose(selected + Number(button.dataset.shift)));
    });
    main.addEventListener('click', event => {
      event.preventDefault();
      show(photos, selected, choose);
    });
  });
}

if (document.body.classList.contains('home')) {
  setupIntro();
  markSection();
  setupWork();
  setupViewer();
  const email = one('a[href^="mailto:"]');
  one('.copy').addEventListener('click', async () => {
    const feedback = one('.feedback');
    try {
      await navigator.clipboard.writeText(email.textContent);
      feedback.textContent = 'Email copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(email);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      feedback.textContent = 'Email selected for copying';
    }
    setTimeout(() => {feedback.textContent = ''},2400);
  });
}
