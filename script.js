const calendar = document.querySelector('#calendar');
const dialog = document.querySelector('#surprise');
const modalMedia = document.querySelector('#modal-media');
const imageViewer = document.querySelector('#image-viewer');
const fullscreenImage = document.querySelector('#fullscreen-image');
const viewerPrevious = document.querySelector('#image-viewer-previous');
const viewerNext = document.querySelector('#image-viewer-next');
const viewerCaption = document.querySelector('#image-viewer-caption');
const viewerCount = document.querySelector('#image-viewer-count');
let viewerImages = [];
let viewerIndex = 0;
const CALENDAR_YEAR = 2026;
let dateLockEnabled = true;

const snowCanvas = document.querySelector('#snow');
const snowContext = snowCanvas.getContext('2d', { alpha: true });
let snowflakes = [];
let snowFrame = 0;
let previousSnowFrame = 0;
let snowTime = 0;
let snowWidth = 0;
let snowHeight = 0;

function resizeSnow() {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  snowWidth = window.innerWidth;
  snowHeight = window.innerHeight;
  snowCanvas.width = Math.round(snowWidth * pixelRatio);
  snowCanvas.height = Math.round(snowHeight * pixelRatio);
  snowContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  const flakeCount = Math.max(120, Math.min(320, Math.round(snowWidth * snowHeight / 5000)));
  snowflakes = Array.from({ length: flakeCount }, () => makeSnowflake(true));
  drawSnow();
}

function makeSnowflake(scatterVertically = false) {
  return {
    x: Math.random() * snowWidth,
    y: scatterVertically ? Math.random() * snowHeight : -Math.random() * snowHeight,
    radius: 0.7 + Math.random() * 2.3,
    speed: 12 + Math.random() * 30,
    drift: 5 + Math.random() * 17,
    wind: -3 + Math.random() * 6,
    phase: Math.random() * Math.PI * 2,
    swaySpeed: 0.4 + Math.random() * 1.1,
    opacity: 0.25 + Math.random() * 0.65,
  };
}

function drawSnow() {
  snowContext.clearRect(0, 0, snowWidth, snowHeight);
  for (const flake of snowflakes) {
    snowContext.beginPath();
    snowContext.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
    snowContext.fillStyle = `rgba(255, 255, 255, ${flake.opacity})`;
    snowContext.fill();
  }
}

function animateSnow(timestamp) {
  if (document.hidden) {
    snowFrame = 0;
    previousSnowFrame = 0;
    return;
  }

  const delta = previousSnowFrame ? Math.min((timestamp - previousSnowFrame) / 1000, 0.05) : 0;
  previousSnowFrame = timestamp;
  snowTime += delta;

  for (const flake of snowflakes) {
    flake.y += flake.speed * delta;
    flake.x += (flake.wind + Math.sin(snowTime * flake.swaySpeed + flake.phase) * flake.drift) * delta;
    if (flake.x < -flake.radius) flake.x = snowWidth + flake.radius;
    if (flake.x > snowWidth + flake.radius) flake.x = -flake.radius;
    if (flake.y > snowHeight + flake.radius) Object.assign(flake, makeSnowflake());
  }

  drawSnow();
  snowFrame = window.requestAnimationFrame(animateSnow);
}

function startSnow() {
  if (!document.hidden && !snowFrame) {
    snowFrame = window.requestAnimationFrame(animateSnow);
  }
}

function stopSnow() {
  if (snowFrame) window.cancelAnimationFrame(snowFrame);
  snowFrame = 0;
  previousSnowFrame = 0;
}

resizeSnow();
startSnow();
window.addEventListener('resize', resizeSnow);
document.addEventListener('visibilitychange', () => document.hidden ? stopSnow() : startSnow());

function getYouTubeId(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname === 'youtu.be') return parsed.pathname.slice(1) || null;
    if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(parsed.hostname)) return null;
    if (parsed.pathname === '/watch') return parsed.searchParams.get('v');
    return parsed.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1] || null;
  } catch {
    return null;
  }
}

function renderCalendar(surprises) {
  calendar.replaceChildren();
  const doors = surprises.map((surprise, index) => ({ surprise, day: index + 1 }));
  for (let i = doors.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doors[i], doors[j]] = [doors[j], doors[i]];
  }

  doors.forEach(({ surprise, day }, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'door';
    button.dataset.day = day;
    button.innerHTML = `<span class="door-number">${String(day).padStart(2, '0')}</span><span class="door-sparkle" aria-hidden="true">${index % 4 === 0 ? '✦' : '❄'}</span><span class="door-lock" aria-hidden="true"></span>`;
    button.addEventListener('click', () => openSurprise(day, surprise));
    calendar.append(button);
  });
  updateDoorStates();
}

function updateDoorStates() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  calendar.querySelectorAll('.door').forEach(button => {
    const day = Number(button.dataset.day);
    const releaseDate = new Date(CALENDAR_YEAR, 11, day);
    const locked = dateLockEnabled && today < releaseDate;
    button.disabled = locked;
    button.classList.toggle('door--locked', locked);
    button.setAttribute('aria-label', locked
      ? `Türchen ${day}, öffnet am ${day}. Dezember ${CALENDAR_YEAR}`
      : `Türchen ${day} öffnen`);
    button.title = locked ? `Öffnet am ${day}. Dezember ${CALENDAR_YEAR}` : '';
  });
}

function showViewerImage(index) {
  viewerIndex = (index + viewerImages.length) % viewerImages.length;
  const current = viewerImages[viewerIndex];
  fullscreenImage.src = current.src;
  fullscreenImage.alt = current.alt || current.caption || '';
  viewerCaption.textContent = current.caption || '';
  viewerCount.textContent = `${viewerIndex + 1} / ${viewerImages.length}`;
  viewerPrevious.hidden = viewerImages.length < 2;
  viewerNext.hidden = viewerImages.length < 2;
  viewerCount.hidden = viewerImages.length < 2;
}

function openImageViewer(images, index = 0) {
  if (!images?.length) return;
  viewerImages = images;
  showViewerImage(index);
  imageViewer.showModal();
}

function createImageGallery(images, label = 'Bildergalerie', layout = '') {
  if (!Array.isArray(images) || images.length === 0) return null;
  const gallery = document.createElement('div');
  gallery.className = `modal-gallery${layout ? ` modal-gallery--${layout}` : ''}`;
  gallery.setAttribute('aria-label', label);

  images.forEach((item, index) => {
    const figure = document.createElement('figure');
    figure.className = 'modal-gallery-item';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'modal-image-trigger';
    button.setAttribute('aria-label', `${item.caption || `Bild ${index + 1}`} im Vollbild öffnen`);

    const image = document.createElement('img');
    image.src = item.image;
    image.alt = item.alt || item.caption || `Bonsai-Entwicklungsbild ${index + 1}`;
    image.loading = 'lazy';
    button.append(image);
    button.addEventListener('click', () => openImageViewer(images.map(entry => ({
      src: entry.image,
      alt: entry.alt || entry.caption || '',
      caption: entry.caption || '',
    })), index));

    const caption = document.createElement('figcaption');
    caption.textContent = item.caption || `Bild ${index + 1}`;
    figure.append(button, caption);
    gallery.append(figure);
  });

  return gallery;
}

function loadPollEmbedScript() {
  if (document.querySelector('[data-strawpoll-embed]')) return;
  const script = document.createElement('script');
  script.src = 'https://strawpoll.com/embed.js';
  script.async = true;
  script.dataset.strawpollEmbed = 'true';
  document.head.append(script);
}

function createPollPanel(poll) {
  if (!poll) return null;
  const section = document.createElement('section');
  section.className = 'modal-poll';
  if (poll.embedUrl) {
    try {
      const embedUrl = new URL(poll.embedUrl);
      if (embedUrl.protocol === 'https:' && ['strawpoll.com', 'www.strawpoll.com'].includes(embedUrl.hostname)) {
        const frame = document.createElement('iframe');
        frame.className = 'poll-embed';
        frame.src = embedUrl.href;
        frame.title = poll.question || 'Gemeinsame Abstimmung';
        frame.loading = 'lazy';
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        frame.allow = 'clipboard-write';
        section.append(frame);
        return section;
      }
    } catch {
      // Until a valid StrawPoll embed URL is supplied, show the setup note below.
    }
  }

  const note = document.createElement('p');
  note.className = 'poll-pending';
  note.textContent = 'Die gemeinsame Abstimmung wird vorbereitet. Die Ergebnisse bleiben für Teilnehmende verborgen.';
  section.append(note);
  if (Array.isArray(poll.options) && poll.options.length) {
    const options = document.createElement('ul');
    options.className = 'poll-options';
    poll.options.forEach(option => {
      const item = document.createElement('li');
      item.textContent = option;
      options.append(item);
    });
    section.append(options);
  }
  return section;
}

function openSurprise(day, surprise) {
  dialog.classList.toggle('surprise--wide', Boolean(surprise.localEmbed));
  document.querySelectorAll('.modal-gallery, .modal-copy-after-gallery, .modal-description-separator, .modal-poll').forEach(element => element.remove());
  modalMedia.after(document.querySelector('#modal-copy'));
  document.querySelector('#modal-day').textContent = `TÜRCHEN ${String(day).padStart(2, '0')}`;
  document.querySelector('#modal-title').textContent = surprise.title || `Türchen ${day}`;

  const description = surprise.description || '';
  const copy = document.querySelector('#modal-copy');
  copy.textContent = description;
  copy.hidden = !description;

  modalMedia.hidden = false;
  modalMedia.replaceChildren();
  if (surprise.image) {
    const imageButton = document.createElement('button');
    imageButton.type = 'button';
    imageButton.className = 'modal-image-trigger';
    imageButton.setAttribute('aria-label', `${surprise.title} im Vollbild öffnen`);

    const image = document.createElement('img');
    image.src = surprise.image;
    image.alt = surprise.imageAlt || surprise.title || '';
    imageButton.append(image);
    imageButton.addEventListener('click', () => openImageViewer([{
      src: surprise.image,
      alt: image.alt,
      caption: surprise.title || '',
    }]));
    modalMedia.append(imageButton);

    if (surprise.url) {
      modalMedia.append(makeExternalLink(surprise.url, surprise.label || 'Projekt öffnen'));
    }
  } else if (surprise.localEmbed) {
    const puzzleFrame = document.createElement('div');
    puzzleFrame.className = 'local-puzzle-wrap';
    const iframe = document.createElement('iframe');
    iframe.className = 'local-puzzle';
    iframe.src = surprise.localEmbed;
    iframe.title = surprise.title || 'Eingebettetes Rätsel';
    iframe.loading = 'lazy';
    puzzleFrame.append(iframe);
    modalMedia.append(puzzleFrame);
  } else if (surprise.embed) {
    const embedFrame = document.createElement('div');
    embedFrame.className = 'itch-embed-wrap';
    const iframe = document.createElement('iframe');
    iframe.className = 'itch-embed';
    iframe.src = surprise.embed;
    iframe.title = surprise.title || 'itch.io-Spiel';
    iframe.loading = 'lazy';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    embedFrame.append(iframe);
    modalMedia.append(embedFrame);
    if (surprise.url) {
      modalMedia.append(makeExternalLink(surprise.url, surprise.label || 'Auf itch.io öffnen'));
    }
  } else if (surprise.url && getYouTubeId(surprise.url)) {
    const videoId = getYouTubeId(surprise.url);
    const videoFrame = document.createElement('div');
    videoFrame.className = 'youtube-embed-wrap';
    const iframe = document.createElement('iframe');
    iframe.className = 'youtube-embed';
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`;
    iframe.title = surprise.title || 'YouTube-Video';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.loading = 'lazy';
    videoFrame.append(iframe);
    modalMedia.append(videoFrame);
    modalMedia.append(makeExternalLink(surprise.url, surprise.label || 'Auf YouTube öffnen'));
  } else if (surprise.url) {
    modalMedia.append(makeExternalLink(surprise.url, surprise.label || 'Projekt öffnen'));
  } else if (!surprise.gallery?.length && !surprise.poll) {
    const placeholder = document.createElement('div');
    placeholder.className = 'media-placeholder';
    placeholder.textContent = 'Bild / Video / Link';
    modalMedia.append(placeholder);
  }

  const hasPrimaryMedia = Boolean(surprise.image || surprise.embed || surprise.localEmbed || surprise.url);
  modalMedia.hidden = !hasPrimaryMedia && Boolean(surprise.gallery?.length || surprise.poll);

  if (surprise.descriptionBeforeMedia && description && !surprise.imageBeforeDescription) modalMedia.before(copy);
  if (surprise.descriptionSeparator && description) {
    const separator = document.createElement('hr');
    separator.className = 'modal-description-separator';
    copy.before(separator);
  }

  const gallery = createImageGallery(surprise.gallery, surprise.galleryLabel || 'Bildergalerie', surprise.galleryLayout || '');
  if (gallery) {
    if (!copy.hidden) copy.after(gallery);
    else modalMedia.after(gallery);
  }

  if (surprise.descriptionAfterGallery) {
    const afterGalleryCopy = document.createElement('p');
    afterGalleryCopy.className = 'modal-copy modal-copy-after-gallery';
    afterGalleryCopy.textContent = surprise.descriptionAfterGallery;
    if (gallery) gallery.after(afterGalleryCopy);
    else copy.after(afterGalleryCopy);
  }

  const pollPanel = createPollPanel(surprise.poll);
  if (pollPanel) {
    const lastContent = document.querySelector('.modal-copy-after-gallery') || gallery || copy;
    lastContent.after(pollPanel);
    if (surprise.poll?.embedUrl) loadPollEmbedScript();
  }

  document.querySelector('#modal-author').textContent = `von ${surprise.author || 'Panikfee'}`;
  dialog.showModal();
}

function makeExternalLink(url, label) {
  const link = document.createElement('a');
  link.className = 'media-link';
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = `${label} ↗`;
  return link;
}

document.addEventListener('keydown', event => {
  if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'u') {
    event.preventDefault();
    dateLockEnabled = !dateLockEnabled;
    updateDoorStates();
  }
});

document.querySelector('.close').addEventListener('click', () => dialog.close());
document.querySelector('.image-viewer-close').addEventListener('click', () => imageViewer.close());
viewerPrevious.addEventListener('click', () => showViewerImage(viewerIndex - 1));
viewerNext.addEventListener('click', () => showViewerImage(viewerIndex + 1));
imageViewer.addEventListener('keydown', event => {
  if (viewerImages.length < 2) return;
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    showViewerImage(viewerIndex - 1);
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    showViewerImage(viewerIndex + 1);
  }
});
imageViewer.addEventListener('click', event => {
  if (event.target === imageViewer) imageViewer.close();
});
imageViewer.addEventListener('close', () => {
  fullscreenImage.removeAttribute('src');
  viewerImages = [];
  viewerIndex = 0;
});
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => {
  const active = document.activeElement;
  if (active && active.classList.contains('door')) active.focus();
});

fetch(`./doors.json?v=${Date.now()}`, { cache: 'no-store' })
  .then(response => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  })
  .then(doors => {
    if (!Array.isArray(doors) || doors.length !== 24) throw new Error('doors.json must contain 24 doors');
    renderCalendar(doors);
  })
  .catch(error => {
    console.error('Could not load doors.json:', error);
    calendar.innerHTML = '<p class="load-error">Der Kalender konnte gerade nicht geladen werden.</p>';
  });
