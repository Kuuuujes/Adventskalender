const calendar = document.querySelector('#calendar');
const dialog = document.querySelector('#surprise');
const modalMedia = document.querySelector('#modal-media');
const imageViewer = document.querySelector('#image-viewer');
const fullscreenImage = document.querySelector('#fullscreen-image');
const viewerPrevious = document.querySelector('#image-viewer-previous');
const viewerNext = document.querySelector('#image-viewer-next');
const viewerCaption = document.querySelector('#image-viewer-caption');
const viewerCount = document.querySelector('#image-viewer-count');
const zoomInButton = document.querySelector('#image-zoom-in');
const zoomOutButton = document.querySelector('#image-zoom-out');
const zoomResetButton = document.querySelector('#image-zoom-reset');
const zoomLevel = document.querySelector('#image-zoom-level');
const viewerDownload = document.querySelector('#image-viewer-download');
const viewerOpenOriginal = document.querySelector('#image-viewer-open-original');
let imageZoom = 1;
let imagePanX = 0;
let imagePanY = 0;
let dragStart = null;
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

function updateImageZoom() {
  fullscreenImage.style.transform = `translate(${imagePanX}px, ${imagePanY}px) scale(${imageZoom})`;
  fullscreenImage.classList.toggle('is-zoomed', imageZoom > 1);
  zoomLevel.textContent = `${Math.round(imageZoom * 100)}%`;
}

function setImageZoom(value) {
  imageZoom = Math.max(1, value);
  if (imageZoom === 1) imagePanX = imagePanY = 0;
  updateImageZoom();
}

function showViewerImage(index) {
  viewerIndex = (index + viewerImages.length) % viewerImages.length;
  setImageZoom(1);
  const current = viewerImages[viewerIndex];
  fullscreenImage.src = current.src;
  fullscreenImage.alt = current.alt || current.caption || '';
  viewerOpenOriginal.href = current.original || current.src;
  viewerDownload.hidden = !current.download;
  if (current.download) {
    viewerDownload.href = current.download;
    viewerDownload.download = current.downloadFileName || current.download.split('/').pop();
  }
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

function formatAudioTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function createVolumeIcon(muted) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const cone = document.createElementNS(svgNS, 'path');
  cone.setAttribute('class', 'audio-icon-cone');
  cone.setAttribute('d', 'M4 9.4h3.4L12 5.4v13.2l-4.6-4H4z');
  svg.append(cone);

  if (muted) {
    ['M15.4 9.6 20 14.2', 'M20 9.6 15.4 14.2'].forEach(d => {
      const cross = document.createElementNS(svgNS, 'path');
      cross.setAttribute('class', 'audio-icon-stroke');
      cross.setAttribute('d', d);
      svg.append(cross);
    });
  } else {
    ['M15.6 9.4a3.6 3.6 0 0 1 0 5.2', 'M18.2 6.8a7.2 7.2 0 0 1 0 10.4'].forEach(d => {
      const wave = document.createElementNS(svgNS, 'path');
      wave.setAttribute('class', 'audio-icon-stroke');
      wave.setAttribute('d', d);
      svg.append(wave);
    });
  }
  return svg;
}

function createAudioPlayer(src, title, { onEnded } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-audio-wrap';

  const audio = new Audio();
  audio.className = 'modal-audio';
  audio.preload = 'metadata';
  audio.src = src;
  audio.title = title;
  audio.volume = 0.8;

  const panel = document.createElement('div');
  panel.className = 'audio-panel';
  panel.dataset.playing = 'false';

  const screen = document.createElement('div');
  screen.className = 'audio-screen';

  const live = document.createElement('span');
  live.className = 'audio-live';
  live.textContent = 'UKW';

  const eq = document.createElement('span');
  eq.className = 'audio-eq';
  eq.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 5; i += 1) eq.append(document.createElement('span'));

  const time = document.createElement('span');
  time.className = 'audio-time';
  time.textContent = '0:00 / 0:00';
  time.setAttribute('aria-live', 'off');

  screen.append(live, eq, time);

  const controls = document.createElement('div');
  controls.className = 'audio-controls';

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'audio-toggle';
  toggle.setAttribute('aria-pressed', 'false');
  toggle.setAttribute('aria-label', 'Abspielen');
  toggle.textContent = '►';

  const seek = document.createElement('input');
  seek.type = 'range';
  seek.className = 'audio-seek';
  seek.min = '0';
  seek.max = '0';
  seek.step = '0.1';
  seek.value = '0';
  seek.setAttribute('aria-label', 'Abspielposition');

  const volume = document.createElement('input');
  volume.type = 'range';
  volume.className = 'audio-volume';
  volume.min = '0';
  volume.max = '1';
  volume.step = '0.01';
  volume.value = String(audio.volume);
  volume.setAttribute('aria-label', 'Lautstärke');

  const mute = document.createElement('button');
  mute.type = 'button';
  mute.className = 'audio-mute';
  mute.setAttribute('aria-pressed', 'false');
  mute.setAttribute('aria-label', 'Stummschalten');
  mute.append(createVolumeIcon(false));

  const updateTime = () => {
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    seek.max = String(duration || 0);
    if (seek.dataset.seeking !== 'true') {
      seek.value = String(Math.min(audio.currentTime || 0, duration || 0));
      const ratio = duration ? (audio.currentTime || 0) / duration : 0;
      seek.style.setProperty('--fill', `${Math.min(100, ratio * 100)}%`);
    }
    time.textContent = `${formatAudioTime(audio.currentTime)} / ${formatAudioTime(duration)}`;
  };

  const updatePlayState = () => {
    const playing = !audio.paused && !audio.ended;
    panel.dataset.playing = String(playing);
    toggle.textContent = playing ? '❚❚' : '►';
    toggle.setAttribute('aria-pressed', String(playing));
    toggle.setAttribute('aria-label', playing ? 'Pausieren' : 'Abspielen');
  };

  const updateVolumeState = () => {
    volume.value = String(audio.volume);
    volume.style.setProperty('--fill', `${audio.volume * 100}%`);
    const silent = audio.muted || audio.volume === 0;
    mute.setAttribute('aria-pressed', String(audio.muted));
    mute.setAttribute('aria-label', audio.muted ? 'Ton einschalten' : 'Stummschalten');
    if (mute.dataset.muted !== String(silent)) {
      mute.dataset.muted = String(silent);
      mute.replaceChildren(createVolumeIcon(silent));
    }
  };

  let hasFinished = false;
  audio.addEventListener('ended', () => {
    if (hasFinished) return;
    hasFinished = true;
    onEnded?.();
  });

  toggle.addEventListener('click', () => {
    if (audio.paused || audio.ended) {
      if (audio.ended) audio.currentTime = 0;
      audio.play().catch(updatePlayState);
    } else {
      audio.pause();
    }
  });

  seek.addEventListener('input', () => {
    seek.dataset.seeking = 'true';
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    seek.style.setProperty('--fill', `${duration ? (Number(seek.value) / duration) * 100 : 0}%`);
    time.textContent = `${formatAudioTime(Number(seek.value))} / ${formatAudioTime(duration)}`;
  });
  const commitSeek = () => {
    delete seek.dataset.seeking;
    audio.currentTime = Number(seek.value) || 0;
    updateTime();
  };
  seek.addEventListener('change', commitSeek);
  seek.addEventListener('pointerup', commitSeek);
  seek.addEventListener('keyup', event => {
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) commitSeek();
  });

  volume.addEventListener('input', () => {
    audio.volume = Number(volume.value);
    audio.muted = false;
    updateVolumeState();
  });

  mute.addEventListener('click', () => {
    audio.muted = !audio.muted;
    if (!audio.muted && audio.volume === 0) audio.volume = 0.6;
    updateVolumeState();
  });

  audio.addEventListener('loadedmetadata', updateTime);
  audio.addEventListener('durationchange', updateTime);
  audio.addEventListener('timeupdate', updateTime);
  audio.addEventListener('play', updatePlayState);
  audio.addEventListener('pause', updatePlayState);
  audio.addEventListener('ended', updatePlayState);
  audio.addEventListener('volumechange', updateVolumeState);
  audio.addEventListener('error', () => {
    toggle.disabled = true;
    mute.disabled = true;
    volume.disabled = true;
    time.textContent = 'Audio nicht verfügbar';
  });

  controls.append(toggle, seek, volume, mute);
  panel.append(screen, controls);
  wrap.append(audio, panel);
  updateTime();
  updateVolumeState();
  updatePlayState();
  return wrap;
}

const MYSTERY_AUTHOR = 'Unbekannter Gollum';

function concealAuthor(authorElement) {
  authorElement.classList.remove('modal-author--revealed');
  authorElement.classList.add('modal-author--hidden');
  authorElement.setAttribute('aria-live', 'polite');
  authorElement.replaceChildren();
  const label = document.createElement('span');
  label.className = 'modal-author-label';
  label.textContent = 'von';
  const blurred = document.createElement('span');
  blurred.className = 'modal-author-blur';
  blurred.textContent = MYSTERY_AUTHOR;
  blurred.setAttribute('aria-hidden', 'true');
  const announcement = document.createElement('span');
  announcement.className = 'screen-reader-only';
  announcement.textContent = 'Absender noch unbekannt';
  authorElement.append(label, blurred, announcement);
}

function revealAuthor(authorElement, author) {
  if (!authorElement.classList.contains('modal-author--hidden')) return;
  authorElement.classList.remove('modal-author--hidden');
  authorElement.classList.add('modal-author--revealed');
  authorElement.replaceChildren();
  authorElement.textContent = `von ${author}`;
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
      download: surprise.download,
      downloadFileName: surprise.downloadFileName,
    }]));
    modalMedia.append(imageButton);
    if (surprise.openInNewTab) {
      modalMedia.append(makeExternalLink(surprise.image, 'Bild in neuem Tab öffnen'));
    }

    if (surprise.download) {
      const downloadRow = document.createElement('div');
      downloadRow.className = 'audio-download';
      downloadRow.append(makeDownloadLink(
        surprise.download,
        surprise.downloadFileName || surprise.download.split('/').pop(),
        surprise.downloadLabel || 'Bild herunterladen',
      ));
      modalMedia.append(downloadRow);
    }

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
  } else if (surprise.audio) {
    const authorElement = document.querySelector('#modal-author');
    const authorName = surprise.author || 'Panikfee';
    const revealAfterEnd = Boolean(surprise.revealAuthorAfterEnd);
    if (revealAfterEnd) concealAuthor(authorElement);
    modalMedia.append(createAudioPlayer(surprise.audio, surprise.title || 'Audiodatei', {
      onEnded: () => {
        if (!revealAfterEnd) return;
        revealAuthor(authorElement, authorName);
        authorElement.classList.add('modal-author--pulse');
      },
    }));
    if (surprise.audioDownload !== false) {
      const filename = surprise.audioFileName
        || surprise.audio.split('/').pop().split('?')[0]
        || 'audio.mp3';
      const downloadRow = document.createElement('div');
      downloadRow.className = 'audio-download';
      downloadRow.append(makeDownloadLink(surprise.audio, filename, surprise.downloadLabel || 'Download'));
      modalMedia.append(downloadRow);
    }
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
  } else if (surprise.url) {
    modalMedia.append(makeExternalLink(surprise.url, surprise.label || 'Projekt öffnen'));
  } else if (!surprise.gallery?.length && !surprise.poll) {
    const placeholder = document.createElement('div');
    placeholder.className = 'media-placeholder';
    placeholder.textContent = 'Bild / Video / Link';
    modalMedia.append(placeholder);
  }

  const hasPrimaryMedia = Boolean(surprise.image || surprise.audio || surprise.embed || surprise.localEmbed || surprise.url);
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

  const authorNode = document.querySelector('#modal-author');
  if (surprise.audio && surprise.revealAuthorAfterEnd) {
    if (!authorNode.classList.contains('modal-author--hidden')) {
      authorNode.textContent = `von ${surprise.author || 'Panikfee'}`;
    }
  } else {
    authorNode.classList.remove('modal-author--hidden', 'modal-author--revealed', 'modal-author--pulse');
    authorNode.textContent = `von ${surprise.author || 'Panikfee'}`;
  }
  dialog.showModal();
}

function makeDownloadLink(url, filename, label = 'Download') {
  const link = document.createElement('a');
  link.className = 'media-link media-link--download';
  link.href = url;
  link.download = filename || '';
  link.rel = 'noopener';
  link.innerHTML = `${label} <span aria-hidden="true">↓</span>`;
  link.setAttribute('aria-label', `${label}: ${filename || 'Datei'}`);
  link.addEventListener('click', () => {
    document.querySelectorAll('#modal-media audio').forEach(audio => audio.pause());
  });
  return link;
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
zoomInButton.addEventListener('click', () => setImageZoom(imageZoom * 1.25));
zoomOutButton.addEventListener('click', () => setImageZoom(imageZoom / 1.25));
zoomResetButton.addEventListener('click', () => setImageZoom(1));
imageViewer.addEventListener('wheel', event => {
  if (!imageViewer.open || event.target !== fullscreenImage) return;
  event.preventDefault();
  setImageZoom(imageZoom * (event.deltaY < 0 ? 1.15 : 1 / 1.15));
}, { passive: false });
fullscreenImage.addEventListener('dblclick', () => setImageZoom(imageZoom > 1 ? 1 : 2));
fullscreenImage.addEventListener('pointerdown', event => {
  if (imageZoom <= 1) return;
  dragStart = { x: event.clientX - imagePanX, y: event.clientY - imagePanY };
  fullscreenImage.setPointerCapture(event.pointerId);
});
fullscreenImage.addEventListener('pointermove', event => {
  if (!dragStart) return;
  imagePanX = event.clientX - dragStart.x;
  imagePanY = event.clientY - dragStart.y;
  updateImageZoom();
});
fullscreenImage.addEventListener('pointerup', () => { dragStart = null; });
fullscreenImage.addEventListener('pointercancel', () => { dragStart = null; });
imageViewer.addEventListener('keydown', event => {
  if (event.key === '+' || event.key === '=') {
    event.preventDefault();
    setImageZoom(imageZoom * 1.25);
    return;
  }
  if (event.key === '-') {
    event.preventDefault();
    setImageZoom(imageZoom / 1.25);
    return;
  }
  if (event.key === '0') {
    event.preventDefault();
    setImageZoom(1);
    return;
  }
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
  modalMedia.querySelectorAll('audio').forEach(audio => audio.pause());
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
