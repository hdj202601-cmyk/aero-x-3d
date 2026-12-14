import * as THREE from 'three';
import {
  createFighterJet,
  createSwingWingJet,
  createHypersonicJet,
  createWidebodyAirliner,
  createPropPlane,
  applyFleetLivery
} from './aircraft.js';
import {createRacer} from './racer.js';
import {enhanceMotion} from './flightMotion.js';
import { WingtipRibbon } from './world.js';

function buildFullFleet() {
  return {
    fighter: createFighterJet(),
    swing: createSwingWingJet(),
    hypersonic: createHypersonicJet(),
    airliner: createWidebodyAirliner(),
    prop: createPropPlane(),
    racer: createRacer()
  };
}

/**
 * AI Wingmen Formation & Airshow Bomb-Burst Controller
 * Supports Solo ('solo'), 3-Ship Vic ('vic3'), and 4-Ship Diamond ('diamond4')
 */
export function createWingmenSystem(scene) {
  const slots = [
    {
      id: 'WING-2',
      offset: new THREE.Vector3(-23, -1.4, 17),
      breakDir: new THREE.Vector3(-1.25, 0.35, -0.45),
      breakRoll: 1.35,
      smokeColor: 0xef4444 // Red port smoke
    },
    {
      id: 'WING-3',
      offset: new THREE.Vector3(23, -1.4, 17),
      breakDir: new THREE.Vector3(1.25, 0.35, -0.45),
      breakRoll: -1.35,
      smokeColor: 0x3b82f6 // Blue starboard smoke
    },
    {
      id: 'WING-4',
      offset: new THREE.Vector3(0, -3.2, 35),
      breakDir: new THREE.Vector3(0, 1.35, -0.55),
      breakRoll: Math.PI,
      smokeColor: 0xf8fafc // White slot smoke
    }
  ];

  let formationMode = 'vic3'; // 'solo' | 'vic3' | 'diamond4'
  let currentAircraftType = 'fighter';
  let breakTimer = 0;
  const breakDuration = 3.6;

  const wingmen = slots.map((slot) => {
    const rig = new THREE.Group();
    const fleet = buildFullFleet();
    for(const plane of Object.values(fleet))enhanceMotion(plane);
    for (const k of Object.keys(fleet)) {
      fleet[k].mesh.visible = k === 'fighter';
      rig.add(fleet[k].mesh);
    }
    scene.add(rig);

    const leftTrail = new WingtipRibbon(scene, 75, 0.38);
    const rightTrail = new WingtipRibbon(scene, 75, 0.38);

    return {
      ...slot,
      rig,
      fleet,
      activeModel: fleet.fighter,
      leftTrail,
      rightTrail,
      smoothPos: new THREE.Vector3(),
      smoothQuat: new THREE.Quaternion(),
      breakOffset: new THREE.Vector3(),
      initialized: false
    };
  });

  function isSlotActive(index) {
    if (formationMode === 'solo') return false;
    if (formationMode === 'vic3') return index < 2;
    return true; // diamond4
  }

  function syncVisibility() {
    wingmen.forEach((w, idx) => {
      const vis = isSlotActive(idx);
      w.rig.visible = vis;
      if (!vis) {
        w.leftTrail.reset();
        w.rightTrail.reset();
        w.initialized = false;
      }
    });
  }

  syncVisibility();

  const targetWorldPos = new THREE.Vector3();
  const targetQuat = new THREE.Quaternion();
  const extraQuat = new THREE.Quaternion();
  const extraEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const leftTip = new THREE.Vector3();
  const rightTip = new THREE.Vector3();
  const rightAxis = new THREE.Vector3();

  return {
    reset(){breakTimer=0;for(const w of wingmen){w.initialized=false;w.leftTrail.reset();w.rightTrail.reset();}},
    getMode: () => formationMode,

    cycleMode() {
      const order = ['vic3', 'diamond4', 'solo'];
      formationMode = order[(order.indexOf(formationMode) + 1) % order.length];
      syncVisibility();
      return formationMode;
    },

    setAircraftType(type) {
      currentAircraftType = type;
      for (const w of wingmen) {
        if (!w.fleet[type]) continue;
        w.activeModel.mesh.visible = false;
        w.activeModel = w.fleet[type];
        w.activeModel.mesh.visible = true;
        w.leftTrail.reset();
        w.rightTrail.reset();
      }
    },

    setLivery(liveryId) {
      for (const w of wingmen) {
        applyFleetLivery(w.fleet, liveryId);
      }
    },

    triggerBreak() {
      if (formationMode === 'solo') {
        formationMode = 'vic3';
        syncVisibility();
      }
      breakTimer = breakDuration;
      for (const w of wingmen) {
        w.breakOffset.set(0, 0, 0);
      }
    },

    getActivePositions() {
      const res = [];
      wingmen.forEach((w, idx) => {
        if (isSlotActive(idx)) {
          res.push(w.rig.position);
        }
      });
      return res;
    },

    update(dt, time, leaderRig, flightState) {
      const breaking = breakTimer > 0;
      if (breaking) {
        breakTimer = Math.max(0, breakTimer - dt);
      }

      const spanScale = currentAircraftType === 'airliner' ? 1.45 : 1.0;

      wingmen.forEach((w, idx) => {
        if (!isSlotActive(idx)) {
          w.leftTrail.update(dt, w.rig.position, rightAxis.set(1, 0, 0), false, 0);
          w.rightTrail.update(dt, w.rig.position, rightAxis.set(1, 0, 0), false, 0);
          return;
        }

        // Compute ideal slot position in leader's local coordinate frame
        targetWorldPos.copy(w.offset).multiplyScalar(spanScale);
        // Subtle organic atmospheric bobbing so wingmen feel alive & human-piloted!
        targetWorldPos.y += Math.sin(time * 2.1 + idx * 1.7) * 0.48;
        targetWorldPos.x += Math.cos(time * 1.6 + idx * 2.3) * 0.35;

        if (breaking) {
          const progress = 1.0 - breakTimer / breakDuration;
          // Outward bomb-burst arc for first 65%, then smooth rejoin!
          const burstEnvelope = Math.sin(progress * Math.PI);
          targetWorldPos.addScaledVector(w.breakDir, burstEnvelope * 95.0);
        }

        targetWorldPos.applyMatrix4(leaderRig.matrixWorld);

        targetQuat.copy(leaderRig.quaternion);
        if (breaking) {
          const progress = 1.0 - breakTimer / breakDuration;
          const burstEnvelope = Math.sin(progress * Math.PI);
          extraEuler.set(
            w.breakDir.y * 0.45 * burstEnvelope,
            -w.breakDir.x * 0.42 * burstEnvelope,
            w.breakRoll * burstEnvelope
          );
          extraQuat.setFromEuler(extraEuler);
          targetQuat.multiply(extraQuat);
        }

        if (!w.initialized || w.smoothPos.distanceTo(targetWorldPos) > 350) {
          w.smoothPos.copy(targetWorldPos);
          w.smoothQuat.copy(targetQuat);
          w.initialized = true;
          w.leftTrail.reset();
          w.rightTrail.reset();
        } else {
          // Spring-lagged follow (outer #4 has slightly longer lag for cascading formation rolls!)
          const posRate = idx === 2 ? 7.5 : 9.5;
          const rotRate = idx === 2 ? 6.8 : 8.5;
          w.smoothPos.lerp(targetWorldPos, 1.0 - Math.exp(-posRate * dt));
          w.smoothQuat.slerp(targetQuat, 1.0 - Math.exp(-rotRate * dt));
        }

        w.rig.position.copy(w.smoothPos);
        w.rig.quaternion.copy(w.smoothQuat);
        w.rig.updateMatrixWorld();

        w.activeModel.update(dt, time + idx * 0.3, flightState);

        leftTip.copy(w.activeModel.wingtipLeft).applyMatrix4(w.rig.matrixWorld);
        rightTip.copy(w.activeModel.wingtipRight).applyMatrix4(w.rig.matrixWorld);
        rightAxis.set(1, 0, 0).applyQuaternion(w.rig.quaternion);

        const smokeMode = breaking ? 'tricolor' : flightState.smokeMode;
        if (smokeMode === 'off') {
          w.leftTrail.update(dt, leftTip, rightAxis, false, 0);
          w.rightTrail.update(dt, rightTip, rightAxis, false, 0);
        } else if (smokeMode === 'tricolor') {
          w.leftTrail.update(dt, leftTip, rightAxis, true, 1.15, w.smokeColor);
          w.rightTrail.update(dt, rightTip, rightAxis, true, 1.15, w.smokeColor);
        } else {
          const gInt = THREE.MathUtils.clamp((flightState.gForce - 0.85) * 0.5 + (flightState.boost ? 0.45 : 0.2), 0.2, 1.0);
          w.leftTrail.update(dt, leftTip, rightAxis, true, gInt, 0xe2e8f0);
          w.rightTrail.update(dt, rightTip, rightAxis, true, gInt, 0xe2e8f0);
        }
      });
    }
  };
}
