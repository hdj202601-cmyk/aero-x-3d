import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

/**
 * Fast deterministic 2D value/gradient hash & FBM noise for terrain sculpting
 */
function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3.0 - 2.0 * fx);
  const uz = fz * fz * (3.0 - 2.0 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x, z, octaves = 5) {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    value += amp * (noise2D(x * freq, z * freq) * 2.0 - 1.0);
    freq *= 2.04;
    amp *= 0.5;
  }
  return value;
}

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export const CARRIER_CONFIG = {
  x: -1080,
  z: 120,
  deckY: 20.0,
  length: 330,
  width: 78,
  touchdownZ: 195,
  arrestMinZ: 125,
  arrestMaxZ: 255,
  bowZ: -45,
  sternZ: 285
};

export const RUNWAY_CONFIG = {
  x: 0,
  z: 0,
  deckY: 14.15,
  length: 940,
  width: 46,
  touchdownZ: 340
};

export const BRIDGE_CONFIG = {
  x: -95,
  z: -640,
  deckY: 56.0,
  spanHalf: 110.0
};

/**
 * Deterministic archipelago + canyon + central island runway + carrier deep-water channel
 */
export function getTerrainHeight(x, z) {
  // Deep ocean shipping channel on the West side for CVN-88 Carrier Battle Group
  const carrierChannelMask = smoothstep(-720, -940, x);

  // Distance from world origin for island falloff into deep ocean
  const r = Math.hypot(x, z);
  const oceanFalloff = 1.0 - smoothstep(1650, 2650, r);
  if (oceanFalloff <= 0.001) return -28.0;

  // 1. Central Airbase Island plateau around (x: 0, z: 0), runway along Z [-480, 480]
  const runwayDistX = Math.abs(x) / 165.0;
  const runwayDistZ = Math.abs(z) / 560.0;
  const runwayBox = Math.max(runwayDistX, runwayDistZ);
  const runwayPlateauMask = 1.0 - smoothstep(0.68, 1.38, runwayBox);

  // 2. Twin Mountain Ridges flanking a dramatic canyon pass around x = +-620, z = -300..-1200
  const leftPeak = Math.exp(-((x + 620) ** 2) / 115000 - ((z + 680) ** 2) / 280000) * 395;
  const rightPeak = Math.exp(-((x - 720) ** 2) / 165000 - ((z + 540) ** 2) / 340000) * 430;
  const northArchPeak = Math.exp(-((x - 60) ** 2) / 220000 - ((z + 1380) ** 2) / 185000) * 320;
  const southAtoll = Math.exp(-((x + 420) ** 2) / 150000 - ((z - 980) ** 2) / 190000) * 195;

  // 3. Multi-octave rugged ridge detail
  const n1 = fbm(x * 0.0014, z * 0.0014, 5);
  const ridged = (1.0 - Math.abs(fbm(x * 0.0026 + 4.2, z * 0.0026 - 1.9, 4))) ** 2;

  let h = -22.0 + (leftPeak + rightPeak + northArchPeak + southAtoll);
  h += n1 * 95.0 + ridged * 85.0 * smoothstep(220, 750, Math.hypot(x, z + 550));

  // Ensure central island base rises above sea level smoothly
  const centralIslandBase = Math.exp(-(x * x) / 120000 - (z * z) / 480000) * 42.0;
  h = Math.max(h, -22.0 + centralIslandBase + n1 * 12.0);

  // Apply archipelago ocean edge falloff & open deep-sea carrier channel
  h = THREE.MathUtils.lerp(-28.0, h, oceanFalloff);
  h = THREE.MathUtils.lerp(h, -28.0, carrierChannelMask);

  // Flatten central airbase plateau at y = 14.0m
  h = THREE.MathUtils.lerp(h, 14.0, runwayPlateauMask);
  return h;
}

/**
 * Dynamic 3D Ribbon Trail for wingtip contrails & aerobatic smoke
 */
export class WingtipRibbon {
  constructor(scene, maxPoints = 110, baseWidth = 0.48) {
    this.maxPoints = maxPoints;
    this.baseWidth = baseWidth;
    this.points = [];
    this.normals = [];
    this.ages = [];

    const vertexCount = maxPoints * 2;
    this.positions = new Float32Array(vertexCount * 3);
    this.colors = new Float32Array(vertexCount * 3);
    const indices = [];
    for (let i = 0; i < maxPoints - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setIndex(indices);
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.NormalBlending
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this.color = new THREE.Color(0xf8fafc);
  }

  reset() {
    this.points.length = 0;
    this.normals.length = 0;
    this.ages.length = 0;
    this.geometry.setDrawRange(0, 0);
  }

  update(dt, emitPos, wingRightVec, active, intensity = 1.0, hexColor = 0xf8fafc) {
    this.color.setHex(hexColor);

    for (let i = 0; i < this.ages.length; i++) {
      this.ages[i] += dt;
      // Gentle upward/drift dispersion
      this.points[i].y += dt * 0.45;
    }

    while (this.ages.length > 0 && this.ages[0] > 2.4) {
      this.points.shift();
      this.normals.shift();
      this.ages.shift();
    }

    if (active && intensity > 0.05) {
      const last = this.points[this.points.length - 1];
      if (!last || last.distanceToSquared(emitPos) > 0.45) {
        this.points.push(emitPos.clone());
        this.normals.push(wingRightVec.clone().normalize());
        this.ages.push(0);
        if (this.points.length > this.maxPoints) {
          this.points.shift();
          this.normals.shift();
          this.ages.shift();
        }
      }
    }

    const count = this.points.length;
    if (count < 2) {
      this.geometry.setDrawRange(0, 0);
      return;
    }

    for (let i = 0; i < count; i++) {
      const p = this.points[i];
      const right = this.normals[i];
      const life = 1.0 - THREE.MathUtils.clamp(this.ages[i] / 2.4, 0, 1);
      const t = i / (count - 1);
      const halfW = this.baseWidth * (0.35 + (1.0 - t) * 1.65) * intensity;

      const vIdx = i * 6;
      this.positions[vIdx] = p.x - right.x * halfW;
      this.positions[vIdx + 1] = p.y - right.y * halfW;
      this.positions[vIdx + 2] = p.z - right.z * halfW;

      this.positions[vIdx + 3] = p.x + right.x * halfW;
      this.positions[vIdx + 4] = p.y + right.y * halfW;
      this.positions[vIdx + 5] = p.z + right.z * halfW;

      const fade = life * t * intensity;
      this.colors[vIdx] = this.color.r * fade;
      this.colors[vIdx + 1] = this.color.g * fade;
      this.colors[vIdx + 2] = this.color.b * fade;
      this.colors[vIdx + 3] = this.color.r * fade;
      this.colors[vIdx + 4] = this.color.g * fade;
      this.colors[vIdx + 5] = this.color.b * fade;
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.geometry.setDrawRange(0, (count - 1) * 6);
    this.material.opacity = THREE.MathUtils.clamp(0.58 * intensity, 0.08, 0.78);
  }
}

/**
 * Builds Runway Canvas Texture for realistic asphalt markings
 */
function createRunwayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d');

  // Dark weathered asphalt base
  ctx.fillStyle = '#1e2430';
  ctx.fillRect(0, 0, 512, 2048);

  // Subtle tire skid marks along touchdown zones
  ctx.fillStyle = 'rgba(10, 14, 22, 0.42)';
  ctx.fillRect(175, 180, 162, 340);
  ctx.fillRect(175, 1520, 162, 340);

  // Side white edge lines
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(24, 24, 10, 2000);
  ctx.fillRect(478, 24, 10, 2000);

  // Dashed centerline
  for (let y = 260; y < 1780; y += 84) {
    ctx.fillRect(250, y, 12, 46);
  }

  // Threshold "piano keys" at both ends
  for (let i = 0; i < 8; i++) {
    const x = i < 4 ? 58 + i * 38 : 292 + (i - 4) * 38;
    ctx.fillRect(x, 48, 22, 110);
    ctx.fillRect(x, 1890, 22, 110);
  }

  // Aiming point blocks
  ctx.fillRect(96, 310, 58, 130);
  ctx.fillRect(358, 310, 58, 130);
  ctx.fillRect(96, 1608, 58, 130);
  ctx.fillRect(358, 1608, 58, 130);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Procedural Carrier Flight Deck Texture (CVN-88 with angled landing strip, EMALS catapults & hull number)
 */
function createCarrierDeckTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d');

  // Non-skid naval flight deck charcoal
  ctx.fillStyle = '#1f2633';
  ctx.fillRect(0, 0, 512, 2048);

  // Subtle tire rubber touchdown zone
  ctx.fillStyle = 'rgba(9, 13, 22, 0.52)';
  ctx.fillRect(140, 1250, 210, 480);

  // Outer deck safety yellow edge stripes
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 22, 476, 2004);

  // Angled Landing Strip Lines (slight 7-deg cant visually represented within wide flight deck)
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(118, 2010);
  ctx.lineTo(74, 520);
  ctx.moveTo(356, 2010);
  ctx.lineTo(312, 520);
  ctx.stroke();

  // Centerline dashed white-yellow strip
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.setLineDash([48, 38]);
  ctx.beginPath();
  ctx.moveTo(237, 1990);
  ctx.lineTo(193, 540);
  ctx.stroke();
  ctx.setLineDash([]);

  // Twin Bow EMALS Catapult Tracks
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(185, 720);
  ctx.lineTo(185, 65);
  ctx.moveTo(315, 760);
  ctx.lineTo(315, 65);
  ctx.stroke();

  // Red/White Foul Line separating starboard island parking apron
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 8;
  ctx.setLineDash([28, 20]);
  ctx.beginPath();
  ctx.moveTo(378, 1850);
  ctx.lineTo(358, 620);
  ctx.stroke();
  ctx.setLineDash([]);

  // Bold "88" Hull Number on Bow
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 108px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('88', 252, 195);

  // Stern Threshold Warning Stripes
  ctx.fillStyle = '#facc15';
  for (let x = 122; x <= 346; x += 32) {
    ctx.fillRect(x, 1978, 18, 42);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createWakeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, 'rgba(226, 242, 254, 0.55)');
  g.addColorStop(0.35, 'rgba(186, 230, 253, 0.30)');
  g.addColorStop(0.75, 'rgba(125, 211, 252, 0.10)');
  g.addColorStop(1.0, 'rgba(125, 211, 252, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(36, 0, 184, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds 3D Nuclear Aircraft Carrier CVN-88 with Arresting Wires, Meatball OLS & Island Radar
 */
function buildAircraftCarrier(scene) {
  const carrier = new THREE.Group();
  carrier.position.set(CARRIER_CONFIG.x, 0, CARRIER_CONFIG.z);

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.38 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.7, metalness: 0.2 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.8 });

  // Lower Waterline Boot + Flared Armored Hull
  const boot = new THREE.Mesh(new THREE.BoxGeometry(42, 3.2, 304), bootMat);
  boot.position.set(0, 0.8, 0);
  carrier.add(boot);

  const mainHull = new THREE.Mesh(new THREE.BoxGeometry(46, 17.5, 308), hullMat);
  mainHull.position.set(0, 10.6, 0);
  mainHull.castShadow = true;
  mainHull.receiveShadow = true;
  carrier.add(mainHull);

  // Tapered Bow Prow
  const bowProw = new THREE.Mesh(
    new THREE.ConeGeometry(24, 38, 4).rotateX(-Math.PI * 0.5).rotateZ(Math.PI * 0.25),
    hullMat
  );
  bowProw.scale.set(1.0, 0.55, 1.0);
  bowProw.position.set(0, 11.5, -162);
  carrier.add(bowProw);

  // Under-deck Sponson Overhang Support
  const sponson = new THREE.Mesh(new THREE.BoxGeometry(74, 4.2, 292), hullMat);
  sponson.position.set(-2, 17.6, 4);
  sponson.castShadow = true;
  carrier.add(sponson);

  // Flight Deck Surface at y = 20.0m (spans local z = [-165, +165] -> world z = [-45, +285])
  const flightDeck = new THREE.Mesh(
    new THREE.PlaneGeometry(CARRIER_CONFIG.width, CARRIER_CONFIG.length).rotateX(-Math.PI * 0.5),
    new THREE.MeshStandardMaterial({
      map: createCarrierDeckTexture(),
      roughness: 0.76,
      metalness: 0.14
    })
  );
  flightDeck.position.set(0, CARRIER_CONFIG.deckY, 0);
  flightDeck.receiveShadow = true;
  carrier.add(flightDeck);

  // 4 Steel Arresting Cables across aft landing zone (world z = 175 .. 229 -> local z = 55 .. 109)
  for (let w = 0; w < 4; w++) {
    const lz = 56 + w * 18;
    const cable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 52, 8).rotateZ(Math.PI * 0.5),
      steelMat
    );
    cable.position.set(-4, CARRIER_CONFIG.deckY + 0.14, lz);
    carrier.add(cable);
  }

  // Fresnel Lens Optical Landing System ("Meatball") on Port Sponson
  const olsBox = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.8, 1.6), hullMat);
  olsBox.position.set(-36.5, CARRIER_CONFIG.deckY + 1.9, 62);
  carrier.add(olsBox);

  const meatball = new THREE.Mesh(
    new THREE.SphereGeometry(0.85, 12, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 3.5, 1.8) })
  );
  meatball.position.set(-36.5, CARRIER_CONFIG.deckY + 2.2, 62.9);
  carrier.add(meatball);

  // Starboard Superstructure Island + Bridge + Spinning Radar Mast
  const island = new THREE.Group();
  island.position.set(27.5, CARRIER_CONFIG.deckY, -22);

  const islandBase = new THREE.Mesh(new THREE.BoxGeometry(13, 18, 42), hullMat);
  islandBase.position.set(0, 9, 0);
  islandBase.castShadow = true;
  island.add(islandBase);

  const bridgeGlass = new THREE.Mesh(
    new THREE.BoxGeometry(13.6, 3.2, 18),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.2, 3.2) })
  );
  bridgeGlass.position.set(0, 14.5, -8);
  island.add(bridgeGlass);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.4, 16, 8), hullMat);
  mast.position.set(0, 25, 2);
  island.add(mast);

  const carrierRadar = new THREE.Mesh(new THREE.BoxGeometry(9.5, 2.1, 0.7), steelMat);
  carrierRadar.position.set(0, 33.5, 2);
  island.add(carrierRadar);
  carrier.add(island);

  // 2 Parked Deck Fighters on Starboard Apron
  const parkedMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.32 });
  for (let p = 0; p < 2; p++) {
    const jetSil = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(1.4, 12, 8).rotateX(-Math.PI * 0.5), parkedMat);
    body.scale.set(1.1, 0.55, 1);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.18, 4.2), parkedMat);
    wing.position.set(0, 0, 1.5);
    jetSil.add(body, wing);
    jetSil.position.set(26, CARRIER_CONFIG.deckY + 1.1, 34 + p * 22);
    jetSil.rotation.y = 0.42;
    carrier.add(jetSil);
  }

  // Carrier Deck Edge & Approach Lights (InstancedMesh)
  const deckLightGeo = new THREE.SphereGeometry(0.45, 8, 8);
  const deckLightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lightCount = 52;
  const deckLights = new THREE.InstancedMesh(deckLightGeo, deckLightMat, lightCount);
  const dObj = new THREE.Object3D();
  const dCol = new THREE.Color();
  let dl = 0;
  for (let i = 0; i < 22; i++) {
    const lz = -158 + (i / 21) * 316;
    for (const side of [-1, 1]) {
      dObj.position.set(side * 37.8, CARRIER_CONFIG.deckY + 0.45, lz);
      dObj.updateMatrix();
      deckLights.setMatrixAt(dl, dObj.matrix);
      dCol.setRGB(side < 0 ? 3.2 : 0.8, side < 0 ? 2.1 : 1.8, side < 0 ? 0.4 : 3.4);
      deckLights.setColorAt(dl++, dCol);
    }
  }
  // Stern drop-down lineup bar lights
  for (let i = 0; i < 8; i++) {
    dObj.position.set(-4, CARRIER_CONFIG.deckY - 1.2 - i * 1.6, 165.5);
    dObj.updateMatrix();
    deckLights.setMatrixAt(dl, dObj.matrix);
    dCol.setRGB(0.6, 3.2, 1.4);
    deckLights.setColorAt(dl++, dCol);
  }
  deckLights.instanceMatrix.needsUpdate = true;
  deckLights.instanceColor.needsUpdate = true;
  carrier.add(deckLights);

  // Stern Foaming Ocean Wake
  const wakeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(66, 340).rotateX(-Math.PI * 0.5),
    new THREE.MeshBasicMaterial({
      map: createWakeTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    })
  );
  wakeMesh.position.set(0, 0.35, 332);
  carrier.add(wakeMesh);

  scene.add(carrier);

  // Build 2 Stealth Guided-Missile Escort Destroyers (DDG-101 & DDG-102) flanking CVN-88!
  const escortOffsets = [
    { x: CARRIER_CONFIG.x + 175, z: CARRIER_CONFIG.z - 85 },
    { x: CARRIER_CONFIG.x - 165, z: CARRIER_CONFIG.z + 95 }
  ];
  for (const eo of escortOffsets) {
    const ddg = new THREE.Group();
    ddg.position.set(eo.x, 0, eo.z);

    const dHull = new THREE.Mesh(new THREE.BoxGeometry(19, 10, 168), hullMat);
    dHull.position.set(0, 5.2, 0);
    dHull.castShadow = true;

    const dBow = new THREE.Mesh(
      new THREE.ConeGeometry(10, 34, 4).rotateX(-Math.PI * 0.5).rotateZ(Math.PI * 0.25),
      hullMat
    );
    dBow.scale.set(1, 0.52, 1);
    dBow.position.set(0, 5.5, -96);

    const dSuper = new THREE.Mesh(new THREE.BoxGeometry(14, 12, 48), hullMat);
    dSuper.position.set(0, 14, -12);
    const dMast = new THREE.Mesh(new THREE.ConeGeometry(5.5, 14, 4).rotateY(Math.PI * 0.25), steelMat);
    dMast.position.set(0, 24, -16);

    const dGun = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 4.5), steelMat);
    dGun.position.set(0, 11.2, -58);

    const dWake = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 195).rotateX(-Math.PI * 0.5),
      new THREE.MeshBasicMaterial({ map: createWakeTexture(), transparent: true, opacity: 0.6, depthWrite: false })
    );
    dWake.position.set(0, 0.3, 178);

    ddg.add(dHull, dBow, dSuper, dMast, dGun, dWake);
    scene.add(ddg);
  }

  // Build Twin-Tower Suspension Sea Bridge across Canyon Lagoon Mouth!
  const bridge = new THREE.Group();
  bridge.position.set(BRIDGE_CONFIG.x, 0, BRIDGE_CONFIG.z);
  const bridgeConcrete = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.2 });
  const bridgeCableMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, metalness: 0.6 });
  const deckRoadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

  // Roadway span (340m total width along X, y = 56m)
  const bDeck = new THREE.Mesh(new THREE.BoxGeometry(340, 3.2, 18), deckRoadMat);
  bDeck.position.set(0, BRIDGE_CONFIG.deckY, 0);
  bDeck.castShadow = true;
  bridge.add(bDeck);

  // Twin H-Frame Bridge Towers at x = +-110m (clear 220m fly-under opening!)
  for (const tx of [-BRIDGE_CONFIG.spanHalf, BRIDGE_CONFIG.spanHalf]) {
    for (const tz of [-7.5, 7.5]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(5.2, 145, 5.2), bridgeConcrete);
      leg.position.set(tx, 58, tz);
      leg.castShadow = true;
      bridge.add(leg);
    }
    const crossBeamTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.5, 20), bridgeConcrete);
    crossBeamTop.position.set(tx, 122, 0);
    const crossBeamMid = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.0, 20), bridgeConcrete);
    crossBeamMid.position.set(tx, 88, 0);
    // Red aviation warning beacon atop each tower
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(1.4, 10, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(4.0, 0.4, 0.4) })
    );
    beacon.position.set(tx, 132, 0);
    bridge.add(crossBeamTop, crossBeamMid, beacon);

    // Diagonal cable-stayed fan struts
    for (const dir of [-1, 1]) {
      for (let c = 1; c <= 3; c++) {
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 78, 6), bridgeCableMat);
        cable.position.set(tx + dir * c * 16, 90, 0);
        cable.rotation.z = dir * (0.42 + c * 0.14);
        bridge.add(cable);
      }
    }
  }
  scene.add(bridge);

  return { carrier, carrierRadar };
}

/**
 * Builds the complete 3D Flight World: Sky, Stars, Ocean, Archipelago Terrain, Airbase, Clouds, Waypoints & Trails
 */
export function createFlightWorld(scene, callbacks = {}) {
  // 1. Physical Sky + Sun + Lighting
  const sky = new Sky();
  sky.scale.setScalar(24000);
  scene.add(sky);

  const sunDirection = new THREE.Vector3();
  const sunLight = new THREE.DirectionalLight(0xffd7a8, 3.2);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 50;
  sunLight.shadow.camera.far = 2600;
  const d = 140;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0004;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 1.15);
  scene.add(hemiLight);

  scene.fog = new THREE.FogExp2(0xfdba74, 0.00022);

  // 2. Night Starfield Dome
  const starCount = 2200;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const cTmp = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.92 + 0.04); // upper hemisphere
    const radius = 9500;
    starPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = radius * Math.cos(phi);
    starPos[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    cTmp.setHSL(0.55 + Math.random() * 0.14, 0.45, 0.72 + Math.random() * 0.28);
    starCol[i * 3] = cTmp.r;
    starCol[i * 3 + 1] = cTmp.g;
    starCol[i * 3 + 2] = cTmp.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starMat = new THREE.PointsMaterial({
    size: 16,
    vertexColors: true,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    fog: false
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // 3. Animated Specular Ocean Shader
  const oceanUniforms = {
    uTime: { value: 0 },
    uWaveAmp: { value: 1.0 },
    uSunDir: { value: new THREE.Vector3(0, 0.2, -1) },
    uSunColor: { value: new THREE.Color(0xffb469) },
    uDeepColor: { value: new THREE.Color(0x072642) },
    uShallowColor: { value: new THREE.Color(0x0e7490) },
    uSkyColor: { value: new THREE.Color(0xfd9853) },
    uFogColor: { value: new THREE.Color(0xfdba74) },
    uFogDensity: { value: 0.00022 }
  };

  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaveAmp;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        float w1 = sin(worldPos.x * 0.022 + uTime * 1.45) * cos(worldPos.z * 0.018 + uTime * 1.15);
        float w2 = sin((worldPos.x * 0.048 - worldPos.z * 0.036) + uTime * 2.1) * 0.5;
        float h = (w1 + w2) * 0.85 * uWaveAmp;
        worldPos.y += h;
        vWave = h;
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        // Multi-scale procedural water normal for crisp sun glints
        vec2 p = vWorldPos.xz;
        float nx = cos(p.x * 0.09 + uTime * 1.9) * 0.06
                 + cos(p.x * 0.23 - p.y * 0.17 + uTime * 2.8) * 0.045
                 + sin(p.x * 0.55 + p.y * 0.41 - uTime * 3.4) * 0.025;
        float nz = sin(p.y * 0.08 + uTime * 1.6) * 0.06
                 + sin(p.x * 0.19 + p.y * 0.27 - uTime * 2.5) * 0.045
                 + cos(p.y * 0.61 - p.x * 0.33 + uTime * 3.1) * 0.025;
        vec3 N = normalize(vec3(nx, 1.0, nz));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.2);

        // Coastal lagoon tint near islands
        float radial = length(vWorldPos.xz);
        float lagoon = 1.0 - smoothstep(320.0, 1850.0, radial);
        vec3 waterBase = mix(uDeepColor, uShallowColor, lagoon * 0.72 + clamp(vWave * 0.25, 0.0, 0.25));

        vec3 R = reflect(-V, N);
        vec3 col = mix(waterBase, uSkyColor, clamp(fresnel * 0.78, 0.0, 0.85));

        // Crisp sun glitter path (clamped to prevent HDR bloom washout)
        vec3 H = normalize(uSunDir + V);
        float specTight = pow(max(dot(N, H), 0.0), 260.0) * 1.35;
        float specBroad = pow(max(dot(N, H), 0.0), 36.0) * 0.16;
        col += uSunColor * (specTight + specBroad);

        // Exponential distance fog matching scene.fog
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const oceanGeo = new THREE.PlaneGeometry(18000, 18000, 150, 150);
  oceanGeo.rotateX(-Math.PI * 0.5);
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = 0;
  scene.add(ocean);

  // 4. Sculpted Archipelago + Mountain Canyon Terrain
  const terrainSize = 5400;
  const terrainSegs = 220;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI * 0.5);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const sandCol = new THREE.Color(0xe6ccb2);
  const grassCol = new THREE.Color(0x2d6a4f);
  const forestCol = new THREE.Color(0x1b4332);
  const rockCol = new THREE.Color(0x475569);
  const snowCol = new THREE.Color(0xf1f5f9);
  const vCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getTerrainHeight(x, z);
    posAttr.setY(i, y);

    if (y < 4.5) {
      vCol.copy(sandCol);
    } else if (y < 65) {
      vCol.copy(grassCol).lerp(forestCol, smoothstep(8, 65, y));
    } else if (y < 195) {
      vCol.copy(forestCol).lerp(rockCol, smoothstep(65, 165, y));
    } else if (y < 275) {
      vCol.copy(rockCol).lerp(snowCol, smoothstep(215, 275, y));
    } else {
      vCol.copy(snowCol);
    }

    colors[i * 3] = vCol.r;
    colors[i * 3 + 1] = vCol.g;
    colors[i * 3 + 2] = vCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: false
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 5. Island Airbase Runway, Control Tower, Radar & Approach Lights (at y = 14.2m)
  const airbaseGroup = new THREE.Group();
  airbaseGroup.position.set(0, 14.15, 0);

  const runwayMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 940).rotateX(-Math.PI * 0.5),
    new THREE.MeshStandardMaterial({
      map: createRunwayTexture(),
      roughness: 0.78,
      metalness: 0.1
    })
  );
  runwayMesh.receiveShadow = true;
  airbaseGroup.add(runwayMesh);

  // Taxiway Apron + 2 Hangars + Control Tower
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 220).rotateX(-Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x262f3d, roughness: 0.85 })
  );
  apron.position.set(52, -0.04, -40);
  airbaseGroup.add(apron);

  const bldgMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.3 });
  const hangarRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.5 });

  for (let hIdx = 0; hIdx < 2; hIdx++) {
    const hangar = new THREE.Mesh(
      new THREE.CylinderGeometry(14, 14, 34, 16, 1, false, 0, Math.PI).rotateZ(Math.PI * 0.5).rotateY(Math.PI * 0.5),
      hangarRoofMat
    );
    hangar.position.set(66, 0, -95 + hIdx * 54);
    hangar.castShadow = true;
    airbaseGroup.add(hangar);
  }

  // Control Tower + Spinning Radar
  const towerShaft = new THREE.Mesh(new THREE.BoxGeometry(9, 28, 9), bldgMat);
  towerShaft.position.set(68, 14, 38);
  towerShaft.castShadow = true;
  airbaseGroup.add(towerShaft);

  const towerCab = new THREE.Mesh(
    new THREE.CylinderGeometry(7.8, 6.2, 5.5, 8),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      metalness: 0.6,
      roughness: 0.15
    })
  );
  towerCab.position.set(68, 30.5, 38);
  airbaseGroup.add(towerCab);

  const radarPivot = new THREE.Group();
  radarPivot.position.set(68, 35.2, 38);
  const radarDish = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 1.3, 0.45),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5, roughness: 0.3 })
  );
  radarPivot.add(radarDish);
  airbaseGroup.add(radarPivot);

  // Runway Edge & Threshold Approach Lights (InstancedMesh for crisp night/sunset glow)
  const rwyLightGeo = new THREE.SphereGeometry(0.45, 8, 8);
  const rwyLightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const edgePairs = 26;
  const totalLights = edgePairs * 2 + 16;
  const rwyLights = new THREE.InstancedMesh(rwyLightGeo, rwyLightMat, totalLights);
  const dummy = new THREE.Object3D();
  const lColor = new THREE.Color();
  let lIdx = 0;

  for (let i = 0; i < edgePairs; i++) {
    const z = -460 + (i / (edgePairs - 1)) * 920;
    for (const side of [-1, 1]) {
      dummy.position.set(side * 24.5, 0.5, z);
      dummy.updateMatrix();
      rwyLights.setMatrixAt(lIdx, dummy.matrix);
      lColor.setHex(Math.abs(z) > 360 ? 0xfbbf24 : 0xfef3c7);
      rwyLights.setColorAt(lIdx, lColor);
      lIdx++;
    }
  }
  // Green/Red threshold bars
  for (let i = 0; i < 8; i++) {
    const x = -18 + (i / 7) * 36;
    dummy.position.set(x, 0.55, 468);
    dummy.updateMatrix();
    rwyLights.setMatrixAt(lIdx, dummy.matrix);
    lColor.setHex(0x22c55e);
    rwyLights.setColorAt(lIdx++, lColor);

    dummy.position.set(x, 0.55, -468);
    dummy.updateMatrix();
    rwyLights.setMatrixAt(lIdx, dummy.matrix);
    lColor.setHex(0xef4444);
    rwyLights.setColorAt(lIdx++, lColor);
  }
  rwyLights.instanceMatrix.needsUpdate = true;
  rwyLights.instanceColor.needsUpdate = true;
  airbaseGroup.add(rwyLights);
  scene.add(airbaseGroup);

  // 5B. Nuclear Aircraft Carrier CVN-88 in West Deep-Water Channel
  const { carrierRadar } = buildAircraftCarrier(scene);

  // 6. Volumetric-Style 3D Cumulus Cloud Layer (Single InstancedMesh = ~720 puffs at 60 FPS)
  const puffGeo = new THREE.IcosahedronGeometry(1, 2);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0.88
  });

  const clusterCount = 105;
  const puffsPerCluster = 7;
  const totalPuffs = clusterCount * puffsPerCluster;
  const cloudsInstanced = new THREE.InstancedMesh(puffGeo, cloudMat, totalPuffs);
  cloudsInstanced.frustumCulled = false;

  const cloudData = [];
  let puffIndex = 0;
  for (let c = 0; c < clusterCount; c++) {
    // Spread clouds high & around the horizon/peaks, keeping low canyon/runway sightlines crisp
    const angle = (c / clusterCount) * Math.PI * 2 + hash2(c, 3) * 0.5;
    const radius = 520 + hash2(c, 7) * 2250;
    const cx = Math.cos(angle) * radius;
    const cz = Math.sin(angle) * radius;
    const cy = 340 + hash2(c, 13) * 320;
    const clusterScale = 0.85 + hash2(c, 19) * 1.15;

    for (let p = 0; p < puffsPerCluster; p++) {
      const ox = (hash2(c * 11 + p, 1) - 0.5) * 95 * clusterScale;
      const oy = (hash2(c * 11 + p, 2) - 0.35) * 28 * clusterScale;
      const oz = (hash2(c * 11 + p, 3) - 0.5) * 78 * clusterScale;
      const sx = (26 + hash2(c * 11 + p, 4) * 34) * clusterScale;
      const sy = (15 + hash2(c * 11 + p, 5) * 18) * clusterScale;
      const sz = (24 + hash2(c * 11 + p, 6) * 32) * clusterScale;

      const shade = 0.72 + (oy > 0 ? 0.16 : -0.10);
      cloudData.push({ cx, cy, cz, ox, oy, oz, sx, sy, sz, shade });

      dummy.position.set(cx + ox, cy + oy, cz + oz);
      dummy.scale.set(sx, sy, sz);
      dummy.rotation.set(0, p * 0.8, 0);
      dummy.updateMatrix();
      cloudsInstanced.setMatrixAt(puffIndex, dummy.matrix);

      lColor.setRGB(shade, shade, shade);
      cloudsInstanced.setColorAt(puffIndex, lColor);
      puffIndex++;
    }
  }
  cloudsInstanced.instanceMatrix.needsUpdate = true;
  cloudsInstanced.instanceColor.needsUpdate = true;
  scene.add(cloudsInstanced);

  // 7. Aerial Speed Dust / Cloud Mist Motes around Aircraft (enhances 3D speed sensation)
  const moteCount = 360;
  const motePositions = new Float32Array(moteCount * 3);
  const moteBox = 220;
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * moteBox;
    motePositions[i * 3 + 1] = (Math.random() - 0.5) * moteBox;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * moteBox;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xe0f2fe,
    size: 0.65,
    transparent: true,
    opacity: 0.42,
    depthWrite: false
  });
  const speedMotes = new THREE.Points(moteGeo, moteMat);
  speedMotes.frustumCulled = false;
  scene.add(speedMotes);

  // 8. Scenic Holographic Flight Course Waypoint Gates (also guides Autopilot)
  const waypoints = [
    new THREE.Vector3(0, 62, -320),     // Low pass over Runway North
    new THREE.Vector3(-195, 118, -860), // Climb into Canyon Mouth between Twin Peaks
    new THREE.Vector3(30, 168, -1180),  // Bank past North Arch Peak
    new THREE.Vector3(360, 185, -720),  // East Valley Ridge Sweep
    new THREE.Vector3(430, 135, -80),   // Coastal Lagoon Descent
    new THREE.Vector3(195, 92, 460),    // South Atoll Turn
    new THREE.Vector3(-85, 72, 420),    // Runway Approach Alignment
    new THREE.Vector3(0, 56, 80)        // Over Central Airbase Tower
  ];

  const gateGroup = new THREE.Group();
  const gateRings = [];
  const gateRingGeo = new THREE.TorusGeometry(22, 0.55, 10, 42);
  const gateMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  for (let i = 0; i < waypoints.length; i++) {
    const curr = waypoints[i];
    const next = waypoints[(i + 1) % waypoints.length];
    const ring = new THREE.Mesh(gateRingGeo, gateMat);
    ring.position.copy(curr);
    ring.lookAt(next);
    gateGroup.add(ring);
    gateRings.push(ring);
  }
  scene.add(gateGroup);

  // 9. Wingtip Contrail / Aerobatic Smoke Ribbons
  const leftRibbon = new WingtipRibbon(scene, 115, 0.44);
  const rightRibbon = new WingtipRibbon(scene, 115, 0.44);
  const centerSmokeRibbon = new WingtipRibbon(scene, 115, 0.62);

  // 10. Atmospheric Time-of-Day Presets (calibrated for ACESFilmic + HDR Sky)
  const presets = {
    sunset: {
      elevation: 7.2,
      azimuth: 215,
      turbidity: 5.2,
      rayleigh: 2.35,
      mieCoefficient: 0.0038,
      mieDirectionalG: 0.74,
      sunColor: 0xff9e52,
      sunIntensity: 2.3,
      hemiSky: 0xfb923c,
      hemiGround: 0x1e293b,
      hemiIntensity: 0.68,
      fogColor: 0xc26d48,
      fogDensity: 0.00013,
      oceanDeep: 0x071d36,
      oceanShallow: 0x0c546e,
      oceanSky: 0xd97742,
      cloudTint: 0xffcfa8,
      starOpacity: 0.22
    },
    day: {
      elevation: 48.0,
      azimuth: 158,
      turbidity: 2.2,
      rayleigh: 1.25,
      mieCoefficient: 0.0024,
      mieDirectionalG: 0.72,
      sunColor: 0xfffbeb,
      sunIntensity: 2.45,
      hemiSky: 0x7dd3fc,
      hemiGround: 0x334155,
      hemiIntensity: 0.78,
      fogColor: 0x7cc4fa,
      fogDensity: 0.00010,
      oceanDeep: 0x062d56,
      oceanShallow: 0x0891b2,
      oceanSky: 0x60a5fa,
      cloudTint: 0xf8fafc,
      starOpacity: 0.0
    },
    night: {
      elevation: -5.0,
      azimuth: 205,
      turbidity: 2.8,
      rayleigh: 0.45,
      mieCoefficient: 0.0018,
      mieDirectionalG: 0.7,
      sunColor: 0x60a5fa,
      sunIntensity: 0.55,
      hemiSky: 0x1e3a8a,
      hemiGround: 0x020617,
      hemiIntensity: 0.48,
      fogColor: 0x060c1d,
      fogDensity: 0.00016,
      oceanDeep: 0x020817,
      oceanShallow: 0x082f49,
      oceanSky: 0x172554,
      cloudTint: 0x475569,
      starOpacity: 0.95,
      waveAmp: 1.0
    },
    storm: {
      elevation: 2.5,
      azimuth: 195,
      turbidity: 11.0,
      rayleigh: 0.85,
      mieCoefficient: 0.009,
      mieDirectionalG: 0.78,
      sunColor: 0x64748b,
      sunIntensity: 0.72,
      hemiSky: 0x334155,
      hemiGround: 0x090d16,
      hemiIntensity: 0.62,
      fogColor: 0x141e30,
      fogDensity: 0.00028,
      oceanDeep: 0x040d1a,
      oceanShallow: 0x0f2942,
      oceanSky: 0x1e293b,
      cloudTint: 0x334155,
      starOpacity: 0.0,
      waveAmp: 2.65
    }
  };

  // 10B. Thunderstorm 3D Rain Streaks & Forked Lightning Bolt + Sea-Skimming Spray
  const rainCount = 650;
  const rainBox = 180;
  const rainVerts = new Float32Array(rainCount * 6);
  const rainSeeds = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainSeeds[i * 3] = (Math.random() - 0.5) * rainBox;
    rainSeeds[i * 3 + 1] = (Math.random() - 0.5) * rainBox;
    rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * rainBox;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainVerts, 3));
  const rainLines = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.42, depthWrite: false })
  );
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  scene.add(rainLines);

  // Forked 3D Lightning Bolt
  const boltPts = new Float32Array(26 * 3);
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPts, 3));
  const boltMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(3.5, 4.0, 5.5),
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  });
  const lightningLine = new THREE.Line(boltGeo, boltMat);
  lightningLine.frustumCulled = false;
  scene.add(lightningLine);

  const lightningLight = new THREE.DirectionalLight(0xbae6fd, 0.0);
  lightningLight.position.set(120, 600, -300);
  scene.add(lightningLight);
  let nextLightningTimer = 2.0;
  let lightningFlashTimer = 0;

  // Low-Altitude Supersonic Sea-Skimming Rooster-Tail Spray + Shockwave Water Ring!
  const sprayRing = new THREE.Mesh(
    new THREE.RingGeometry(4.5, 11.5, 32).rotateX(-Math.PI * 0.5),
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  scene.add(sprayRing);

  const sprayCount = 140;
  const sprayPos = new Float32Array(sprayCount * 3);
  const sprayVel = [];
  const sprayAge = new Float32Array(sprayCount);
  for (let i = 0; i < sprayCount; i++) {
    sprayAge[i] = 99;
    sprayVel.push(new THREE.Vector3());
  }
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const sprayPoints = new THREE.Points(
    sprayGeo,
    new THREE.PointsMaterial({
      color: 0xf0f9ff,
      size: 3.4,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  sprayPoints.frustumCulled = false;
  scene.add(sprayPoints);
  let sprayCursor = 0;

  let currentPreset = 'sunset';

  function applyAtmosphere(presetName) {
    const p = presets[presetName] || presets.sunset;
    currentPreset = presetName;

    const phi = THREE.MathUtils.degToRad(90 - p.elevation);
    const theta = THREE.MathUtils.degToRad(p.azimuth);
    sunDirection.setFromSphericalCoords(1, phi, theta);

    const skyUniforms = sky.material.uniforms;
    if (skyUniforms.turbidity) skyUniforms.turbidity.value = p.turbidity;
    if (skyUniforms.rayleigh) skyUniforms.rayleigh.value = p.rayleigh;
    if (skyUniforms.mieCoefficient) skyUniforms.mieCoefficient.value = p.mieCoefficient;
    if (skyUniforms.mieDirectionalG) skyUniforms.mieDirectionalG.value = p.mieDirectionalG;
    if (skyUniforms.sunPosition) skyUniforms.sunPosition.value.copy(sunDirection);

    sunLight.color.setHex(p.sunColor);
    sunLight.intensity = p.sunIntensity;

    hemiLight.color.setHex(p.hemiSky);
    hemiLight.groundColor.setHex(p.hemiGround);
    hemiLight.intensity = p.hemiIntensity;

    scene.fog.color.setHex(p.fogColor);
    scene.fog.density = p.fogDensity;

    oceanUniforms.uWaveAmp.value = p.waveAmp || 1.0;
    oceanUniforms.uSunDir.value.copy(sunDirection).normalize();
    oceanUniforms.uSunColor.value.setHex(p.sunColor);
    oceanUniforms.uDeepColor.value.setHex(p.oceanDeep);
    oceanUniforms.uShallowColor.value.setHex(p.oceanShallow);
    oceanUniforms.uSkyColor.value.setHex(p.oceanSky);
    oceanUniforms.uFogColor.value.setHex(p.fogColor);
    oceanUniforms.uFogDensity.value = p.fogDensity;

    cloudMat.color.setHex(p.cloudTint);
    starMat.opacity = p.starOpacity;
    rainLines.visible = presetName === 'storm';
    if (presetName !== 'storm') {
      boltMat.opacity = 0;
      lightningLight.intensity = 0;
    }
  }

  applyAtmosphere('sunset');

  const leftWorld = new THREE.Vector3();
  const rightWorld = new THREE.Vector3();
  const tailWorld = new THREE.Vector3();
  const wingRight = new THREE.Vector3();
  const planePos = new THREE.Vector3();

  return {
    waypoints,
    gateGroup,
    applyAtmosphere,
    getPreset: () => currentPreset,
    resetTrails() {
      leftRibbon.reset();
      rightRibbon.reset();
      centerSmokeRibbon.reset();
    },
    update(dt, time, aircraftObj, flightState) {
      oceanUniforms.uTime.value = time;
      radarPivot.rotation.y = time * 1.4;
      carrierRadar.rotation.y = -time * 1.65;

      aircraftObj.mesh.updateMatrixWorld();
      aircraftObj.mesh.getWorldPosition(planePos);

      // Subtle cloud drift
      const driftZ = (time * 3.2) % 5200;
      for (let i = 0; i < cloudData.length; i++) {
        const cd = cloudData[i];
        let z = cd.cz + driftZ;
        if (z > 2600) z -= 5200;
        dummy.position.set(cd.cx + cd.ox, cd.cy + cd.oy, z + cd.oz);
        dummy.scale.set(cd.sx, cd.sy, cd.sz);
        dummy.rotation.set(0, (i % 7) * 0.8, 0);
        dummy.updateMatrix();
        cloudsInstanced.setMatrixAt(i, dummy.matrix);
      }
      cloudsInstanced.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < gateRings.length; i++) {
        const s = 1.0 + Math.sin(time * 2.8 + i * 0.9) * 0.04;
        gateRings[i].scale.setScalar(s);
      }

      // Shadow frustum tracks player everywhere
      sunLight.target.position.copy(planePos);
      sunLight.position.copy(planePos).addScaledVector(
        sunDirection.y > 0.02 ? sunDirection : new THREE.Vector3(0.2, 0.6, 0.3).normalize(),
        450
      );

      // Thunderstorm Rain Streaks & Forked Lightning Bolts!
      if (currentPreset === 'storm') {
        const rHalf = rainBox * 0.5;
        for (let i = 0; i < rainCount; i++) {
          const si = i * 3;
          rainSeeds[si + 1] -= 135 * dt;
          if (rainSeeds[si + 1] < -rHalf) rainSeeds[si + 1] += rainBox;

          const rx = planePos.x + rainSeeds[si];
          const ry = planePos.y + rainSeeds[si + 1];
          const rz = planePos.z + rainSeeds[si + 2];

          const vi = i * 6;
          rainVerts[vi] = rx;
          rainVerts[vi + 1] = ry;
          rainVerts[vi + 2] = rz;
          rainVerts[vi + 3] = rx + 0.6;
          rainVerts[vi + 4] = ry - 6.8;
          rainVerts[vi + 5] = rz + 2.5;
        }
        rainGeo.attributes.position.needsUpdate = true;

        nextLightningTimer -= dt;
        if (nextLightningTimer <= 0) {
          nextLightningTimer = 2.4 + Math.random() * 3.6;
          lightningFlashTimer = 0.28;
          const bx = planePos.x + (Math.random() - 0.5) * 1400;
          const bz = planePos.z - 320 - Math.random() * 900;
          let cx = bx;
          let cz = bz;
          for (let k = 0; k < 26; k++) {
            const frac = k / 25;
            boltPts[k * 3] = cx;
            boltPts[k * 3 + 1] = THREE.MathUtils.lerp(520, 0, frac);
            boltPts[k * 3 + 2] = cz;
            cx += (Math.random() - 0.5) * 28;
            cz += (Math.random() - 0.5) * 28;
          }
          boltGeo.attributes.position.needsUpdate = true;
          lightningLight.position.set(bx, 520, bz);
          if (callbacks.onThunder) callbacks.onThunder();
        }

        if (lightningFlashTimer > 0) {
          lightningFlashTimer -= dt;
          const f = Math.random() > 0.25 ? (lightningFlashTimer / 0.28) : 0.1;
          boltMat.opacity = f;
          lightningLight.intensity = f * 7.5;
        } else {
          boltMat.opacity = 0;
          lightningLight.intensity = 0;
        }
      }

      // Low-Altitude Supersonic Sea-Skimming Water Spray!
      const rawTerrain = getTerrainHeight(planePos.x, planePos.z);
      const isSeaSkimming = rawTerrain < -2.0 && planePos.y < 32.0 && flightState.speed > 45 && !flightState.onDeck;
      if (isSeaSkimming) {
        const skimFactor = THREE.MathUtils.clamp((32.0 - planePos.y) / 24.0, 0.05, 1.0);
        sprayRing.position.set(planePos.x, 0.55, planePos.z);
        const rScale = (0.7 + skimFactor * 1.1) * (0.92 + Math.sin(time * 45) * 0.08);
        sprayRing.scale.setScalar(rScale);
        sprayRing.material.opacity = skimFactor * 0.58;

        for (let n = 0; n < 4; n++) {
          const idx = sprayCursor % sprayCount;
          sprayCursor++;
          sprayAge[idx] = 0;
          sprayPos[idx * 3] = planePos.x + (Math.random() - 0.5) * 6;
          sprayPos[idx * 3 + 1] = 0.8;
          sprayPos[idx * 3 + 2] = planePos.z + (Math.random() - 0.5) * 6;
          sprayVel[idx].set(
            (Math.random() - 0.5) * 28,
            16 + skimFactor * 26 + Math.random() * 12,
            (Math.random() - 0.5) * 28
          );
        }
      } else {
        sprayRing.material.opacity = THREE.MathUtils.lerp(sprayRing.material.opacity, 0, dt * 8);
      }

      for (let i = 0; i < sprayCount; i++) {
        if (sprayAge[i] < 1.2) {
          sprayAge[i] += dt;
          sprayVel[i].y -= 28 * dt;
          sprayPos[i * 3] += sprayVel[i].x * dt;
          sprayPos[i * 3 + 1] = Math.max(-5, sprayPos[i * 3 + 1] + sprayVel[i].y * dt);
          sprayPos[i * 3 + 2] += sprayVel[i].z * dt;
        } else {
          sprayPos[i * 3 + 1] = -9999;
        }
      }
      sprayGeo.attributes.position.needsUpdate = true;

      // Wrap aerial speed motes seamlessly around aircraft world position
      const mArr = moteGeo.attributes.position.array;
      const halfBox = moteBox * 0.5;
      for (let i = 0; i < moteCount; i++) {
        const ix = i * 3;
        let dx = mArr[ix] - planePos.x;
        let dy = mArr[ix + 1] - planePos.y;
        let dz = mArr[ix + 2] - planePos.z;
        if (dx > halfBox) mArr[ix] -= moteBox;
        else if (dx < -halfBox) mArr[ix] += moteBox;
        if (dy > halfBox) mArr[ix + 1] -= moteBox;
        else if (dy < -halfBox) mArr[ix + 1] += moteBox;
        if (dz > halfBox) mArr[ix + 2] -= moteBox;
        else if (dz < -halfBox) mArr[ix + 2] += moteBox;
      }
      moteGeo.attributes.position.needsUpdate = true;

      // Update Wingtip Contrails / Tricolor Smoke
      leftWorld.copy(aircraftObj.wingtipLeft).applyMatrix4(aircraftObj.mesh.matrixWorld);
      rightWorld.copy(aircraftObj.wingtipRight).applyMatrix4(aircraftObj.mesh.matrixWorld);
      tailWorld.set(0, 0, 5.8).applyMatrix4(aircraftObj.mesh.matrixWorld);
      wingRight.set(1, 0, 0).applyQuaternion(aircraftObj.mesh.parent ? aircraftObj.mesh.parent.quaternion : aircraftObj.mesh.quaternion);

      const smokeMode = flightState.smokeMode;
      if (smokeMode === 'off') {
        leftRibbon.update(dt, leftWorld, wingRight, false, 0);
        rightRibbon.update(dt, rightWorld, wingRight, false, 0);
        centerSmokeRibbon.update(dt, tailWorld, wingRight, false, 0);
      } else if (smokeMode === 'tricolor') {
        leftRibbon.update(dt, leftWorld, wingRight, true, 1.15, 0xef4444);
        centerSmokeRibbon.update(dt, tailWorld, wingRight, true, 1.1, 0xf8fafc);
        rightRibbon.update(dt, rightWorld, wingRight, true, 1.15, 0x3b82f6);
      } else {
        const gFactor = THREE.MathUtils.clamp((flightState.gForce - 0.85) * 0.55 + (flightState.boost ? 0.5 : 0.22), 0.2, 1.1);
        leftRibbon.update(dt, leftWorld, wingRight, true, gFactor, 0xe2e8f0);
        rightRibbon.update(dt, rightWorld, wingRight, true, gFactor, 0xe2e8f0);
        centerSmokeRibbon.update(dt, tailWorld, wingRight, false, 0);
      }
    }
  };
}
