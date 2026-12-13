/*
 * AI Mahkamah Live — Fasa 1 (persekitaran 3D) + Fasa 2 (avatar & animasi).
 * Titik masuk: renderer, pembinaan babak, kamera tetap, kualiti adaptif & gelung render.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as CONFIG from './config.js';
import { QUALITY, detectQuality } from './config.js';
import { buildTextures, setAnisotropy } from './textures.js';
import { createMaterials } from './materials.js';
import { buildCourtroom } from './courtroom/index.js';
import { createLighting } from './lighting.js';
import { FixedCamera } from './camera.js';
import { initUI } from './ui.js';
import { AvatarManager } from './avatars/manager.js';
import { initAvatarPanel } from './avatars/testpanel.js';
import { NameTags } from './avatars/nametags.js';
import { VoiceEngine } from './speech/voice.js';
import { SpeechBubbles } from './speech/bubbles.js';
import { SpeechDirector } from './speech/director.js';
import { initSpeechPanel } from './speech/speechpanel.js';
import { initChiefVoiceTest } from './speech/chieftest.js';
import { createBrainBridge } from './brain/bridge.js';
import { initBrainPanel } from './brain/brainpanel.js';
import { LivePipeline } from './live/pipeline.js';
import { GiftFx } from './live/giftfx.js';
import { initLivePanel } from './live/livepanel.js';
import { RoleFx } from './live/rolefx.js';
import { TrialEngine } from './trial/engine.js';
import { TrialHud } from './trial/hud.js';
import { initTrialPanel } from './trial/trialpanel.js';
import { LiveManager } from './manager/livemanager.js';
import { ManagerHud } from './manager/managerhud.js';
import { SessionReport } from './manager/report.js';
import { CaseRotation } from './manager/rotation.js';
import { initManagerPanel } from './manager/managerpanel.js';

const stage = document.getElementById('stage');
const canvas = document.getElementById('scene');
const loader = document.getElementById('loader');
const loadTxt = document.getElementById('loadtxt');
const loadBar = document.getElementById('loadbar');

const step = (text, pct) => {
  loadTxt.textContent = text;
  loadBar.style.width = pct + '%';
  return new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
};

/* ---------- Tetapan tersimpan ---------- */
const STORE = 'ai-mahkamah-live:v1';
const isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
let saved = {};
try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }

const state = {
  mode: saved.mode === 'live' || saved.mode === 'desktop' ? saved.mode : (isMobile ? 'live' : 'desktop'),
  quality: QUALITY[saved.quality] ? saved.quality : detectQuality(isMobile),
  exposure: typeof saved.exposure === 'number' ? saved.exposure : 1.1,
  autoRes: saved.autoRes !== false,
  badge: saved.badge !== false,
};
function save(patch) {
  Object.assign(state, patch || {});
  try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* storan tidak tersedia */ }
}
document.body.className = 'mode-' + state.mode;

/* ---------- Renderer ---------- */
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !(isMobile && window.devicePixelRatio >= 2),
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = state.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false; // babak statik: bayang dikira sekali sahaja

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0907);
scene.fog = new THREE.Fog(0x140d09, 36, 85);

const rig = new FixedCamera();
const camera = rig.camera;

let court = null;
let lights = null;
let avatars = null;
let maxPR = 1;
let dyn = 1;
let fps = 60;

function resize() {
  const r = stage.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width));
  const h = Math.max(1, Math.round(r.height));
  renderer.setSize(w, h, false);
  rig.setAspect(w / h);
}

function setPixelRatio() {
  renderer.setPixelRatio(Math.max(0.5, maxPR * dyn));
  resize();
}

function applyQuality(name) {
  const q = QUALITY[name];
  state.quality = name;
  maxPR = Math.min(window.devicePixelRatio || 1, q.maxPR);
  dyn = 1;
  setPixelRatio();
  lights.setQuality(q);
  court.setQuality(q);
  if (avatars) avatars.setQuality(name);
  setAnisotropy(Math.min(q.aniso, renderer.capabilities.getMaxAnisotropy()));
  if (renderer.shadowMap.enabled !== q.shadows) {
    renderer.shadowMap.enabled = q.shadows;
    scene.traverse((o) => {
      if (!o.material) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; });
    });
  }
  renderer.shadowMap.needsUpdate = true;
  save();
}

/* Resolusi dinamik: turunkan piksel jika FPS jatuh, naikkan semula bila stabil */
function adapt() {
  if (!state.autoRes) return;
  if (fps < 45 && dyn > 0.6) { dyn = Math.max(0.6, dyn - 0.1); setPixelRatio(); }
  else if (fps > 57 && dyn < 1) { dyn = Math.min(1, dyn + 0.05); setPixelRatio(); }
}

async function start() {
  await step('Menyediakan fon & tekstur…', 10);
  if (document.fonts && document.fonts.load) {
    await Promise.race([
      Promise.all([document.fonts.load('700 64px Cinzel'), document.fonts.load('600 44px Inter')]),
      new Promise((r) => setTimeout(r, 2500)),
    ]).catch(() => {});
  }

  await step('Menjana tekstur kayu, marmar & kulit…', 22);
  const T = buildTextures();
  const M = createMaterials(T);

  await step('Membina ruang mahkamah…', 45);
  court = buildCourtroom(scene, M, T);

  await step('Menyusun pencahayaan sinematik…', 70);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.5;
  room.dispose();
  pmrem.dispose();
  lights = createLighting(scene);

  await step('Membina avatar & animasi…', 80);
  avatars = new AvatarManager({ scene, renderer, court, materials: M, quality: state.quality });
  // Fasa 8: kerusi galeri yang kelihatan dalam bingkai kamera semasa diutamakan
  const _sv = new THREE.Vector3();
  avatars.seatVisible = (spot) => {
    for (const h of [0.05, 1.75]) {
      _sv.set(spot.x, (spot.y || 0) + h, spot.z).project(camera);
      if (_sv.z > 1 || Math.abs(_sv.x) > 0.94 || _sv.y < -0.98 || _sv.y > 0.98) return false;
    }
    return true;
  };
  avatars.spawnChief({ walk: false });
  avatars.spawnLawyer({ walk: false, female: false });
  avatars.spawnLawyer({ walk: false, female: true });
  avatars.fillJury(30);

  await step('Menyediakan shader…', 88);
  applyQuality(state.quality);
  resize();
  renderer.compile(scene, camera);

  new ResizeObserver(() => resize()).observe(stage);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));

  initUI({
    state,
    save,
    setMode(m) {
      state.mode = m;
      document.body.classList.remove('mode-live', 'mode-desktop');
      document.body.classList.add('mode-' + m);
      requestAnimationFrame(resize);
      save();
    },
    setQuality: applyQuality,
    setExposure(v) { renderer.toneMappingExposure = v; save({ exposure: v }); },
    setAutoRes(on) { save({ autoRes: on }); if (!on) { dyn = 1; setPixelRatio(); } },
    stats: () => ({
      fps,
      calls: renderer.info.render.calls,
      tris: renderer.info.render.triangles,
      w: renderer.domElement.width,
      h: renderer.domElement.height,
      pr: renderer.getPixelRatio(),
    }),
  });

  const tags = new NameTags(stage, camera, avatars);
  initAvatarPanel(avatars, tags);

  // Fasa 3: suara (SpeechSynthesis) + teks percakapan terapung + giliran
  const voice = new VoiceEngine();
  const bubbles = new SpeechBubbles(stage, camera);
  const speech = new SpeechDirector(avatars, voice, bubbles);
  initSpeechPanel(avatars, voice, speech);
  initChiefVoiceTest(avatars, voice, speech);

  // Fasa 3B: otak AI Ketua Hakim (modul berasingan, disambung melalui bridge)
  const brainBridge = createBrainBridge({ mgr: avatars, voice, director: speech, court });
  initBrainPanel(brainBridge, avatars.names);

  // Fasa 4: TikTok LIVE (read-only) → saluran acara → otak AI, avatar & animasi hadiah
  const giftfx = new GiftFx(stage, camera);
  const rolefx = new RoleFx(scene, stage);
  const livePipeline = new LivePipeline({ mgr: avatars, brain: brainBridge.brain, giftfx, rolefx });
  const livePanel = initLivePanel(livePipeline);

  // Fasa 6: perbicaraan automatik (giliran watak, undian juri, label SIMULASI)
  const trialHud = new TrialHud(stage);
  const trial = new TrialEngine({
    mgr: avatars, brain: brainBridge.brain, director: speech, voice, hud: trialHud, court,
    roleOf: (name) => (livePipeline.users.get(name) || {}).role || null,
  });
  initTrialPanel({ engine: trial, brain: brainBridge.brain, director: speech, pipeline: livePipeline });

  // Fasa 7: pengurus LIVE automatik (mesin keadaan, giliran kes, pemulihan, laporan sesi)
  const liveManager = new LiveManager({
    mgr: avatars, brain: brainBridge.brain, director: speech, voice, engine: trial, pipeline: livePipeline,
    report: new SessionReport(), rotation: new CaseRotation(), hud: new ManagerHud(stage, court),
  });
  liveManager.setFeed(livePanel);
  livePanel.setEndHandler(() => { if (!liveManager.auto) livePipeline.endSession('LIVE tamat'); });
  initManagerPanel({ manager: liveManager, livePanel, pipeline: livePipeline, brain: brainBridge.brain, engine: trial });
  const savedMgr = liveManager.saved();
  if (savedMgr && savedMgr.auto && Date.now() - savedMgr.at < 2 * 3600 * 1000) liveManager.setAuto(true); // pulih selepas muat semula

  // Akses pembangun (avatar, interaksi, TikTok)
  window.AIMahkamah = { THREE, scene, camera, renderer, court, avatars, tags, voice, speech, brain: brainBridge.brain, live: { pipeline: livePipeline, panel: livePanel }, trial, manager: liveManager, config: CONFIG, state };

  const clock = new THREE.Clock();
  let frames = 0;
  let last = performance.now();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    court.update(clock.elapsedTime, dt);
    avatars.update(dt);
    renderer.render(scene, camera);
    tags.update(dt);
    bubbles.update();
    rolefx.update(dt);
    frames++;
    const now = performance.now();
    if (now - last >= 1000) {
      fps = (frames * 1000) / (now - last);
      frames = 0;
      last = now;
      adapt();
    }
  });

  await step('Sedia', 100);
  window.__courtReady = true;
  loader.classList.add('done');
  console.info(`[AI Mahkamah Live] ${court.parts} bahagian 3D digabung kepada ${court.meshes.length} mesh statik.`);
}

start().catch((err) => {
  console.error(err);
  if (window.__courtFail) window.__courtFail('Ralat membina mahkamah: ' + err.message);
});
