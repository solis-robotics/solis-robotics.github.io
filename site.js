'use strict';

const $ = selector => document.querySelector(selector);
const menu = $('.menu');
const links = [...document.querySelectorAll('nav a')];

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.querySelector('path').setAttribute('d', open ? 'M5 5l14 14M5 19 19 5' : 'M3 8h18M3 16h18');
}
menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', e => {
  if (menu.getAttribute('aria-expanded') === 'true' && !menu.contains(e.target)) setMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
function highlightSection() {
  const active = links.filter(link => $(link.hash).getBoundingClientRect().top <= innerHeight * .35).at(-1);
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  links.forEach(link => {
    if (link === (atEnd ? links.at(-1) : active)) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
addEventListener('scroll', highlightSection, { passive: true });
highlightSection();

const zoom = $('#zoom');
$('.diagram').onclick = () => {
  zoom.showModal();
  zoom.querySelector('div').scrollLeft = 0;
};
zoom.onclick = event => { if (event.target === zoom) zoom.close(); };

function selectButton(button) {
  for (const item of button.parentElement.children) item.setAttribute('aria-pressed', String(item === button));
}

const pair = $('#pair');
const playButton = $('.transport button');
const timeline = $('.transport input');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
pair.controls = false;
$('.transport').hidden = false;

function updateButton() {
  const paused = pair.paused;
  playButton.setAttribute('aria-label', pair.ended ? 'Replay' : paused ? 'Play' : 'Pause');
  playButton.querySelector('path').setAttribute('d', paused ? 'M6 3 21 12 6 21Z' : 'M5 4h5v16H5zm9 0h5v16h-5z');
}
function clock(t) {
  return '0:' + String(Math.floor(t)).padStart(2, '0');
}
function updateTime() {
  if (!Number.isFinite(pair.duration)) return;
  timeline.max = pair.duration;
  timeline.value = pair.currentTime;
  timeline.style.setProperty('--progress', 100 * pair.currentTime / pair.duration + '%');
  $('.time').textContent = clock(pair.currentTime) + ' / ' + clock(pair.duration);
}
function play() {
  pair.play().catch(updateButton);
}
pair.onplay = pair.onpause = pair.onended = updateButton;
pair.onloadedmetadata = pair.ontimeupdate = updateTime;
timeline.oninput = () => { pair.currentTime = Number(timeline.value); };
playButton.onclick = pair.onclick = () => pair.paused ? play() : pair.pause();
updateTime();

// Play once on first view. Keep the outcome visible until the reader chooses a task.
let firstView = true;
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) pair.pause();
  if (entry.intersectionRatio >= 0.6 && firstView) {
    firstView = false;
    if (!motion.matches && pair.currentTime === 0) play();
  }
}, { threshold: [0, 0.6] }).observe(pair);

for (const button of document.querySelectorAll('[data-clip]')) {
  button.onclick = () => {
    const clip = button.dataset.clip;
    if (button.getAttribute('aria-pressed') === 'true') {
      pair.currentTime = 0;
    } else {
      selectButton(button);
      pair.setAttribute('aria-describedby', clip + '-task');
      pair.poster = 'assets/predictions/' + clip + '-pair.jpg?v=7';
      pair.src = 'assets/predictions/' + clip + '.mp4';
    }
    play();
  };
}

// Keep controls below the frame so they never cover the placement.
const realClips = document.querySelectorAll('.real-clips video');
const pauseOutside = new IntersectionObserver(entries => {
  for (const entry of entries) if (!entry.isIntersecting) entry.target.pause();
});
for (const video of realClips) {
  const caption = video.nextElementSibling;
  const title = caption.textContent;
  const button = document.createElement('button');
  button.setAttribute('aria-controls', video.id);
  button.append(document.createElement('span'), title);
  caption.replaceChildren(button);
  video.controls = false;
  function setState() {
    button.classList.toggle('playing', !video.paused);
    const action = video.ended ? 'Replay' : video.paused ? 'Play' : 'Pause';
    button.setAttribute('aria-label', action + ' ' + title);
  }
  button.onclick = () => {
    if (!video.paused) return video.pause();
    for (const other of realClips) if (other !== video) other.pause();
    video.play().catch(setState);
  };
  video.onplay = video.onpause = video.onended = setState;
  setState();
  pauseOutside.observe(video);
}

// Solis successes in 30 trials per task.
const tasks = {
  stacking: ['Stack the red block on the yellow block.', 24],
  sorting: ['Line up the blocks from 1 to 3.', 19],
  arithmetic: ['Choose the missing number in 2 × 4 = ?', 22],
  chess: ['Place the general at the center of the back rank and an advisor on each side.', 28],
  letters: ['Arrange the letters to spell “ROBOTICS”.', 18],
};
const taskFrames = $('#task-frames');
const detail = $('#detail');
const photo = detail.querySelector('img');
for (const button of taskFrames.querySelectorAll('button')) {
  button.onclick = () => {
    const img = button.querySelector('img');
    photo.src = img.src;
    photo.alt = $('#goal').textContent + ' ' + img.alt;
    detail.showModal();
  };
}
detail.onclick = () => detail.close();

for (const button of document.querySelectorAll('[data-task]')) {
  const task = button.dataset.task;
  const [goal, successes] = tasks[task];
  button.onclick = () => {
    selectButton(button);
    $('#goal').textContent = goal;
    taskFrames.className = task;
    taskFrames.querySelectorAll('img').forEach((img, i) => {
      img.src = `assets/demos/${task}-${i}.jpg`;
    });
  };
  const row = document.createElement('div');
  row.className = 'score';
  const name = document.createElement('span');
  name.textContent = button.textContent;
  const value = document.createElement('span');
  value.className = 'result';
  value.textContent = (100 * successes / 30).toFixed(1) + '%';
  row.style.setProperty('--rate', value.textContent);
  row.append(name, value);
  $('#chart').append(row);
}
const copy = $('#copy');
let resetCopy;
copy.onclick = async () => {
  const code = $('#bib');
  const label = copy.querySelector('span');
  try {
    await navigator.clipboard.writeText(code.textContent);
    label.textContent = 'Copied';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(code);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    label.textContent = 'Text selected';
  }
  clearTimeout(resetCopy);
  resetCopy = setTimeout(() => { label.textContent = 'Copy'; }, 2500);
};
