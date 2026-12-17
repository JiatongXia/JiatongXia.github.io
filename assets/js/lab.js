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
const explore = lab.querySelector('.lab-explore');
const back = lab.querySelector('.lab-back');
const [explodeIcon, assembleIcon] = expand.querySelectorAll('svg');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let inView = false, exploded = false, viewer;
let playFilm = !reduced.matches;

function syncPlayback() {
  const show = !video.hidden;
  const visible = inView && !document.hidden;
  viewer?.visible(!show && visible);
  if (show && playFilm && visible) {
    video.play().catch(updateIcon);
  } else video.pause();
}

function updateIcon() {
  const paused = video.paused;
  motion.title = paused ? 'Play video' : 'Pause video';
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

function setExploded(value) {
  exploded = value;
  expand.querySelector('span').textContent = exploded ? 'Assemble' : 'Explode';
  explodeIcon.toggleAttribute('hidden', exploded);
  assembleIcon.toggleAttribute('hidden', !exploded);
  viewer.show(exploded);
}

function displayModel(show) {
  const moveFocus = lab.contains(document.activeElement);
  video.hidden = motion.hidden = explore.hidden = show;
  canvas.hidden = hint.hidden = expand.hidden = reset.hidden = back.hidden = !show;
  status.textContent = '';
  if (show) {
    const zoom = matchMedia('(pointer: coarse)').matches ? 'Double-tap' : 'Double-click';
    hint.textContent = 'Drag to orbit · '+zoom+' to zoom';
    setExploded(false);
  }
  if (moveFocus) (show ? expand : explore).focus({preventScroll: true});
  syncPlayback();
}

explore.addEventListener('click', async () => {
  if (explore.hasAttribute('aria-busy')) return;
  if (!viewer) {
    explore.setAttribute('aria-busy', 'true');
    status.textContent = 'Loading 3D model…';
    try {
      const {createViewer} = await import('./robot.js');
      viewer = await createViewer(canvas, reduced);
    } catch (err) {
      status.textContent = '3D unavailable · Showing video';
      console.warn('Could not open assembly model', err);
      return;
    } finally {
      explore.removeAttribute('aria-busy');
    }
  }
  displayModel(true);
});
back.addEventListener('click', () => displayModel(false));
expand.addEventListener('click', () => setExploded(!exploded));
reset.addEventListener('click', () => viewer.reset());
canvas.addEventListener('webglcontextlost', () => displayModel(false));
displayModel(false);
