// The film and the WebGL asset use the same final assembly. Only fetch Three.js
// when someone wants to explore the model.
const lab = document.querySelector('.lab');
const video = lab.querySelector('.lab-film');
const motion = lab.querySelector('.lab-motion');
const canvas = lab.querySelector('canvas');
const status = lab.querySelector('.lab-status');
const hint = lab.querySelector('.lab-hint');
const reset = lab.querySelector('.lab-reset');
const expand = lab.querySelector('.lab-play');
const buttons = [...lab.querySelectorAll('[data-view]')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let active = 'film', exploded = false, inView = false, viewer, loading;
let playFilm = !reduced.matches;

function syncPlayback() {
  const show = active === 'film';
  const visible = inView && !document.hidden;
  viewer?.visible(!show && visible);
  if (show && playFilm && visible) {
    video.play().catch(updateIcon);
  } else video.pause();
}

function updateIcon() {
  const paused = video.paused;
  motion.title = paused ? 'Play' : 'Pause';
  motion.setAttribute('aria-label',motion.title);
  motion.querySelector('path').setAttribute('d',paused
    ? 'M5 3.6v12.8L16 10Z' : 'M4 3h4v14H4zm8 0h4v14h-4z');
}
video.addEventListener('play', updateIcon);
video.addEventListener('pause', updateIcon);
motion.addEventListener('click', () => {
  playFilm = video.paused;
  syncPlayback();
});
reduced.addEventListener('change', () => {
  playFilm = !reduced.matches;
  syncPlayback();
});
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  syncPlayback();
}).observe(lab);
document.addEventListener('visibilitychange',syncPlayback);

function display(mode) {
  const film = mode === 'film';
  active = mode;
  video.hidden = motion.hidden = !film;
  canvas.hidden = film;
  status.textContent = '';
  for (const button of buttons) {
    button.setAttribute('aria-pressed',String(mode === button.dataset.view));
  }
  expand.querySelector('span').textContent = !film && exploded ? 'Assemble' : 'Explode';
  const zoomHint = matchMedia('(pointer: coarse)').matches ? 'Double-tap' : 'Double-click';
  hint.hidden = film;
  hint.textContent = 'Drag to orbit · '+zoomHint+' to zoom';
  if (!film) viewer.show(exploded);
  syncPlayback();
}

let requestId = 0;
async function select(mode) {
  const id = ++requestId;
  if (mode !== 'film' && !viewer) {
    status.textContent = 'Loading 3D model…';
    try {
      loading ??= import('./robot.js').then(m => m.createViewer(canvas, reduced));
      viewer = await loading;
    } catch (err) {
      loading = null;
      if (id !== requestId) return;
      display('film');
      status.textContent = '3D unavailable · Showing film';
      console.warn('Could not open assembly model',err);
      return;
    }
  }
  if (id === requestId) display(mode);
}

buttons.forEach(b => b.addEventListener('click',() => select(b.dataset.view)));
expand.addEventListener('click',() => {
  exploded = active === 'film' || !exploded;
  select('solid');
});
reset.addEventListener('click',() => {
  exploded = false;
  viewer?.reset();
  if (active === 'film') video.currentTime = 0;
  select(active);
});
canvas.addEventListener('webglcontextlost',() => select('film'));
motion.hidden = lab.querySelector('figcaption').hidden = false;
display('film');
