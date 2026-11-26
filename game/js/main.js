// CLOUDBREAK — Sky Courier. Bootstrap, game loop, menus and the
// screenshot mode (?shot=menu|fly|landing|low) the maker uses for shots.
import { CONFIG, MISSIONS } from './config.js';
import { World } from './world.js';
import { Plane } from './plane.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { HUD } from './hud.js';
import { MissionState } from './missions.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const audio = new AudioEngine();
const world = new World();
const plane = new Plane();
const hud = new HUD();
const missionState = new MissionState(world);

const screens = {
  menu: document.getElementById('screen-menu'),
  pause: document.getElementById('screen-pause'),
  end: document.getElementById('screen-end'),
};
const endTitle = document.getElementById('end-title');
const endReason = document.getElementById('end-reason');
const endScore = document.getElementById('end-score');
const endStats = document.getElementById('end-stats');
const muteBtn = document.getElementById('mute-btn');

let time = 0;
let lastTs = 0;
let shotMode = null;

function showScreen(name) {
  for (const [key, el] of Object.entries(screens)) {
    if (el) el.classList.toggle('hidden', key !== name);
  }
  document.getElementById('hud').classList.toggle('hidden', name === 'menu');
}

function buildMissionCards() {
  const wrap = document.getElementById('mission-cards');
  if (!wrap) return;
  wrap.innerHTML = '';
  for (const m of MISSIONS) {
    const card = document.createElement('button');
    card.className = 'mission-card';
    card.dataset.mission = m.id;
    card.innerHTML =
      `<span class="mission-name">${m.name}</span>` +
      `<span class="mission-tag">${m.tagline}</span>` +
      `<span class="mission-blurb">${m.blurb}</span>` +
      `<span class="mission-meta">${m.rings} rings · ${Math.floor(m.timeLimit / 60)}:${String(m.timeLimit % 60).padStart(2, '0')} on the clock</span>`;
    card.addEventListener('click', () => startMission(m.id));
    wrap.appendChild(card);
  }
}

function startMission(id) {
  audio.ensure();
  const mission = missionState.start(id);
  plane.reset(mission.startAlt, mission.startSpeed);
  showScreen(null);
  hud.toast(`${mission.name} — ${mission.tagline}`);
}

function endScreen() {
  const titles = {
    landed: 'Wheels Down',
    complete: 'Sortie Complete',
    crashed: 'Down in the Valley',
  };
  endTitle.textContent = titles[missionState.phase] || 'Sortie Over';
  endReason.textContent = missionState.endReason;
  endScore.textContent = String(missionState.score);
  endStats.textContent =
    `Rings ${missionState.ringsTaken}/${missionState.ringsTotal} · ` +
    `Time ${Math.floor(missionState.elapsed / 60)}:${String(Math.floor(missionState.elapsed % 60)).padStart(2, '0')} · ` +
    `Fuel ${Math.round(plane.fuel)}% left`;
  showScreen('end');
}

missionState.onRing = (ring, bonus) => {
  hud.toast(`Ring ${missionState.ringsTaken}/${missionState.ringsTotal} — +${bonus}`);
};
missionState.onCrash = () => endScreen();
missionState.onLand = () => endScreen();
missionState.onComplete = () => endScreen();
missionState.onTimeout = () => endScreen();

document.getElementById('fly-again-btn')?.addEventListener('click', () => {
  startMission(missionState.mission ? missionState.mission.id : 'ring-run');
});
document.getElementById('menu-btn')?.addEventListener('click', () => {
  missionState.phase = 'menu';
  showScreen('menu');
});
document.getElementById('resume-btn')?.addEventListener('click', () => {
  missionState.resume();
  showScreen(null);
});
document.getElementById('pause-menu-btn')?.addEventListener('click', () => {
  missionState.phase = 'menu';
  showScreen('menu');
});
muteBtn?.addEventListener('click', () => {
  audio.ensure();
  audio.setMuted(!audio.muted);
  muteBtn.textContent = audio.muted ? 'Sound: Off' : 'Sound: On';
});
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'p' && missionState.phase === 'flying') {
    missionState.pause();
    showScreen('pause');
  } else if (e.key.toLowerCase() === 'p' && missionState.phase === 'paused') {
    missionState.resume();
    showScreen(null);
  } else if (e.key.toLowerCase() === 'r' && (missionState.phase === 'crashed' || missionState.phase === 'landed' || missionState.phase === 'complete')) {
    startMission(missionState.mission.id);
  } else if (e.key.toLowerCase() === 'm') {
    audio.ensure();
    audio.setMuted(!audio.muted);
    if (muteBtn) muteBtn.textContent = audio.muted ? 'Sound: Off' : 'Sound: On';
  }
});

function resize() {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();
buildMissionCards();
showScreen('menu');

// Screenshot mode: ?shot=menu|fly|landing|low&advance=N builds a fixed
// scene so the maker's screenshots are real renders of this code.
function setupShot() {
  const params = new URLSearchParams(window.location.search);
  shotMode = params.get('shot');
  if (!shotMode) return;
  const advance = Number(params.get('advance') || 0);
  if (shotMode === 'menu') {
    showScreen('menu');
  } else {
    const missionId = shotMode === 'landing' ? 'runway-landing' : shotMode === 'low' ? 'ring-run' : 'ring-run';
    const mission = missionState.start(missionId);
    plane.reset(mission.startAlt, mission.startSpeed);
    if (shotMode === 'landing') {
      // On final approach: low over the threshold, runway ahead.
      plane.x = 10;
      plane.z = world.runway.z0 - 900;
      plane.alt = 95;
      plane.speed = 45;
      plane.throttle = 0.32;
      plane.heading = 0.0;
    } else if (shotMode === 'low') {
      plane.alt = 70;
      plane.speed = 85;
      plane.throttle = 0.7;
      plane.z = 2400;
      plane.x = -120;
    } else {
      // Mid-flight: rings ahead, valley below, sun in the sky.
      plane.z = 900;
      plane.alt = 300;
      plane.speed = 78;
      plane.throttle = 0.65;
      plane.x = -60;
      plane.heading = 0.06;
    }
    showScreen(null);
    // Advance the simulation so clouds and terrain settle into frame.
    const dt = 1 / 60;
    for (let i = 0; i < advance; i++) {
      input.poll();
      plane.update(dt, input, world, mission, time);
      world.update(dt);
      time += dt;
    }
    hud.update({ plane, missionState });
  }
  window.__shotReady = true;
}

function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  time += dt;

  if (missionState.phase === 'flying') {
    input.poll();
    plane.update(dt, input, world, missionState.mission, time);
    missionState.update(dt, plane, audio);
    world.update(dt);
    audio.update(plane.throttle, plane.speed / CONFIG.maxSpeed, true);
    hud.update({ plane, missionState });
  } else if (missionState.phase === 'menu') {
    // A gentle idle drift behind the menu so the title screen lives.
    world.update(dt);
    audio.update(0, 0, false);
  }

  renderer.render({ plane, world, mission: missionState.mission, rings: missionState.rings, time });
  input.endFrame();
}

setupShot();
requestAnimationFrame(frame);
