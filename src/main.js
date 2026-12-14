import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createEdgePass } from './antialias.js';
import {createRacer} from './racer.js';
import {enhanceMotion} from './flightMotion.js';
import {configurePaint} from './aircraft.js';
import { mountStudio } from './studio.js';
import { createCruise } from './cruise.js';
let studio;


import {
  createFighterJet,
  createSwingWingJet,
  createHypersonicJet,
  createWidebodyAirliner,
  createPropPlane,
  LIVERY_ORDER,
  applyFleetLivery
} from './aircraft.js';
import {
  createFlightWorld,
  getTerrainHeight,
  CARRIER_CONFIG,
  RUNWAY_CONFIG,
  BRIDGE_CONFIG
} from './world.js';
import { createFlightAudio } from './audio.js';
import { createCombatSystem, createVaporCone } from './combat.js';
import { createWingmenSystem } from './wingmen.js';

// ============================================================================
// 1. Renderer, Scene & Post-Processing Pipeline
// ============================================================================
const container = document.getElementById('viewport');
const hudCanvas = document.getElementById('hud-canvas');
const hudCtx = hudCanvas.getContext('2d');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35, 2200/Math.max(innerWidth,innerHeight)));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.62;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const pmremGenerator = new THREE.PMREMGenerator(renderer);
const camera = new THREE.PerspectiveCamera(
  58,
  window.innerWidth / window.innerHeight,
  0.35,
  26000
);

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.26,
  0.38,
  1.35
);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);
composer.addPass(createEdgePass());

const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;
orbitControls.dampingFactor = 0.07;
orbitControls.minDistance = 7;
orbitControls.maxDistance = 165;
orbitControls.enabled = false;

// ============================================================================
// 2. Build World, Audio, Combat, Wingmen Formation & 5-Aircraft Fleet
// ============================================================================
const audio = createFlightAudio();
const world = createFlightWorld(scene, {
  onThunder: () => audio.playThunder()
});
const classic = new THREE.Group();
scene.add(classic);
const combat = createCombatSystem(classic, audio);
const cruise = createCruise(getTerrainHeight);
const wingmen = createWingmenSystem(scene);
const vaporCone = createVaporCone();

const fleet = {
  fighter: createFighterJet(),
  swing: createSwingWingJet(),
  hypersonic: createHypersonicJet(),
  airliner: createWidebodyAirliner(),
  prop: createPropPlane(),
  racer:createRacer()
};
for(const plane of Object.values(fleet))enhanceMotion(plane);

const aircraftRig = new THREE.Group();
aircraftRig.position.set(0, 74, 180);
scene.add(aircraftRig);

for (const key of Object.keys(fleet)) {
  fleet[key].mesh.visible = key === 'fighter';
  aircraftRig.add(fleet[key].mesh);
}
aircraftRig.add(vaporCone.mesh);

let activeAircraft = fleet.fighter;
let liveryIndex = 0;
let currentLiveryName = applyFleetLivery(fleet, LIVERY_ORDER[0]);
wingmen.setLivery(LIVERY_ORDER[0]);

// ============================================================================
// 3. Flight Dynamics, Mouse Stick, Formation, RWR & Bridge Stunt State
// ============================================================================
const flightState = {
  missionMode: 'cruise',
  autopilot: true,
  mouseStick: false,
  mouseX: 0,
  mouseY: 0,
  waypointIndex: 0,
  cameraMode: 'chase',
  smokeMode: 'contrail',
  hudVisible: true,
  gearDown: false,
  airbrake: false,
  gunFiring: false,
  bayOpenTimer: 0,

  yaw: 0.0,
  pitch: 0.03,
  roll: 0.0,

  pitchInput: 0,
  rollInput: 0,
  yawInput: 0,

  throttle: 0.72,
  boost: false,
  speed: 142,
  mach: 0.78,
  prevMach: 0.78,
  verticalSpeed: 0,
  gForce: 1.0,

  onDeck: false,
  arrestedWire: false,
  catapultTimer: 0,
  bridgeCooldown: 0,
  bridgeStuntCount: 0,
  statusBanner: '',
  statusBannerTimer: 0,

  barrelRollTimer: 0,
  barrelRollActive: false,
  barrelRollAngle: 0
};

function showBanner(msg, duration = 3.2) {
  if(studio && !studio.parked && !studio.legacy && !studio.menu && flightState.hudVisible)studio.notice(msg.replace(/^[^A-Za-z0-9\u4e00-\u9fff]+/u,'').split('//')[0].trim(),duration*800);
  flightState.statusBanner = msg;
  flightState.statusBannerTimer = duration;
}

window.addEventListener('pointerdown', () => {if(!studio?.parked)audio.unlock()}, { passive: true });

// Mouse Fly-By-Wire Virtual Stick Listener
window.addEventListener('pointermove', (e) => {
  if (studio?.parked || studio?.menu || studio?.paused || !flightState.mouseStick) return;
  flightState.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
  flightState.mouseY = (e.clientY / window.innerHeight) * 2 - 1;
});

renderer.domElement.addEventListener('mousedown', (e) => {
  if (!studio?.legacy || studio.parked || studio.menu || !flightState.mouseStick || flightState.cameraMode === 'orbit') return;
  if (e.button === 0) setGunFiring(true);
  if (e.button === 2) fireMissileWithBay();
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0 && flightState.mouseStick) setGunFiring(false);
});
renderer.domElement.addEventListener('contextmenu', (e) => {
  if (flightState.mouseStick) e.preventDefault();
});

const keys = new Set();
window.addEventListener('keydown', (e) => {
  if(studio?.parked||e.target.tagName==='INPUT')return;
  audio.unlock();
  const code = e.code;
  if(studio?.parked || studio?.menu || studio?.paused || e.metaKey || e.altKey)return;
  if(!studio?.legacy && !/^(Arrow|Shift|Control|Space|Digit|Key[WASDQEBVUOYRPLKGCTHM])/.test(code))return;
  keys.add(code);

  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
    e.preventDefault();
  }

  if (['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
    if (flightState.autopilot) {
      setAutopilot(false);
    }
  }

  if (code === 'Space') handleBoostOrCatapult(true);
  if (code === 'KeyF') fireMissileWithBay();
  if (code === 'KeyJ') setGunFiring(true);
  if (code === 'KeyX') combat.triggerFlareSalvo();
  if (code === 'KeyB') toggleAirbrake();
  if (code === 'KeyV') cycleLivery();
  if (code === 'KeyU') cycleFormation();
  if (code === 'KeyO') triggerFormationBreak();
  if (code === 'KeyY') toggleMouseStick();
  if (code === 'KeyR') triggerBarrelRoll();
  if (code === 'KeyP') setAutopilot(!flightState.autopilot);
  if (code === 'KeyL') startApproach('carrier_ils');
  if (code === 'KeyK') startApproach('runway_ils');
  if (code === 'KeyG') toggleGear();
  if (code === 'KeyC') cycleCamera();
  if (code === 'KeyT') cycleSmoke();
  if (code === 'KeyH') toggleHud();
  if (code === 'KeyM') toggleAudio();

  if (code === 'Digit1') selectAircraft('fighter');
  if (code === 'Digit2') selectAircraft('swing');
  if (code === 'Digit3') selectAircraft('hypersonic');
  if (code === 'Digit4') selectAircraft('airliner');
  if (code === 'Digit5') selectAircraft('prop');
  if (code === 'Digit6') selectAircraft('racer');
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'Space') setBoost(false);
  if (e.code === 'KeyJ') setGunFiring(false);
});

// ============================================================================
// 4. UI Controls & Synchronizers
// ============================================================================
const AIRCRAFT_NAMES = {
  racer:'NX-7 流光 · 双尾撑竞速机',
  fighter: 'J-X 逐光 · 双发喷气机',
  swing: 'VF-88 游隼 · 可变后掠翼',
  hypersonic: 'HX-6 暗星 · 试验飞行器',
  airliner: 'A-929 远洋 · 四发宽体客机',
  prop: 'EX-X 流星 · 螺旋桨特技机'
};

const FORMATION_LABELS = {
  vic3: '🦅 三机楔队 (U)',
  diamond4: '💎 四机菱形 (U)',
  solo: '✈️ 单机独飞 (U)'
};

function syncUIButtons() {
  document.querySelectorAll('[data-aircraft]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.aircraft === activeAircraft.type);
  });
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.preset === world.getPreset());
  });
  document.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.cam === flightState.cameraMode);
  });
  document.querySelectorAll('[data-mission]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mission === flightState.missionMode);
  });

  const liveryBtn = document.getElementById('btn-livery');
  if (liveryBtn) liveryBtn.textContent = `🎨 ${currentLiveryName} (V)`;

  const formBtn = document.getElementById('btn-formation');
  if (formBtn) {
    const mode = wingmen.getMode();
    formBtn.textContent = FORMATION_LABELS[mode];
    formBtn.classList.toggle('active', mode !== 'solo');
  }

  const mouseBtn = document.getElementById('btn-mouse');
  if (mouseBtn) {
    mouseBtn.classList.toggle('active', flightState.mouseStick);
    mouseBtn.textContent = flightState.mouseStick ? '🖱️ 鼠标摇杆开 (Y)' : '🖱️ 鼠标摇杆 (Y)';
  }

  const apBtn = document.getElementById('btn-autopilot');
  if (apBtn) {
    apBtn.classList.toggle('active', flightState.autopilot);
    apBtn.textContent = flightState.autopilot ? '🧭 自动飞行 (P)' : '🕹️ 手动操控 (P)';
  }

  const gunBtn = document.getElementById('btn-gun');
  if (gunBtn) gunBtn.classList.toggle('boost-active', flightState.gunFiring);

  const boostBtn = document.getElementById('btn-boost');
  if (boostBtn) {
    boostBtn.classList.toggle('boost-active', flightState.boost);
    boostBtn.textContent = flightState.onDeck && flightState.speed < 8
      ? '🚀 电磁弹射 (Space)'
      : '🔥 加力音爆 (Space)';
  }

  const brakeBtn = document.getElementById('btn-airbrake');
  if (brakeBtn) brakeBtn.classList.toggle('active', flightState.airbrake);

  const gearBtn = document.getElementById('btn-gear');
  if (gearBtn) gearBtn.classList.toggle('active', flightState.gearDown);

  const smokeBtn = document.getElementById('btn-smoke');
  if (smokeBtn) {
    const labels = {
      contrail: '💨 涡流 (T)',
      tricolor: '🌈 三色拉烟 (T)',
      off: '🚫 无拉烟 (T)'
    };
    smokeBtn.textContent = labels[flightState.smokeMode];
    smokeBtn.classList.toggle('active', flightState.smokeMode !== 'off');
  }

  const hudBtn = document.getElementById('btn-hud');
  if (hudBtn) hudBtn.classList.toggle('active', flightState.hudVisible);

  const audioBtn = document.getElementById('btn-audio');
  if (audioBtn) {
    const on = audio.isEnabled();
    audioBtn.classList.toggle('active', on);
    audioBtn.textContent = on ? '🔊 音效 (M)' : '🔇 静音 (M)';
  }
  studio?.sync();
}

function selectAircraft(type) {
  if (!fleet[type] || activeAircraft.type === type) return;
  if(type==='racer'&&studio?.legacy)studio.setMode(false);
  activeAircraft.mesh.visible = false;
  activeAircraft = fleet[type];
  activeAircraft.mesh.visible = true;
  wingmen.setAircraftType(type);
  world.resetTrails();
  showBanner(`✈️ 全编队已换装机型：${AIRCRAFT_NAMES[type]}`, 3.0);
  syncUIButtons();
}

function cycleLivery() {
  liveryIndex = (liveryIndex + 1) % LIVERY_ORDER.length;
  const id = LIVERY_ORDER[liveryIndex];
  currentLiveryName = applyFleetLivery(fleet, id);
  wingmen.setLivery(id);
  showBanner(`🎨 全编队蒙皮涂装已切换：${currentLiveryName}`, 2.6);
  syncUIButtons();
}

function cycleFormation() {
  const mode = wingmen.cycleMode();
  showBanner(`🦅 编队队形已切换：${FORMATION_LABELS[mode]}`, 2.6);
  syncUIButtons();
}

function triggerFormationBreak() {
  wingmen.triggerBreak();
  showBanner('🌸 王牌表演队四散开花! AIRSHOW BOMB-BURST!', 3.4);
  syncUIButtons();
}

function toggleMouseStick() {
  flightState.mouseStick = !flightState.mouseStick;
  if (flightState.mouseStick) {
    flightState.autopilot = false;
    flightState.mouseX = 0;
    flightState.mouseY = 0;
    showBanner('🖱️ 鼠标虚拟摇杆已开启：移动光标指向飞行 // 左键火神炮 // 右键发射导弹', 4.0);
  } else {
    showBanner('⌨️ 已切回键盘控制模式', 2.2);
  }
  syncUIButtons();
}

function fireMissileWithBay() {
  flightState.bayOpenTimer = 0.85;
  combat.launchMissile(aircraftRig);
}

function setGunFiring(active) {
  flightState.gunFiring = active;
  syncUIButtons();
}

function toggleAirbrake() {
  flightState.airbrake = !flightState.airbrake;
  if (flightState.airbrake) flightState.boost = false;
  showBanner(flightState.airbrake ? '🛑 背部液压减速板已展开' : '✅ 液压减速板已收起', 2.2);
  syncUIButtons();
}

function setAtmosphere(preset) {
  world.applyAtmosphere(preset);
  bloomPass.strength = ({night:.26,storm:.13,sunset:.115,day:.07})[preset];
  bloomPass.threshold=1.56;
  renderer.toneMappingExposure = ({night:.95,storm:.83,sunset:.68,day:.66})[preset];
  studio?.sky(preset);
  if (preset === 'storm') {
    showBanner('⛈️ 雷暴锋面已生成 // 注意狂浪、强降水与高空闪电!', 3.4);
  }
  syncUIButtons();
}

const camOrder = ['chase', 'orbit', 'cockpit','wing','formation', 'flyby'];
let flybyAnchor = new THREE.Vector3();
let flybyCooldown = 0;

function setCameraMode(mode) {
  flightState.cameraMode = mode;
  snapCam = true;
  orbitControls.enabled = mode === 'orbit';
  if (mode === 'orbit') {
    const dist = activeAircraft.type === 'airliner' ? 25 : 19;
    const offset = new THREE.Vector3(dist * 0.85, 6, dist).applyQuaternion(aircraftRig.quaternion);
    camera.position.copy(aircraftRig.position).add(offset);
    orbitControls.target.copy(aircraftRig.position);
    orbitControls.update();
  } else if (mode === 'flyby') {
    flybyCooldown = 0;
  }
  syncUIButtons();
}

function cycleCamera() {
  const idx = (camOrder.indexOf(flightState.cameraMode) + 1) % camOrder.length;
  setCameraMode(camOrder[idx]);
}

function setAutopilot(enabled) {
  flightState.autopilot = enabled;
  if (enabled) flightState.mouseStick = false;
  syncUIButtons();
}

function handleBoostOrCatapult(active) {
  if (active && flightState.onDeck) {
    flightState.catapultTimer = 1.9;
    flightState.arrestedWire = false;
    flightState.onDeck = false;
    flightState.airbrake = false;
    flightState.boost = true;
    flightState.throttle = 1.0;
    flightState.pitch = 0.14;
    audio.playSonicBoom();
    showBanner('🚀 电磁弹射起飞! EMALS CATAPULT LAUNCH!', 3.2);
    syncUIButtons();
    return;
  }
  setBoost(active);
}

function setBoost(active) {
  if (active) {
    flightState.airbrake = false;
    if (!flightState.boost) audio.playSonicBoom();
  }
  flightState.boost = active;
  syncUIButtons();
}

function startApproach(mode) {
  flightState.missionMode = mode;
  flightState.onDeck = false;
  flightState.arrestedWire = false;
  flightState.catapultTimer = 0;
  flightState.boost = false;
  flightState.airbrake = false;
  flightState.mouseStick = false;
  world.resetTrails();

  snapCam = true;
  if (mode === 'cruise') {
    restoreCruise();
    flightState.gearDown = false;
    flightState.autopilot = true;
    flightState.throttle = 0.74;
    showBanner('🧭 已切入峡谷群岛巡航航线', 2.6);
  } else if (mode === 'carrier_ils') {
    const distAstern = 1080;
    aircraftRig.position.set(
      CARRIER_CONFIG.x - 4,
      CARRIER_CONFIG.deckY + 1.45 + Math.tan(THREE.MathUtils.degToRad(3.6)) * distAstern,
      CARRIER_CONFIG.touchdownZ + distAstern
    );
    flightState.yaw = 0;
    flightState.pitch = -0.04;
    flightState.roll = 0;
    flightState.speed = 68;
    flightState.throttle = 0.36;
    flightState.gearDown = true;
    flightState.autopilot = true;
    smoothCamPos.set(aircraftRig.position.x, aircraftRig.position.y + 6, aircraftRig.position.z + 22);
    showBanner('⚓ CVN-88 航母战斗群 ILS 进近已建立 // 护航驱逐舰伴航中', 4.0);
  } else if (mode === 'runway_ils') {
    const distAstern = 1180;
    aircraftRig.position.set(
      RUNWAY_CONFIG.x,
      RUNWAY_CONFIG.deckY + 1.45 + Math.tan(THREE.MathUtils.degToRad(3.5)) * distAstern,
      RUNWAY_CONFIG.touchdownZ + distAstern
    );
    flightState.yaw = 0;
    flightState.pitch = -0.04;
    flightState.roll = 0;
    flightState.speed = 70;
    flightState.throttle = 0.38;
    flightState.gearDown = true;
    flightState.autopilot = true;
    smoothCamPos.set(aircraftRig.position.x, aircraftRig.position.y + 6, aircraftRig.position.z + 22);
    showBanner('🛬 海岛机场 RWY-36 ILS 仪表进近已建立', 3.6);
  }

  syncUIButtons();
}

function triggerBarrelRoll() {
  if(!studio?.legacy && flightState.autopilot)setAutopilot(false);
  if (!flightState.barrelRollActive && !flightState.onDeck) {
    flightState.barrelRollActive = true;
    flightState.barrelRollTimer = 0;
  }
}

function toggleGear() {
  flightState.gearDown = !flightState.gearDown;
  showBanner(flightState.gearDown ? '正在放下起落架' : '正在收起起落架', 1.8);
  syncUIButtons();
}

function cycleSmoke() {
  const order = ['contrail', 'tricolor', 'off'];
  flightState.smokeMode = order[(order.indexOf(flightState.smokeMode) + 1) % order.length];
  world.resetTrails();
  syncUIButtons();
}

function toggleHud() {
  flightState.hudVisible = !flightState.hudVisible;
  hudCanvas.style.opacity = flightState.hudVisible ? '1' : '0';
  studio?.overlay(flightState.hudVisible);
  syncUIButtons();
}

function toggleAudio() {
  audio.toggleMute();
  syncUIButtons();
}

// Bind DOM Buttons
document.querySelectorAll('[data-aircraft]').forEach((btn) => {
  btn.addEventListener('click', () => selectAircraft(btn.dataset.aircraft));
});
document.querySelectorAll('[data-preset]').forEach((btn) => {
  btn.addEventListener('click', () => setAtmosphere(btn.dataset.preset));
});
document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => setCameraMode(btn.dataset.cam));
});
document.querySelectorAll('[data-mission]').forEach((btn) => {
  btn.addEventListener('click', () => startApproach(btn.dataset.mission));
});

document.getElementById('btn-livery')?.addEventListener('click', cycleLivery);
document.getElementById('btn-formation')?.addEventListener('click', cycleFormation);
document.getElementById('btn-break')?.addEventListener('click', triggerFormationBreak);
document.getElementById('btn-mouse')?.addEventListener('click', toggleMouseStick);
document.getElementById('btn-autopilot')?.addEventListener('click', () => setAutopilot(!flightState.autopilot));
document.getElementById('btn-missile')?.addEventListener('click', fireMissileWithBay);
document.getElementById('btn-flare')?.addEventListener('click', () => combat.triggerFlareSalvo());
document.getElementById('btn-airbrake')?.addEventListener('click', toggleAirbrake);
document.getElementById('btn-roll')?.addEventListener('click', triggerBarrelRoll);
document.getElementById('btn-gear')?.addEventListener('click', toggleGear);
document.getElementById('btn-smoke')?.addEventListener('click', cycleSmoke);
document.getElementById('btn-hud')?.addEventListener('click', toggleHud);
document.getElementById('btn-audio')?.addEventListener('click', toggleAudio);

const gunBtnEl = document.getElementById('btn-gun');
if (gunBtnEl) {
  gunBtnEl.addEventListener('pointerdown', () => setGunFiring(true));
  gunBtnEl.addEventListener('pointerup', () => setGunFiring(false));
  gunBtnEl.addEventListener('pointerleave', () => setGunFiring(false));
}

const boostBtnEl = document.getElementById('btn-boost');
if (boostBtnEl) {
  boostBtnEl.addEventListener('pointerdown', () => handleBoostOrCatapult(true));
  boostBtnEl.addEventListener('pointerup', () => setBoost(false));
  boostBtnEl.addEventListener('pointerleave', () => setBoost(false));
}

syncUIButtons();

// ============================================================================
// 5. Flight Physics, Mouse Stick, Bridge Fly-Under Stunt & Carrier Trap
// ============================================================================
const eulerYXZ = new THREE.Euler(0, 0, 0, 'YXZ');
const forwardVec = new THREE.Vector3();
const toTargetVec = new THREE.Vector3();
const smoothCamPos = new THREE.Vector3(0, 82, 204);
const smoothCamLook = new THREE.Vector3(0, 74, 160);
const prevOrbitPlanePos = new THREE.Vector3().copy(aircraftRig.position);
const followOffset = new THREE.Vector3();
const followLook = new THREE.Vector3();
let snapCam = true;
function restoreCruise(){
  Object.assign(flightState,{missionMode:'cruise',waypointIndex:0,gearDown:false,airbrake:false,autopilot:true,
    mouseStick:false,boost:false,onDeck:false,arrestedWire:false,catapultTimer:0,speed:126,throttle:.72,
    roll:0,pitch:-.08,yaw:0,rollInput:0,pitchInput:0,yawInput:0,gForce:1,barrelRollActive:false,barrelRollAngle:0,barrelRollTimer:0,statusBannerTimer:0});
  aircraftRig.position.set(0,132,397);
  cruise.reset();snapCam=true;
  world.resetTrails();wingmen.reset?.();prevOrbitPlanePos.copy(aircraftRig.position);
}


function getActiveIlsTarget() {
  if (flightState.missionMode === 'carrier_ils') {
    return {
      name: 'CVN-88',
      x: CARRIER_CONFIG.x - 4,
      y: CARRIER_CONFIG.deckY + 1.45,
      z: CARRIER_CONFIG.touchdownZ,
      slopeDeg: 3.6
    };
  }
  if (flightState.missionMode === 'runway_ils') {
    return {
      name: 'RWY-36',
      x: RUNWAY_CONFIG.x,
      y: RUNWAY_CONFIG.deckY + 1.45,
      z: RUNWAY_CONFIG.touchdownZ,
      slopeDeg: 3.5
    };
  }
  return null;
}

function updateFlightPhysics(dt) {
  if (flightState.statusBannerTimer > 0) flightState.statusBannerTimer -= dt;
  if (flightState.bayOpenTimer > 0) flightState.bayOpenTimer = Math.max(0, flightState.bayOpenTimer - dt);
  if (flightState.bridgeCooldown > 0) flightState.bridgeCooldown -= dt;

  if(!studio.legacy && flightState.missionMode==='cruise' && flightState.autopilot){
    cruise.update(dt,flightState,aircraftRig,activeAircraft);return;
  }
  cruise.release();
  if (flightState.onDeck) {
    flightState.pitch = THREE.MathUtils.lerp(flightState.pitch, 0, dt * 8);
    flightState.roll = THREE.MathUtils.lerp(flightState.roll, 0, dt * 8);
    flightState.airbrake = flightState.speed > 5;
    flightState.speed = Math.max(0, flightState.speed - (flightState.arrestedWire ? 88 : 34) * dt);
    flightState.mach = (flightState.speed * 3.65) / 661.5;

    eulerYXZ.set(flightState.pitch, flightState.yaw, flightState.roll);
    aircraftRig.quaternion.setFromEuler(eulerYXZ);
    forwardVec.set(0, 0, -1).applyQuaternion(aircraftRig.quaternion);
    aircraftRig.position.addScaledVector(forwardVec, flightState.speed * dt);
    flightState.verticalSpeed = 0;
    flightState.gForce = 1.0;

    if (flightState.speed < 1.0) {
      flightState.speed = 0;
      flightState.airbrake = false;
      syncUIButtons();
    }
    return;
  }

  if (flightState.catapultTimer > 0) {
    flightState.catapultTimer -= dt;
    if (flightState.catapultTimer <= 0.6 && flightState.gearDown) {
      flightState.gearDown = false;
      flightState.missionMode = 'cruise';
      syncUIButtons();
    }
  }

  let targetPitchCmd = 0;
  let targetRollCmd = 0;
  let targetYawCmd = 0;

  const ils = getActiveIlsTarget();

  if (flightState.autopilot) {
    if (ils && aircraftRig.position.z > ils.z - 20) {
      toTargetVec.set(ils.x - aircraftRig.position.x, ils.y - aircraftRig.position.y, ils.z - aircraftRig.position.z);
      const desiredYaw = Math.atan2(-toTargetVec.x, -toTargetVec.z);
      const yawDiff = Math.atan2(Math.sin(desiredYaw - flightState.yaw), Math.cos(desiredYaw - flightState.yaw));

      const desiredRoll = THREE.MathUtils.clamp(yawDiff * 1.8, -0.45, 0.45);
      targetRollCmd = THREE.MathUtils.clamp((desiredRoll - flightState.roll) * 3.0, -1, 1);

      const horizDist = Math.max(8, Math.hypot(toTargetVec.x, toTargetVec.z));
      const desiredPitch = THREE.MathUtils.clamp(Math.atan2(toTargetVec.y, horizDist), -0.22, 0.18);
      targetPitchCmd = THREE.MathUtils.clamp((desiredPitch - flightState.pitch) * 3.5, -1, 1);
      targetYawCmd = THREE.MathUtils.clamp(yawDiff * 1.2, -1, 1);

      flightState.throttle = THREE.MathUtils.lerp(flightState.throttle, 0.32, dt * 2.0);
    } else {
      const wp = world.waypoints[flightState.waypointIndex];
      toTargetVec.subVectors(wp, aircraftRig.position);
      if (toTargetVec.length() < 125) {
        flightState.waypointIndex = (flightState.waypointIndex + 1) % world.waypoints.length;
      }

      const desiredYaw = Math.atan2(-toTargetVec.x, -toTargetVec.z);
      const yawDiff = Math.atan2(Math.sin(desiredYaw - flightState.yaw), Math.cos(desiredYaw - flightState.yaw));
      const desiredRoll = THREE.MathUtils.clamp(yawDiff * 1.45, -0.85, 0.85);
      targetRollCmd = THREE.MathUtils.clamp((desiredRoll - flightState.roll) * 2.2, -1, 1);

      const horizDist = Math.max(10, Math.hypot(toTargetVec.x, toTargetVec.z));
      const desiredPitch = THREE.MathUtils.clamp(Math.atan2(toTargetVec.y, horizDist), -0.38, 0.42);
      targetPitchCmd = THREE.MathUtils.clamp((desiredPitch - flightState.pitch) * 2.6, -1, 1);
      targetYawCmd = THREE.MathUtils.clamp(yawDiff * 0.65, -1, 1);
      flightState.throttle = THREE.MathUtils.lerp(flightState.throttle, 0.74, dt * 1.5);
    }
  } else {
    if (flightState.mouseStick) {
      // Smooth deadzoned Mouse Fly-By-Wire Virtual Stick
      const mx = Math.abs(flightState.mouseX) < 0.06 ? 0 : flightState.mouseX;
      const my = Math.abs(flightState.mouseY) < 0.06 ? 0 : flightState.mouseY;
      const desiredRoll = THREE.MathUtils.clamp(-mx * 1.15, -1.05, 1.05);
      targetRollCmd = THREE.MathUtils.clamp((desiredRoll - flightState.roll) * 2.4, -1, 1);
      targetPitchCmd = THREE.MathUtils.clamp(-my * 1.35, -1, 1);
      targetYawCmd = THREE.MathUtils.clamp(-mx * 0.45, -1, 1);
    }

    if (keys.has('ArrowUp') || keys.has('KeyS')) targetPitchCmd += 1;
    if (keys.has('ArrowDown') || keys.has('KeyW')) targetPitchCmd -= 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) targetRollCmd += 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) targetRollCmd -= 1;
    if (keys.has('KeyQ')) targetYawCmd += 1;
    if (keys.has('KeyE')) targetYawCmd -= 1;

    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) {
      flightState.throttle = Math.min(1.0, flightState.throttle + dt * 0.55);
    }
    if (keys.has('ControlLeft') || keys.has('ControlRight')) {
      flightState.throttle = Math.max(0.2, flightState.throttle - dt * 0.55);
    }
  }

  // Bridge Fly-Under Stunt Detection!
  if (
    flightState.bridgeCooldown <= 0 &&
    Math.abs(aircraftRig.position.z - BRIDGE_CONFIG.z) < 16 &&
    Math.abs(aircraftRig.position.x - BRIDGE_CONFIG.x) < BRIDGE_CONFIG.spanHalf - 8 &&
    aircraftRig.position.y < BRIDGE_CONFIG.deckY - 2 &&
    aircraftRig.position.y > 4
  ) {
    flightState.bridgeCooldown = 5.0;
    flightState.bridgeStuntCount++;
    audio.playSonicBoom();
    showBanner(`🏆 极限低空穿桥特技成功! BRIDGE FLY-UNDER x${flightState.bridgeStuntCount}!`, 4.0);
  }

  // Check Carrier & Runway Touchdown
  const overCarrier =
    Math.abs(aircraftRig.position.x - CARRIER_CONFIG.x) < CARRIER_CONFIG.width * 0.44 &&
    aircraftRig.position.z >= CARRIER_CONFIG.bowZ &&
    aircraftRig.position.z <= CARRIER_CONFIG.sternZ;

  const overRunway =
    Math.abs(aircraftRig.position.x - RUNWAY_CONFIG.x) < RUNWAY_CONFIG.width * 0.48 &&
    Math.abs(aircraftRig.position.z - RUNWAY_CONFIG.z) <= RUNWAY_CONFIG.length * 0.48;

  if (overCarrier && flightState.catapultTimer <= 0 && aircraftRig.position.y <= CARRIER_CONFIG.deckY + 1.85) {
    aircraftRig.position.y = CARRIER_CONFIG.deckY + 1.45;
    if (flightState.gearDown && aircraftRig.position.z >= CARRIER_CONFIG.arrestMinZ - 40) {
      flightState.onDeck = true;
      flightState.arrestedWire = true;
      flightState.airbrake = true;
      audio.playCarrierTrap();
      showBanner('⚡ 尾钩成功挂住 #3 阻拦索! (按 Space 电磁弹射起飞)', 6.0);
      syncUIButtons();
      return;
    }
  } else if (overRunway && flightState.missionMode === 'runway_ils' && flightState.catapultTimer <= 0 && aircraftRig.position.y <= RUNWAY_CONFIG.deckY + 1.85) {
    aircraftRig.position.y = RUNWAY_CONFIG.deckY + 1.45;
    if (flightState.gearDown) {
      flightState.onDeck = true;
      flightState.arrestedWire = false;
      flightState.airbrake = true;
      audio.playCarrierTrap();
      showBanner('🛬 海岛跑道平稳接地 // 扰流减速板已展开! (按 Space 复飞)', 5.5);
      syncUIButtons();
      return;
    }
  }

  // Allow exciting ultra-low sea-skimming down to 8m over open ocean while still protecting terrain peaks!
  const landingClearanceBypass = flightState.gearDown && (overCarrier || overRunway || ils !== null);
  const rawGround = getTerrainHeight(aircraftRig.position.x, aircraftRig.position.z);
  const isOverOpenSea = rawGround < -2.0;
  const groundY = Math.max(0, rawGround);
  const minSafeFloor = isOverOpenSea ? 10.5 : 22.0;
  const clearance = aircraftRig.position.y - groundY;

  if (!landingClearanceBypass && clearance < minSafeFloor) {
    const urgency = THREE.MathUtils.clamp((minSafeFloor - clearance) / 14, 0, 1);
    flightState.pitch = THREE.MathUtils.lerp(flightState.pitch, 0.26, urgency * dt * 5.0);
    flightState.roll = THREE.MathUtils.lerp(flightState.roll, 0, urgency * dt * 4.0);
    if (aircraftRig.position.y < groundY + 4.8) {
      aircraftRig.position.y = groundY + 4.8;
    }
  }

  const responsiveness=({fighter:1,swing:.93,hypersonic:.81,airliner:.56,prop:1.18,racer:1.09})[activeAircraft.type] || 1;
  flightState.pitchInput = THREE.MathUtils.lerp(flightState.pitchInput,targetPitchCmd,1-Math.exp(-dt*7.5*responsiveness));
  flightState.rollInput = THREE.MathUtils.lerp(flightState.rollInput, targetRollCmd, 1-Math.exp(-dt*8*responsiveness));
  flightState.yawInput = THREE.MathUtils.lerp(flightState.yawInput, targetYawCmd, 1-Math.exp(-dt*6*responsiveness));

  const agility = activeAircraft.agility || 1.15;
  flightState.pitch = THREE.MathUtils.clamp(flightState.pitch + flightState.pitchInput * 1.15 * agility * dt, -1.05, 1.05);
  flightState.roll = THREE.MathUtils.clamp(flightState.roll + flightState.rollInput * 2.15 * agility * dt, -1.38, 1.38);

  if (!flightState.autopilot && !flightState.mouseStick && Math.abs(targetRollCmd) < 0.05) {
    flightState.roll = THREE.MathUtils.lerp(flightState.roll, 0, dt * 1.1);
  }

  const bankTurnRate = Math.sin(flightState.roll) * 0.72 * (flightState.airbrake ? 1.25 : 1.0);
  flightState.yaw += (bankTurnRate + flightState.yawInput * 0.42) * dt;

  if (flightState.barrelRollActive) {
    flightState.barrelRollTimer += dt * 1.55;
    if (flightState.barrelRollTimer >= 1.0) {
      flightState.barrelRollActive = false;
      flightState.barrelRollAngle = 0;
    } else {
      const t = flightState.barrelRollTimer;
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      flightState.barrelRollAngle = -ease * Math.PI * 2;
    }
  }

  const baseMax = activeAircraft.maxBaseSpeed || 170;
  const boostMax = activeAircraft.maxBoostSpeed || 260;
  let desiredSpeed = (flightState.boost || flightState.catapultTimer > 0)
    ? boostMax
    : THREE.MathUtils.lerp(56, baseMax, flightState.throttle);
  if (flightState.airbrake) desiredSpeed *= 0.58;

  flightState.speed = THREE.MathUtils.lerp(
    flightState.speed,
    desiredSpeed,
    dt * (flightState.catapultTimer > 0 ? 4.8 : flightState.airbrake ? 3.2 : 2.4)
  );

  const currMach = (flightState.speed * 3.65) / 661.5;
  flightState.mach = currMach;
  if (flightState.prevMach < 1.0 && currMach >= 1.0) {
    audio.playSonicBoom();
    showBanner('💥 MACH 1.0 突破音障! SONIC BOOM!', 2.4);
  }
  flightState.prevMach = currMach;

  eulerYXZ.set(flightState.pitch, flightState.yaw, flightState.roll + flightState.barrelRollAngle);
  aircraftRig.quaternion.setFromEuler(eulerYXZ);

  forwardVec.set(0, 0, -1).applyQuaternion(aircraftRig.quaternion);
  const prevY = aircraftRig.position.y;
  aircraftRig.position.addScaledVector(forwardVec, flightState.speed * dt);
  flightState.verticalSpeed = (aircraftRig.position.y - prevY) / Math.max(dt, 0.001);

  const turnG = 1.0 / Math.max(0.30, Math.cos(Math.min(1.25, Math.abs(flightState.roll))));
  const pullG = 1.0 + Math.abs(flightState.pitchInput) * 3.2 + (flightState.barrelRollActive ? 2.1 : 0);
  flightState.gForce = THREE.MathUtils.lerp(
    flightState.gForce,
    THREE.MathUtils.clamp(Math.max(turnG, pullG), 1.0, 9.0),
    dt * 4.5
  );
}

function updateCamera(dt, time) {
  const targetFov = flightState.cameraMode === 'wing' ? 67 : flightState.cameraMode === 'cockpit'
    ? (flightState.boost ? 76 : 66)
    : (flightState.boost ? 70 : 56);
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, dt * 4.5);
    camera.updateProjectionMatrix();
  }

  if (flightState.cameraMode === 'chase' || flightState.cameraMode==='formation') {
    const wide = flightState.cameraMode==='formation';
    const size=({fighter:1,airliner:1.36,swing:1.1,prop:.78,hypersonic:1.1,racer:1.02})[activeAircraft.type]||1;
    const dist=(wide?73:18.6*size)*Math.max(1,1.17/camera.aspect);
    const climb=new THREE.Euler(flightState.pitch*.76,flightState.yaw,flightState.roll*.28,'YXZ');
    const eye=new THREE.Vector3(0,wide?16:5.14*size,dist+(flightState.boost?2:0)).applyEuler(climb);
    const gaze=new THREE.Vector3(0,wide?1.8:1.35,-11*size).applyQuaternion(aircraftRig.quaternion);
    const bump=(world.getPreset()==='storm'?.107:.018)*(flightState.boost?1.65:1);
    eye.x+=bump*Math.sin(time*5.6);eye.y+=bump*(Math.sin(time*6.1)+Math.sin(time*11.1)*.54);
    followOffset.lerp(eye,snapCam?1:1-Math.exp(-dt*8.7));
    followLook.lerp(gaze,snapCam?1:1-Math.exp(-dt*13));
    camera.position.copy(aircraftRig.position).add(followOffset);
    camera.position.y=Math.max(camera.position.y, getTerrainHeight(camera.position.x,camera.position.z)+3.5);
    smoothCamLook.copy(aircraftRig.position).add(followLook);
    camera.up.set(0,1,0).applyAxisAngle(forwardVec.set(0,0,1).applyQuaternion(aircraftRig.quaternion),flightState.roll*.17);
    camera.lookAt(smoothCamLook);
    snapCam=false;
  } else if (flightState.cameraMode === 'wing') {
    // A chase camera mounted just behind the wing. Keep the view relative to the current model.
    const tip=activeAircraft.wingtipLeft;
    const span=Math.max(4.2,Math.abs(tip.x));
    const lens=1+Math.max(0,1-camera.aspect)*.84;
    const offset=new THREE.Vector3(-span*(1.01+.56*lens),span*(.31+.11*lens)+.14,tip.z+span*(.49*lens));
    const gaze=new THREE.Vector3(-span*.32,.63,-span*.23);
    const noise=world.getPreset()==='storm'?.075:.012;
    offset.y+=noise*(Math.sin(time*6.15)+Math.cos(time*10.3)*.48);
    camera.position.copy(offset).applyMatrix4(aircraftRig.matrixWorld);
    camera.up.set(0,1,0).applyQuaternion(aircraftRig.quaternion);
    camera.lookAt(gaze.applyMatrix4(aircraftRig.matrixWorld));
  } else if (flightState.cameraMode === 'orbit') {
    const deltaMove = aircraftRig.position.clone().sub(prevOrbitPlanePos);
    camera.position.add(deltaMove);
    orbitControls.target.copy(aircraftRig.position);
    camera.up.set(0, 1, 0);
    orbitControls.update();
  } else if (flightState.cameraMode === 'cockpit') {
    const camPos = activeAircraft.cockpitCamPos.clone().applyMatrix4(aircraftRig.matrixWorld);
    const buffet=world.getPreset()==='storm'?.055:.015;
    camPos.y+=Math.sin(time*5.7)*buffet;
    camPos.x+=Math.sin(time*7.2)*buffet*.81;
    const lookPos = activeAircraft.cockpitLookOffset.clone().applyMatrix4(aircraftRig.matrixWorld);
    const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(aircraftRig.quaternion);
    camera.position.copy(camPos);
    camera.up.copy(upVec);
    camera.lookAt(lookPos);
  } else if (flightState.cameraMode === 'flyby') {
    flybyCooldown -= dt;
    const dist = camera.position.distanceTo(aircraftRig.position);
    if (flybyCooldown <= 0 || dist > 420) {
      const side = Math.random() > 0.5 ? 1 : -1;
      const ahead = new THREE.Vector3(side * 36, 11, -240)
        .applyQuaternion(aircraftRig.quaternion)
        .add(aircraftRig.position);
      const minGround = Math.max(8, getTerrainHeight(ahead.x, ahead.z) + 12);
      ahead.y = Math.max(ahead.y, minGround);
      flybyAnchor.copy(ahead);
      flybyCooldown = 4.8;
    }
    camera.position.copy(flybyAnchor);
    camera.up.set(0, 1, 0);
    camera.lookAt(aircraftRig.position);
  }

  prevOrbitPlanePos.copy(aircraftRig.position);
}

// ============================================================================
// 6. High-DPI Tactical HUD + RWR Alert + 2D Doppler Radar Minimap
// ============================================================================
function resizeHudCanvas() {
  const dpr = Math.min(window.devicePixelRatio, 2);
  hudCanvas.width = Math.floor(window.innerWidth * dpr);
  hudCanvas.height = Math.floor(window.innerHeight * dpr);
  hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeHudCanvas();

function drawDopplerRadar(time, h) {
  const rx = 86;
  const ry = h - 138;
  const radius = 62;
  const maxRange = 2200;

  hudCtx.save();
  // Translucent dark radar glass bezel
  hudCtx.fillStyle = 'rgba(6, 12, 24, 0.72)';
  hudCtx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
  hudCtx.lineWidth = 1.5;
  hudCtx.beginPath();
  hudCtx.arc(rx, ry, radius, 0, Math.PI * 2);
  hudCtx.fill();
  hudCtx.stroke();

  hudCtx.clip();

  // Range rings & crosshairs
  hudCtx.strokeStyle = 'rgba(52, 211, 153, 0.2)';
  hudCtx.lineWidth = 1;
  hudCtx.beginPath();
  hudCtx.arc(rx, ry, radius * 0.5, 0, Math.PI * 2);
  hudCtx.moveTo(rx - radius, ry);
  hudCtx.lineTo(rx + radius, ry);
  hudCtx.moveTo(rx, ry - radius);
  hudCtx.lineTo(rx, ry + radius);
  hudCtx.stroke();

  // Rotating Doppler Sweep Sector
  const sweepAngle = (time * 2.6) % (Math.PI * 2);
  hudCtx.fillStyle = 'rgba(52, 211, 153, 0.16)';
  hudCtx.beginPath();
  hudCtx.moveTo(rx, ry);
  hudCtx.arc(rx, ry, radius, sweepAngle - 0.55, sweepAngle);
  hudCtx.closePath();
  hudCtx.fill();

  // Helper to project world XZ into Heading-Up Radar Coordinates
  // Forward (-Z when yaw=0) maps to UP (-Y on screen)
  const cosY = Math.cos(flightState.yaw);
  const sinY = Math.sin(flightState.yaw);
  const px = aircraftRig.position.x;
  const pz = aircraftRig.position.z;

  function toRadar(wx, wz) {
    const dx = wx - px;
    const dz = wz - pz;
    // Rotate by -yaw around Y so player's nose is always UP!
    const lx = dx * cosY - dz * sinY;
    const lz = dx * sinY + dz * cosY;
    const scale = radius / maxRange;
    return [rx + lx * scale, ry + lz * scale];
  }

  // 1. Landmarks: Runway (Cyan bar), CVN-88 Carrier (Blue ship), Sea Bridge (Amber bar)
  const [rwx, rwz] = toRadar(RUNWAY_CONFIG.x, RUNWAY_CONFIG.z);
  hudCtx.fillStyle = '#38bdf8';
  hudCtx.fillRect(rwx - 2, rwz - 6, 4, 12);

  const [cvx, cvz] = toRadar(CARRIER_CONFIG.x, CARRIER_CONFIG.z);
  hudCtx.fillStyle = '#60a5fa';
  hudCtx.fillRect(cvx - 3, cvz - 5, 6, 10);

  const [brx, brz] = toRadar(BRIDGE_CONFIG.x, BRIDGE_CONFIG.z);
  hudCtx.fillStyle = '#fb923c';
  hudCtx.fillRect(brx - 5, brz - 1.5, 10, 3);

  // 2. Friendly Wingmen (Green dots)
  hudCtx.fillStyle = '#4ade80';
  for (const wp of wingmen.getActivePositions()) {
    const [wx, wz] = toRadar(wp.x, wp.z);
    hudCtx.beginPath();
    hudCtx.arc(wx, wz, 2.5, 0, Math.PI * 2);
    hudCtx.fill();
  }

  // 3. Hostile Bogeys (Red diamonds) & Incoming Missiles (Flashing Red-Yellow)
  const contacts = combat.getRadarContacts();
  hudCtx.fillStyle = '#f43f5e';
  for (const dp of contacts.drones) {
    const [bx, bz] = toRadar(dp.x, dp.z);
    hudCtx.fillRect(bx - 2.5, bz - 2.5, 5, 5);
  }

  if (Math.floor(time * 10) % 2 === 0) {
    hudCtx.fillStyle = '#fef08a';
    for (const emp of contacts.enemyMissiles) {
      const [mx, mz] = toRadar(emp.x, emp.z);
      hudCtx.beginPath();
      hudCtx.arc(mx, mz, 3.5, 0, Math.PI * 2);
      hudCtx.fill();
    }
  }

  // Center Own-Ship White Triangle
  hudCtx.fillStyle = '#ffffff';
  hudCtx.beginPath();
  hudCtx.moveTo(rx, ry - 5);
  hudCtx.lineTo(rx - 4, ry + 4);
  hudCtx.lineTo(rx + 4, ry + 4);
  hudCtx.closePath();
  hudCtx.fill();

  hudCtx.restore();

  hudCtx.fillStyle = 'rgba(52, 211, 153, 0.85)';
  hudCtx.font = '700 10px ui-monospace, SFMono-Regular, Consolas, monospace';
  hudCtx.textAlign = 'center';
  hudCtx.fillText('DOPPLER RADAR 2.2KM', rx, ry + radius + 14);
}

function drawTacticalHud(time) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  hudCtx.clearRect(0, 0, w, h);
  if (!flightState.hudVisible) return;

  const cx = w * 0.5;
  const cy = h * 0.5;
  const lockInfo = combat.getLockState();
  const rwr = combat.getRwrState();
  const hudColor = rwr.inbound
    ? 'rgba(244, 63, 94, 0.94)'
    : flightState.boost
      ? 'rgba(251, 146, 60, 0.92)'
      : 'rgba(52, 211, 153, 0.9)';
  const dimColor = flightState.boost ? 'rgba(251, 146, 60, 0.35)' : 'rgba(52, 211, 153, 0.34)';

  hudCtx.save();
  hudCtx.strokeStyle = hudColor;
  hudCtx.fillStyle = hudColor;
  hudCtx.lineWidth = 1.6;
  hudCtx.shadowColor = 'rgba(2, 6, 23, 0.85)';
  hudCtx.shadowBlur = 4;
  hudCtx.font = '600 12px ui-monospace, SFMono-Regular, Consolas, monospace';

  // 1. Center Bore-Sight + Mouse Virtual Stick Cursor
  hudCtx.beginPath();
  hudCtx.moveTo(cx - 22, cy);
  hudCtx.lineTo(cx - 8, cy);
  hudCtx.lineTo(cx - 4, cy + 5);
  hudCtx.lineTo(cx, cy);
  hudCtx.lineTo(cx + 4, cy + 5);
  hudCtx.lineTo(cx + 8, cy);
  hudCtx.lineTo(cx + 22, cy);
  hudCtx.stroke();

  if (flightState.mouseStick) {
    const mx = cx + flightState.mouseX * 180;
    const my = cy + flightState.mouseY * 140;
    hudCtx.strokeStyle = '#38bdf8';
    hudCtx.beginPath();
    hudCtx.arc(mx, my, 10, 0, Math.PI * 2);
    hudCtx.moveTo(cx, cy);
    hudCtx.lineTo(mx, my);
    hudCtx.stroke();
    hudCtx.strokeStyle = hudColor;
  }

  if (flightState.gunFiring) {
    hudCtx.strokeStyle = '#fbbf24';
    hudCtx.beginPath();
    hudCtx.arc(cx, cy, 14, 0, Math.PI * 2);
    hudCtx.stroke();
    hudCtx.strokeStyle = hudColor;
  }

  // 2. Pitch Ladder
  hudCtx.save();
  hudCtx.beginPath();
  hudCtx.rect(cx - 150, cy - 135, 300, 270);
  hudCtx.clip();
  hudCtx.translate(cx, cy);
  hudCtx.rotate(-flightState.roll);

  const pitchDeg = THREE.MathUtils.radToDeg(flightState.pitch);
  const pxPerDeg = 5.2;
  for (let deg = -30; deg <= 30; deg += 10) {
    const y = (pitchDeg - deg) * pxPerDeg;
    if (Math.abs(y) > 155) continue;

    if (deg === 0) {
      hudCtx.strokeStyle = hudColor;
      hudCtx.beginPath();
      hudCtx.moveTo(-98, y);
      hudCtx.lineTo(-28, y);
      hudCtx.moveTo(28, y);
      hudCtx.lineTo(98, y);
      hudCtx.stroke();
    } else {
      hudCtx.strokeStyle = dimColor;
      if (deg < 0) hudCtx.setLineDash([5, 4]);
      hudCtx.beginPath();
      const tick = deg > 0 ? 6 : -6;
      hudCtx.moveTo(-58, y + tick);
      hudCtx.lineTo(-58, y);
      hudCtx.lineTo(-22, y);
      hudCtx.moveTo(22, y);
      hudCtx.lineTo(58, y);
      hudCtx.lineTo(58, y + tick);
      hudCtx.stroke();
      hudCtx.setLineDash([]);
      hudCtx.fillStyle = dimColor;
      hudCtx.textAlign = 'right';
      hudCtx.fillText(`${Math.abs(deg)}`, -64, y + 4);
    }
  }
  hudCtx.restore();

  // 3. Target Bogey Diamonds
  const visibleTargets = combat.getHudTargets(camera, aircraftRig.position);
  for (const t of visibleTargets) {
    const sx = (t.nx * 0.5 + 0.5) * w;
    const sy = (-t.ny * 0.5 + 0.5) * h;
    const boxColor = t.isLocked ? '#f43f5e' : t.isPrimary ? '#facc15' : 'rgba(52, 211, 153, 0.78)';

    hudCtx.save();
    hudCtx.strokeStyle = boxColor;
    hudCtx.fillStyle = boxColor;
    hudCtx.lineWidth = t.isPrimary ? 2.0 : 1.4;

    const sz = t.isPrimary ? 16 : 11;
    hudCtx.beginPath();
    hudCtx.moveTo(sx, sy - sz);
    hudCtx.lineTo(sx + sz, sy);
    hudCtx.lineTo(sx, sy + sz);
    hudCtx.lineTo(sx - sz, sy);
    hudCtx.closePath();
    hudCtx.stroke();

    if (t.isPrimary && t.lockProgress > 0.05) {
      const ringR = THREE.MathUtils.lerp(44, 20, t.lockProgress);
      hudCtx.beginPath();
      hudCtx.arc(sx, sy, ringR, 0, Math.PI * 2 * t.lockProgress);
      hudCtx.stroke();
    }

    hudCtx.font = '700 10px ui-monospace, SFMono-Regular, Consolas, monospace';
    hudCtx.textAlign = 'center';
    hudCtx.fillText(`${t.callsign} ${(t.dist / 1000).toFixed(1)}KM`, sx, sy - sz - 6);
    if (t.isLocked) {
      hudCtx.fillText('LOCKED [F] / GUN [J]', sx, sy + sz + 13);
    }
    hudCtx.restore();
  }

  // 4. ILS Crosshairs
  const ils = getActiveIlsTarget();
  if (ils && !flightState.onDeck) {
    const dx = ils.x - aircraftRig.position.x;
    const dz = Math.max(10, aircraftRig.position.z - ils.z);
    const idealY = ils.y + Math.tan(THREE.MathUtils.degToRad(ils.slopeDeg)) * dz;
    const dy = idealY - aircraftRig.position.y;

    const locOffset = THREE.MathUtils.clamp(dx * 1.4, -75, 75);
    const gsOffset = THREE.MathUtils.clamp(-dy * 2.2, -75, 75);

    hudCtx.save();
    hudCtx.strokeStyle = '#38bdf8';
    hudCtx.fillStyle = '#38bdf8';
    hudCtx.lineWidth = 2.0;

    hudCtx.beginPath();
    hudCtx.moveTo(cx + locOffset, cy - 68);
    hudCtx.lineTo(cx + locOffset, cy + 68);
    hudCtx.moveTo(cx - 68, cy + gsOffset);
    hudCtx.lineTo(cx + 68, cy + gsOffset);
    hudCtx.stroke();

    hudCtx.textAlign = 'center';
    hudCtx.font = '700 12px ui-monospace, SFMono-Regular, Consolas, monospace';
    const dmeKm = (Math.hypot(dx, dz) / 1000).toFixed(2);
    hudCtx.fillText(`ILS ${ils.name} // DME ${dmeKm} KM // GEAR ${flightState.gearDown ? 'DN' : 'UP!'}`, cx, cy + 162);
    hudCtx.restore();
  }

  // 5. Left Tape
  const knots = Math.round(flightState.speed * 3.65);
  const machStr = flightState.mach.toFixed(2);
  const leftX = Math.max(46, cx - 260);

  hudCtx.strokeStyle = dimColor;
  hudCtx.strokeRect(leftX - 66, cy - 18, 66, 34);
  hudCtx.beginPath();
  hudCtx.moveTo(leftX, cy - 95);
  hudCtx.lineTo(leftX, cy + 95);
  hudCtx.stroke();

  hudCtx.fillStyle = hudColor;
  hudCtx.textAlign = 'right';
  hudCtx.font = '700 16px ui-monospace, SFMono-Regular, Consolas, monospace';
  hudCtx.fillText(`${knots}`, leftX - 8, cy + 5);
  hudCtx.font = '600 11px ui-monospace, SFMono-Regular, Consolas, monospace';
  hudCtx.fillText('SPD KT', leftX - 6, cy - 26);
  hudCtx.fillText(`MACH ${machStr}`, leftX, cy + 116);
  hudCtx.fillText(`G ${flightState.gForce.toFixed(1)}`, leftX, cy + 134);
  hudCtx.fillText(flightState.boost ? 'MAX AB' : `THR ${Math.round(flightState.throttle * 100)}%`, leftX, cy + 152);
  hudCtx.fillText(`KILLS ${combat.getScore()}`, leftX, cy + 170);
  if (flightState.airbrake) {
    hudCtx.fillStyle = '#fb923c';
    hudCtx.fillText('SPD BRK', leftX, cy + 188);
    hudCtx.fillStyle = hudColor;
  } else if (activeAircraft.type === 'swing') {
    const sweepDeg = Math.round(22 + THREE.MathUtils.clamp((flightState.mach - 0.62) * 1.35, 0, 0.76) * 58);
    hudCtx.fillText(`SWEEP ${flightState.gearDown ? 22 : sweepDeg}°`, leftX, cy + 188);
  }

  // 6. Right Tape
  const altM = Math.max(0, Math.round(aircraftRig.position.y * 4.2));
  const rawGnd = getTerrainHeight(aircraftRig.position.x, aircraftRig.position.z);
  const groundM = Math.max(0, rawGnd);
  const aglM = Math.max(0, Math.round((aircraftRig.position.y - groundM) * 4.2));
  const vsi = Math.round(flightState.verticalSpeed * 4.2);
  const rightX = Math.min(w - 80, cx + 260);

  hudCtx.strokeStyle = dimColor;
  hudCtx.strokeRect(rightX, cy - 18, 72, 34);
  hudCtx.beginPath();
  hudCtx.moveTo(rightX, cy - 95);
  hudCtx.lineTo(rightX, cy + 95);
  hudCtx.stroke();

  hudCtx.fillStyle = hudColor;
  hudCtx.textAlign = 'left';
  hudCtx.font = '700 16px ui-monospace, SFMono-Regular, Consolas, monospace';
  hudCtx.fillText(`${altM}`, rightX + 8, cy + 5);
  hudCtx.font = '600 11px ui-monospace, SFMono-Regular, Consolas, monospace';
  hudCtx.fillText('ALT M', rightX + 6, cy - 26);
  hudCtx.fillText(`RAD ${aglM}M`, rightX, cy + 116);
  hudCtx.fillText(`VSI ${vsi >= 0 ? '+' : ''}${vsi}`, rightX, cy + 134);
  hudCtx.fillText(`GEAR ${flightState.gearDown ? 'DOWN' : 'UP'}`, rightX, cy + 152);
  if (rawGnd < -2 && aircraftRig.position.y < 32 && !flightState.onDeck) {
    hudCtx.fillStyle = '#38bdf8';
    hudCtx.fillText('SEA SKIM!', rightX, cy + 170);
    hudCtx.fillStyle = hudColor;
  } else {
    hudCtx.fillText(flightState.gunFiring ? 'GUN 20MM' : lockInfo.isLocked ? 'FOX-2 RDY' : 'SEEKING', rightX, cy + 170);
  }

  // 7. Top Heading Compass
  let headingDeg = (-THREE.MathUtils.radToDeg(flightState.yaw)) % 360;
  if (headingDeg < 0) headingDeg += 360;
  const topY = 114;

  hudCtx.strokeStyle = dimColor;
  hudCtx.beginPath();
  hudCtx.moveTo(cx - 135, topY);
  hudCtx.lineTo(cx + 135, topY);
  hudCtx.stroke();

  hudCtx.fillStyle = hudColor;
  hudCtx.beginPath();
  hudCtx.moveTo(cx, topY + 2);
  hudCtx.lineTo(cx - 5, topY + 10);
  hudCtx.lineTo(cx + 5, topY + 10);
  hudCtx.closePath();
  hudCtx.fill();

  hudCtx.textAlign = 'center';
  hudCtx.font = '700 13px ui-monospace, SFMono-Regular, Consolas, monospace';
  hudCtx.fillText(`HDG ${String(Math.round(headingDeg)).padStart(3, '0')}°`, cx, topY + 25);

  const cardinals = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
  hudCtx.font = '600 11px ui-monospace, SFMono-Regular, Consolas, monospace';
  const baseTen = Math.floor(headingDeg / 10) * 10;
  for (let d = baseTen - 40; d <= baseTen + 40; d += 10) {
    const diff = d - headingDeg;
    const x = cx + diff * 3.0;
    if (Math.abs(x - cx) > 128) continue;
    const norm = ((d % 360) + 360) % 360;
    hudCtx.beginPath();
    hudCtx.moveTo(x, topY);
    hudCtx.lineTo(x, topY - 6);
    hudCtx.stroke();
    const label = cardinals[norm] || String(norm / 10).padStart(2, '0');
    hudCtx.fillStyle = cardinals[norm] ? hudColor : dimColor;
    hudCtx.fillText(label, x, topY - 10);
  }

  // 8. RWR Flashing Missile Warning Alert + Tactical Banner
  if (rwr.inbound && Math.floor(time * 8) % 2 === 0) {
    hudCtx.fillStyle = '#f43f5e';
    hudCtx.font = '800 15px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
    hudCtx.fillText(
      `⚠️ RWR 告警：来袭导弹 ${(rwr.dist / 1000).toFixed(2)}KM! 立即按 [X] 热诱弹 或 [R] 横滚规避!`,
      cx,
      topY + 82
    );
  }

  const activeBanner = lockInfo.killBanner || (flightState.statusBannerTimer > 0 ? flightState.statusBanner : '');
  if (activeBanner) {
    hudCtx.fillStyle = '#fef08a';
    hudCtx.font = '700 14px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
    hudCtx.fillText(activeBanner, cx, topY + 54);
  }

  // 9. Bottom-Left 2D Doppler Tactical Radar Scope
  if (w > 640) {
    drawDopplerRadar(time, h);
  }

  hudCtx.restore();
}

// ============================================================================
// 7. Resize Handling & Main Simulation Loop
// ============================================================================
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.resolution.set(w, h);
  resizeHudCanvas();
});

function clearKeys() {
  keys.clear();
  flightState.boost=false;
  flightState.gunFiring=false;
  flightState.mouseX=flightState.mouseY=0;
}
studio=mountStudio({
  renderer,scene,pmrem:pmremGenerator,flight:flightState,rig:aircraftRig,world,controls:orbitControls,classic,
  api:{
    current:()=>activeAircraft, select:selectAircraft, setSky:setAtmosphere,cycleCamera,auto:setAutopilot,sync:syncUIButtons,
    clearKeys,soundOn:()=>audio.isEnabled(),toggleAudio,unlock:()=>audio.unlock(),
    color:()=>LIVERY_ORDER[liveryIndex]||'custom',cyclePaint:cycleLivery,
    custom(spec){
      if(!configurePaint(spec))return;
      liveryIndex=-1;currentLiveryName=applyFleetLivery(fleet,'custom');wingmen.setLivery('custom');
    },
    wing(){setCameraMode(flightState.cameraMode==='wing'?'chase':'wing')},
    paint(id){liveryIndex=Math.max(0,LIVERY_ORDER.indexOf(id));currentLiveryName=applyFleetLivery(fleet,id);wingmen.setLivery(id)},
    start(){restoreCruise();setCameraMode('chase');},
    quality(id){
      const ratio=Math.min(window.devicePixelRatio||1, id==='low'?1:id==='medium'?1.35:2,
        Math.max(.65,(id==='low'?1440:id==='medium'?2250:3200)/Math.max(innerWidth,innerHeight))) * (id==='low'?.82:1);
      renderer.setPixelRatio(ratio);composer.setPixelRatio(ratio);
      renderer.shadowMap.enabled=id!=='low';
    }
  }
});
let graphicsLost=false;
renderer.domElement.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  graphicsLost=true;
  clearKeys();
  studio.notice('图形连接中断，正在恢复…',30000);
});
renderer.domElement.addEventListener('webglcontextrestored',()=>{
  graphicsLost=false;
  studio.restore();
  lastTime=performance.now();
});
let lastTime = performance.now();
let elapsed=0;
let fpsFrames = 0;
let fpsAccum = 0;
const fpsBadge = document.getElementById('fps-readout');

function animate(now) {
  requestAnimationFrame(animate);

  if(graphicsLost || document.hidden)return;
  const rawDt = Math.max(0,(now - lastTime) * 0.001);
  lastTime = now;
  const dt = studio.paused ? 0:Math.min(rawDt, .05);
  if(studio.parked){studio.drawHangar();fpsAccum=fpsFrames=0;return}
  elapsed+=dt;

  fpsFrames++;
  fpsAccum += rawDt;
  if (fpsAccum >= 0.5 && fpsBadge) {
    fpsBadge.textContent = `${Math.round(fpsFrames / fpsAccum)} FPS`;
    fpsFrames = 0;
    fpsAccum = 0;
  }

  if(!studio.paused)updateFlightPhysics(dt);
  aircraftRig.visible=flightState.cameraMode!=='cockpit';
  aircraftRig.updateMatrixWorld();

  vaporCone.update(flightState.mach, elapsed);
  activeAircraft.update(dt, elapsed, flightState);
  wingmen.update(dt, elapsed, aircraftRig, flightState);
  world.update(dt, elapsed, activeAircraft, flightState);

  const allowEnemyFire = flightState.missionMode === 'cruise' && !flightState.onDeck;
  if(studio.legacy && !studio.paused)combat.update(
    dt,
    aircraftRig,
    flightState.speed,
    flightState.gunFiring,
    activeAircraft.gunMuzzle,
    flightState.barrelRollActive,
    allowEnemyFire
  );

  const lockState = combat.getLockState();
  if(!studio.paused)audio.update(dt, activeAircraft.type, {
    throttle: flightState.throttle,
    boost: flightState.boost,
    speed: flightState.speed,
    gForce: flightState.gForce,
    airbrake: flightState.airbrake,
    lockProgress: lockState.lockProgress,
    isLocked: lockState.isLocked
  });

  updateCamera(dt, elapsed);
  if(studio.legacy && aircraftRig.visible)drawTacticalHud(elapsed);
  else hudCtx.clearRect(0,0,innerWidth,innerHeight);
  if(studio.quality==='low')renderer.render(scene,camera);else composer.render();
  studio.flight(elapsed,dt);
}

requestAnimationFrame(animate);
