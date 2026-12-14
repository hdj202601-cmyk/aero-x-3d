import * as THREE from 'three';

// ============================================================================
// 1. Procedural Textures: Glows, Plumes, Panel-Line Bump & Camouflage Liveries
// ============================================================================
function createRadialTexture(stops) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlumeTexture(isScramjet = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  if (isScramjet) {
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(0.2, 'rgba(56, 189, 248, 0.95)');
    grad.addColorStop(0.52, 'rgba(168, 85, 247, 0.72)');
    grad.addColorStop(0.82, 'rgba(99, 102, 241, 0.28)');
    grad.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
  } else {
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(0.18, 'rgba(56, 189, 248, 0.92)');
    grad.addColorStop(0.48, 'rgba(251, 146, 60, 0.68)');
    grad.addColorStop(0.8, 'rgba(99, 102, 241, 0.22)');
    grad.addColorStop(1.0, 'rgba(14, 165, 233, 0.0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPanelBumpTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle panel tonal variance
  const blocks = [
    [0, 0, 256, 128, '#878787'],
    [256, 128, 256, 128, '#7a7a7a'],
    [64, 256, 192, 192, '#858585'],
    [320, 320, 160, 160, '#787878']
  ];
  for (const [x, y, w, h, c] of blocks) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  }

  // Engraved aircraft skin panel seams
  ctx.strokeStyle = '#404040';
  ctx.lineWidth = 2;
  for (let i = 64; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Sawtooth stealth access hatches
  ctx.strokeStyle = '#323232';
  ctx.lineWidth = 2;
  for (let y = 96; y <= 416; y += 160) {
    ctx.beginPath();
    ctx.moveTo(96, y);
    for (let x = 96; x < 416; x += 16) {
      ctx.lineTo(x + 8, y + 8);
      ctx.lineTo(x + 16, y);
    }
    ctx.stroke();
  }

  // Rivet dots along seams
  ctx.fillStyle = '#525252';
  for (let i = 64; i < 512; i += 64) {
    for (let r = 8; r < 512; r += 16) {
      ctx.fillRect(i - 4, r, 2, 2);
      ctx.fillRect(i + 3, r, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

const LIVERY_PRESETS = {
  tactical: {
    name: '战术隐身灰',
    base: '#3b495e',
    secondary: '#2b3748',
    tertiary: '#4c5d75',
    accent: 0x0ea5e9,
    emissive: 0x0369a1,
    metalness: 0.68,
    roughness: 0.32
  },
  splinter: {
    name: '深海数码迷彩',
    base: '#1e3a5f',
    secondary: '#0f2342',
    tertiary: '#5b7c99',
    accent: 0x38bdf8,
    emissive: 0x0284c7,
    metalness: 0.56,
    roughness: 0.36
  },
  ace_gold: {
    name: '黑金王牌涂装',
    base: '#151922',
    secondary: '#0d1017',
    tertiary: '#262d3d',
    accent: 0xf59e0b,
    emissive: 0xb45309,
    metalness: 0.78,
    roughness: 0.24
  },
  arctic: {
    name: '极地雪鸮迷彩',
    base: '#e2e8f0',
    secondary: '#94a3b8',
    tertiary: '#475569',
    accent: 0x06b6d4,
    emissive: 0x0891b2,
    metalness: 0.44,
    roughness: 0.30
  }
};

const liveryTextureCache = new Map();

function getLiveryAlbedoTexture(liveryId) {
  if (liveryTextureCache.has(liveryId)) return liveryTextureCache.get(liveryId);
  const cfg = LIVERY_PRESETS[liveryId] || LIVERY_PRESETS.tactical;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = cfg.base;
  ctx.fillRect(0, 0, 512, 512);

  if (liveryId === 'splinter' || liveryId === 'arctic') {
    // Sharp angular splinter camouflage polygons
    const polys = [
      [[0, 40], [210, 0], [165, 190], [0, 150], cfg.secondary],
      [[220, 30], [512, 0], [512, 175], [290, 210], cfg.tertiary],
      [[80, 210], [340, 160], [280, 380], [30, 340], cfg.secondary],
      [[290, 280], [512, 240], [512, 470], [340, 512], cfg.tertiary],
      [[0, 370], [210, 390], [160, 512], [0, 512], cfg.tertiary]
    ];
    for (const [p0, p1, p2, p3, col] of polys) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.lineTo(p3[0], p3[1]);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Subtle stealth RAM edge tape & panel shading
    ctx.fillStyle = cfg.secondary;
    ctx.fillRect(0, 0, 512, 44);
    ctx.fillRect(0, 236, 512, 36);
    ctx.fillStyle = cfg.tertiary;
    ctx.fillRect(64, 96, 180, 96);
    ctx.fillRect(288, 312, 160, 128);
  }

  // Fine dark panel seam lines
  ctx.strokeStyle = 'rgba(10, 15, 28, 0.32)';
  ctx.lineWidth = 1.5;
  for (let i = 64; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  liveryTextureCache.set(liveryId, tex);
  return tex;
}

function createAirlinerWindowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Crisp pearl-white upper fuselage + royal blue belly cheatline
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 1024, 158);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 158, 1024, 16);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 174, 1024, 82);

  // Illuminated cabin windows along both sides
  for (let x = 90; x < 920; x += 18) {
    if (x === 342 || x === 630) continue; // emergency exit doors
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(x, 124, 8, 13);
  }
  // Passenger doors
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.strokeRect(338, 114, 14, 34);
  ctx.strokeRect(626, 114, 14, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const glowSpriteTex = createRadialTexture([
  [0.0, 'rgba(255,255,255,1)'],
  [0.25, 'rgba(255,255,255,0.85)'],
  [0.55, 'rgba(255,255,255,0.22)'],
  [1.0, 'rgba(255,255,255,0)']
]);

const vaporCloudTex = createRadialTexture([
  [0.0, 'rgba(248,250,252,0.72)'],
  [0.45, 'rgba(226,232,240,0.42)'],
  [0.78, 'rgba(203,213,225,0.12)'],
  [1.0, 'rgba(255,255,255,0)']
]);

const propDiscTex = createRadialTexture([
  [0.0, 'rgba(30,41,59,0.0)'],
  [0.18, 'rgba(148,163,184,0.28)'],
  [0.65, 'rgba(203,213,225,0.18)'],
  [0.91, 'rgba(250,204,21,0.34)'],
  [0.97, 'rgba(250,204,21,0.08)'],
  [1.0, 'rgba(0,0,0,0)']
]);

const plumeTex = createPlumeTexture(false);
const scramjetPlumeTex = createPlumeTexture(true);
const sharedBumpTex = createPanelBumpTexture();

// ============================================================================
// 2. Shared Aerospace Sub-Assembly Builders
// ============================================================================
function createPlanformMesh(points2D, thickness, material, bevel = 0.032) {
  const shape = new THREE.Shape();
  shape.moveTo(points2D[0][0], points2D[0][1]);
  for (let i = 1; i < points2D.length; i++) {
    shape.lineTo(points2D[i][0], points2D[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 1.35,
    bevelSegments: 2,
    curveSegments: 8
  });
  geo.translate(0, 0, -thickness * 0.5);

  // Normalize planar UVs so procedural camouflage & bump map tile cleanly on extruded wings!
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) * 0.14 + 0.5, pos.getY(i) * 0.14 + 0.5);
  }
  uv.needsUpdate = true;

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createNavLight(colorHex, size = 0.72) {
  const group = new THREE.Group();
  const hdrCol = new THREE.Color(colorHex).multiplyScalar(2.6);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 10, 10),
    new THREE.MeshBasicMaterial({ color: hdrCol })
  );
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowSpriteTex,
      color: hdrCol,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  sprite.scale.set(size, size, 1);
  group.add(bulb, sprite);
  return { group, sprite };
}

/**
 * 3D Articulated Thrust-Vectoring Exhaust Nozzle with 10 Titanium Petals + Shock Diamonds
 */
function createVectoringNozzle({ radius = 0.42, isScramjet = false, titaniumMat, darkMat }) {
  const gimbal = new THREE.Group(); // Tilts with pitch & yaw thrust vectoring!

  // Ring of 10 articulated turkey-feather nozzle petals
  const petals = [];
  const petalCount = 10;
  for (let i = 0; i < petalCount; i++) {
    const radialHolder = new THREE.Group();
    radialHolder.rotation.z = (i / petalCount) * Math.PI * 2;

    const petalHinge = new THREE.Group();
    petalHinge.position.set(0, radius * 1.08, 0);

    const petalMesh = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.62, 0.045, 0.92),
      i % 2 === 0 ? titaniumMat : darkMat
    );
    petalMesh.position.set(0, 0, 0.44);
    petalHinge.add(petalMesh);
    radialHolder.add(petalHinge);
    gimbal.add(radialHolder);
    petals.push(petalHinge);
  }

  // Glowing inner turbine flameholder disc
  const coreGlow = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.9, 18),
    new THREE.MeshBasicMaterial({
      color: isScramjet ? new THREE.Color(1.8, 2.2, 4.2) : new THREE.Color(1.4, 2.6, 3.6)
    })
  );
  coreGlow.position.set(0, 0, 0.08);
  gimbal.add(coreGlow);

  // Plasma Plume Assembly
  const plumeGroup = new THREE.Group();
  plumeGroup.position.set(0, 0, 0.78);

  const outerGeo = new THREE.CylinderGeometry(radius * 0.14, radius * 0.92, 5.0, 20, 1, true);
  outerGeo.translate(0, 2.5, 0);
  outerGeo.rotateX(Math.PI * 0.5);
  const outerCone = new THREE.Mesh(
    outerGeo,
    new THREE.MeshBasicMaterial({
      map: isScramjet ? scramjetPlumeTex : plumeTex,
      color: isScramjet ? new THREE.Color(2.4, 1.9, 3.8) : new THREE.Color(2.2, 2.5, 3.2),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  plumeGroup.add(outerCone);

  const innerGeo = new THREE.CylinderGeometry(0.02, radius * 0.56, 2.7, 16, 1, true);
  innerGeo.translate(0, 1.35, 0);
  innerGeo.rotateX(Math.PI * 0.5);
  const innerCone = new THREE.Mesh(
    innerGeo,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.9, 3.2, 4.0),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  plumeGroup.add(innerCone);

  for (let d = 0; d < 4; d++) {
    const hex = isScramjet
      ? (d % 2 === 0 ? 0xa855f7 : 0x38bdf8)
      : (d % 2 === 0 ? 0x7dd3fc : 0xfb923c);
    const diamond = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowSpriteTex,
        color: new THREE.Color(hex).multiplyScalar(2.6),
        transparent: true,
        opacity: 0.84 - d * 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    const s = radius * 1.65 * (1 - d * 0.16);
    diamond.scale.set(s, s, 1);
    diamond.position.set(0, 0, 0.55 + d * 0.88);
    plumeGroup.add(diamond);
  }

  gimbal.add(plumeGroup);

  return {
    group: gimbal,
    update(time, { pitchInput, yawInput, throttle, boost }) {
      // 3D Thrust-Vectoring Gimbal Deflection!
      gimbal.rotation.x = -pitchInput * 0.24;
      gimbal.rotation.y = yawInput * 0.22;

      // Nozzle Petal Dilation (constricts at cruise, opens wide on full afterburner!)
      const dilate = boost ? 0.04 : -0.18 + throttle * 0.12;
      for (const p of petals) {
        p.rotation.x = dilate;
      }

      const power = boost ? 1.72 : Math.max(0.2, throttle * 1.05);
      const flicker = 0.94 + Math.sin(time * 62) * 0.06 + Math.cos(time * 97) * 0.04;
      plumeGroup.scale.set(
        0.85 + Math.min(0.36, power * 0.2),
        0.85 + Math.min(0.36, power * 0.2),
        power * flicker
      );
    }
  };
}

/**
 * Hydraulic Dorsal Spine Airbrake (opens with B key / Speedbrake)
 */
function createDorsalAirbrake(width, length, airframeMat, actuatorMat) {
  const root = new THREE.Group();
  const doorPivot = new THREE.Group();

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.065, length),
    airframeMat
  );
  door.position.set(0, 0.03, length * 0.5);
  door.castShadow = true;

  // Inner crimson hydraulic warning bay face
  const innerWarn = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 0.86, length * 0.86).rotateX(Math.PI * 0.5),
    actuatorMat
  );
  innerWarn.position.set(0, -0.005, length * 0.5);
  doorPivot.add(door, innerWarn);

  // Hydraulic chrome strut piston
  const strut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.038, length * 0.68, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.12 })
  );
  strut.position.set(0, 0.28, length * 0.52);
  strut.rotation.x = -0.55;
  strut.visible = false;

  root.add(doorPivot, strut);

  let currentAngle = 0;
  return {
    group: root,
    update(dt, airbrakeActive) {
      const target = airbrakeActive ? 0.82 : 0.0; // ~47 deg open
      currentAngle = THREE.MathUtils.lerp(currentAngle, target, dt * 8.5);
      doorPivot.rotation.x = currentAngle;
      strut.visible = currentAngle > 0.08;
      strut.scale.y = Math.max(0.1, currentAngle / 0.82);
    }
  };
}

/**
 * Over-Wing High-G Aerodynamic Condensation Vapor Sheets (LEX Wing Vapor)
 */
function createWingVaporSheets(spanX = 3.2, posZ = 1.4, posY = 0.24) {
  const group = new THREE.Group();
  const mats = [];

  for (const side of [-1, 1]) {
    const mat = new THREE.MeshBasicMaterial({
      map: vaporCloudTex,
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const sheetGeo = new THREE.PlaneGeometry(3.4, 4.2).rotateX(-Math.PI * 0.5);
    const sheet = new THREE.Mesh(sheetGeo, mat);
    sheet.position.set(side * spanX, posY, posZ);
    sheet.rotation.y = -side * 0.35;
    sheet.rotation.z = -side * 0.08;
    group.add(sheet);
    mats.push(mat);
  }

  let smoothOpacity = 0;
  return {
    group,
    update(dt, time, gForce, rollInput) {
      const trigger = Math.max(0, (gForce - 1.65) * 0.28) + Math.abs(rollInput) * 0.14;
      const target = trigger > 0.08 ? THREE.MathUtils.clamp(trigger, 0, 0.58) : 0.0;
      smoothOpacity = THREE.MathUtils.lerp(smoothOpacity, target, dt * 6.0);
      const flutter = 0.9 + Math.sin(time * 38) * 0.1;
      for (const m of mats) {
        m.opacity = smoothOpacity * flutter;
      }
      group.visible = smoothOpacity > 0.015;
    }
  };
}

/**
 * Retractable Tricycle Landing Gear + Volumetric Landing Spotlight Beam + Arrestor Tailhook
 */
function createGearAndHook({ noseZ = -4.2, mainZ = 1.6, mainX = 1.5, hookZ = 4.9, hasHook = true, titaniumMat }) {
  const gearGroup = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });

  // Nose Strut + Twin Nose Tires + Volumetric Landing Light Cone
  const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 10), titaniumMat);
  noseStrut.position.set(0, -0.78, noseZ);
  const noseWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.22, 16).rotateZ(Math.PI * 0.5), tireMat);
  noseWheel.position.set(0, -1.35, noseZ);

  const lampBulb = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowSpriteTex,
      color: new THREE.Color(3.5, 3.4, 2.8),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  lampBulb.scale.set(1.3, 1.3, 1);
  lampBulb.position.set(0, -0.62, noseZ - 0.12);

  // Volumetric Taxi / Approach Light Beam Cone
  const beamGeo = new THREE.ConeGeometry(3.4, 24.0, 20, 1, true);
  beamGeo.translate(0, -12.0, 0);
  beamGeo.rotateX(Math.PI * 0.46); // Pointing forward (-Z) and slightly down
  const beamMesh = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  beamMesh.position.set(0, -0.62, noseZ - 0.15);

  gearGroup.add(noseStrut, noseWheel, lampBulb, beamMesh);

  // Main Gear Struts & Wheels + Bay Doors
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.22, 10), titaniumMat);
    strut.position.set(side * mainX, -0.76, mainZ);
    strut.rotation.z = side * 0.14;
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 18).rotateZ(Math.PI * 0.5), tireMat);
    wheel.position.set(side * (mainX + 0.13), -1.35, mainZ);

    const bayDoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.58, 1.35),
      titaniumMat
    );
    bayDoor.position.set(side * (mainX - 0.25), -0.52, mainZ);
    gearGroup.add(strut, wheel, bayDoor);
  }

  // Articulated Carrier Arrestor Tailhook
  if (hasHook) {
    const hookPivot = new THREE.Group();
    hookPivot.position.set(0, -0.25, hookZ - 1.1);
    hookPivot.rotation.x = -0.52; // Deployed down & aft

    const hookBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.045, 2.25, 8).rotateX(Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.5, roughness: 0.35 })
    );
    hookBar.position.set(0, 0, 1.12);
    const hookClaw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.22), titaniumMat);
    hookClaw.position.set(0, -0.08, 2.22);
    hookPivot.add(hookBar, hookClaw);
    gearGroup.add(hookPivot);
  }

  gearGroup.visible = false;
  return gearGroup;
}

function createSharedMaterials() {
  const airframeMat = new THREE.MeshStandardMaterial({
    map: getLiveryAlbedoTexture('tactical'),
    bumpMap: sharedBumpTex,
    bumpScale: 0.018,
    metalness: 0.68,
    roughness: 0.32
  });
  const darkCompositeMat = new THREE.MeshStandardMaterial({
    color: 0x18202c,
    bumpMap: sharedBumpTex,
    bumpScale: 0.01,
    metalness: 0.48,
    roughness: 0.42
  });
  const accentStripeMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0369a1,
    emissiveIntensity: 0.32,
    metalness: 0.55,
    roughness: 0.26
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.9,
    roughness: 0.22
  });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.22,
    metalness: 0.18,
    roughness: 0.05,
    transparent: true,
    opacity: 0.56,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04
  });
  const missileMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.38,
    roughness: 0.28
  });
  const warnRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.25,
    roughness: 0.4
  });

  return {
    airframeMat,
    darkCompositeMat,
    accentStripeMat,
    titaniumMat,
    canopyMat,
    missileMat,
    warnRedMat
  };
}

function buildCockpitAssembly(root, zCenter, yBase, mats) {
  const tub = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 2.85), mats.darkCompositeMat);
  tub.position.set(0, yBase, zCenter);
  root.add(tub);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.68, 0.16), mats.darkCompositeMat);
  seat.position.set(0, yBase + 0.3, zCenter + 0.55);
  seat.rotation.x = -0.22;
  root.add(seat);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.45, roughness: 0.18 })
  );
  helmet.position.set(0, yBase + 0.48, zCenter + 0.35);
  root.add(helmet);

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.195, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x020617, metalness: 0.92, roughness: 0.06 })
  );
  visor.rotation.x = -Math.PI * 0.45;
  visor.position.set(0, yBase + 0.49, zCenter + 0.3);
  root.add(visor);

  const hudGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.26),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    })
  );
  hudGlass.position.set(0, yBase + 0.44, zCenter - 0.58);
  hudGlass.rotation.x = 0.48;
  root.add(hudGlass);

  const canopyGeo = new THREE.SphereGeometry(0.68, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.55);
  canopyGeo.scale(0.84, 0.78, 2.75);
  const canopy = new THREE.Mesh(canopyGeo, mats.canopyMat);
  canopy.position.set(0, yBase + 0.08, zCenter + 0.18);
  root.add(canopy);

  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.028, 8, 24, Math.PI),
    mats.darkCompositeMat
  );
  arch.position.set(0, yBase + 0.08, zCenter - 0.32);
  root.add(arch);
}

// ============================================================================
// Aircraft 1: 5th-Gen Heavy Twin-Engine Stealth Fighter (J-X Stealth Overhaul)
// ============================================================================
export function createFighterJet() {
  const root = new THREE.Group();
  const mats = createSharedMaterials();
  const formationMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.4, 2.8) });

  // Sculpted Nose & Spine Fuselage
  const noseProfile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.18, 0.65),
    new THREE.Vector2(0.42, 1.65),
    new THREE.Vector2(0.68, 2.95),
    new THREE.Vector2(0.84, 4.4),
    new THREE.Vector2(0.92, 6.8),
    new THREE.Vector2(0.86, 10.2),
    new THREE.Vector2(0.64, 13.4),
    new THREE.Vector2(0.32, 14.3),
    new THREE.Vector2(0.001, 14.5)
  ];
  const fuselageGeo = new THREE.LatheGeometry(noseProfile, 28);
  fuselageGeo.rotateX(Math.PI * 0.5);
  fuselageGeo.scale(1.22, 0.76, 1.0);
  fuselageGeo.translate(0, 0.05, -8.6);
  const fuselage = new THREE.Mesh(fuselageGeo, mats.airframeMat);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  root.add(fuselage);

  // Sawtooth Dark Radome + Pitot + Under-nose Golden EOTS Prism Sensor!
  const radomeGeo = new THREE.LatheGeometry(noseProfile.slice(0, 4), 24);
  radomeGeo.rotateX(Math.PI * 0.5);
  radomeGeo.scale(1.23, 0.77, 1.0);
  radomeGeo.translate(0, 0.05, -8.62);
  root.add(new THREE.Mesh(radomeGeo, mats.darkCompositeMat));

  const pitot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.024, 0.78, 8).rotateX(Math.PI * 0.5),
    mats.titaniumMat
  );
  pitot.position.set(0, 0.05, -8.98);
  root.add(pitot);

  // Electro-Optical Targeting System (EOTS) crystal housing under chin
  const eots = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.06
    })
  );
  eots.scale.set(0.75, 0.55, 1.85);
  eots.position.set(0, -0.44, -5.35);
  root.add(eots);

  // Stealth Chine Blended Wing-Body Deck
  const chineDeck = createPlanformMesh(
    [
      [0, 5.95], [0.92, 4.95], [1.86, 2.25], [2.08, -3.6],
      [1.38, -5.35], [-1.38, -5.35], [-2.08, -3.6], [-1.86, 2.25], [-0.92, 4.95]
    ],
    0.26,
    mats.airframeMat,
    0.05
  );
  chineDeck.rotation.x = -Math.PI * 0.5;
  chineDeck.position.set(0, 0.04, 0);
  root.add(chineDeck);

  buildCockpitAssembly(root, -3.15, 0.38, mats);

  // Hydraulic Dorsal Airbrake behind Canopy
  const airbrake = createDorsalAirbrake(0.96, 1.72, mats.airframeMat, mats.warnRedMat);
  airbrake.group.position.set(0, 0.62, -0.55);
  root.add(airbrake.group);

  // Ventral Internal Weapons Bay Doors (animate briefly on missile launch!)
  const bayLeftPivot = new THREE.Group();
  const bayRightPivot = new THREE.Group();
  bayLeftPivot.position.set(-0.75, -0.46, 0.8);
  bayRightPivot.position.set(0.75, -0.46, 0.8);
  const bayDoorGeo = new THREE.BoxGeometry(0.72, 0.04, 3.2);
  const bL = new THREE.Mesh(bayDoorGeo, mats.darkCompositeMat);
  bL.position.set(0.36, 0, 0);
  const bR = new THREE.Mesh(bayDoorGeo, mats.darkCompositeMat);
  bR.position.set(-0.36, 0, 0);
  bayLeftPivot.add(bL);
  bayRightPivot.add(bR);
  root.add(bayLeftPivot, bayRightPivot);

  // Twin Nacelles & 3D Thrust-Vectoring Nozzles
  const nozzles = [];
  for (const side of [-1, 1]) {
    const nacelle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 6.8), mats.airframeMat);
    nacelle.position.set(side * 0.86, -0.1, 1.65);
    nacelle.castShadow = true;
    root.add(nacelle);

    // DSI Bump Intake
    const dsiBump = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 14, 12),
      mats.darkCompositeMat
    );
    dsiBump.scale.set(0.7, 0.65, 1.8);
    dsiBump.position.set(side * 0.86, -0.08, -1.85);
    root.add(dsiBump);

    const intakeMouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.54, 0.45),
      new THREE.MeshBasicMaterial({ color: 0x050811 })
    );
    intakeMouth.position.set(side * 1.04, -0.12, -1.78);
    intakeMouth.rotation.y = side * 0.18;
    root.add(intakeMouth);

    const hump = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.52, 5.8, 18).rotateX(Math.PI * 0.5),
      mats.airframeMat
    );
    hump.scale.set(1.05, 0.78, 1);
    hump.position.set(side * 0.68, 0.18, 2.45);
    root.add(hump);

    const vNozzle = createVectoringNozzle({
      radius: 0.43,
      isScramjet: false,
      titaniumMat: mats.titaniumMat,
      darkMat: mats.darkCompositeMat
    });
    vNozzle.group.position.set(side * 0.68, 0.08, 5.42);
    root.add(vNozzle.group);
    nozzles.push(vNozzle);
  }

  const burnerLight = new THREE.PointLight(0x38bdf8, 3.8, 24);
  burnerLight.position.set(0, 0.1, 7.2);
  root.add(burnerLight);

  // Swept Main Delta Wings + Livery Stripes + Wingtip Missiles + Ailerons
  const aileronLeftPivot = new THREE.Group();
  const aileronRightPivot = new THREE.Group();

  for (const side of [-1, 1]) {
    const wing = createPlanformMesh(
      [
        [side * 1.55, 1.65], [side * 6.55, -2.35], [side * 6.55, -3.65],
        [side * 4.55, -3.45], [side * 2.25, -2.85], [side * 1.55, -3.45]
      ],
      0.11,
      mats.airframeMat,
      0.028
    );
    wing.rotation.x = -Math.PI * 0.5;
    wing.position.set(0, 0.04, 0);
    root.add(wing);

    const stripe = createPlanformMesh(
      [
        [side * 2.35, 0.5], [side * 5.85, -2.2],
        [side * 5.85, -2.58], [side * 2.35, -0.1]
      ],
      0.022,
      mats.accentStripeMat,
      0.005
    );
    stripe.rotation.x = -Math.PI * 0.5;
    stripe.position.set(0, 0.118, 0);
    root.add(stripe);

    const pivot = side < 0 ? aileronLeftPivot : aileronRightPivot;
    pivot.position.set(side * 3.4, 0.04, 3.15);
    const aileron = createPlanformMesh(
      [[side * -1.1, 0.0], [side * 1.15, -0.32], [side * 1.15, -0.78], [side * -1.1, -0.52]],
      0.075,
      mats.darkCompositeMat,
      0.015
    );
    aileron.rotation.x = -Math.PI * 0.5;
    pivot.add(aileron);
    root.add(pivot);

    // Wingtip Missile Rail + AIM-X Missile + Slime Strip
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 2.35), mats.darkCompositeMat);
    rail.position.set(side * 6.62, 0.04, 2.85);
    const mBody = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 2.48, 12).rotateX(Math.PI * 0.5), mats.missileMat);
    mBody.position.set(side * 6.72, 0.04, 2.65);
    const mNose = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.3, 12).rotateX(-Math.PI * 0.5), mats.darkCompositeMat);
    mNose.position.set(side * 6.72, 0.04, 1.26);
    const slime = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.045, 0.92), formationMat);
    slime.position.set(side * 6.68, 0.08, 2.95);
    root.add(rail, mBody, mNose, slime);
  }

  // Canards, Stabilators & Twin Canted V-Tails
  const canardPivot = new THREE.Group();
  canardPivot.position.set(0, 0.16, -2.35);
  for (const side of [-1, 1]) {
    const canard = createPlanformMesh(
      [[side * 1.12, 0.55], [side * 2.62, -0.42], [side * 2.62, -0.92], [side * 1.12, -0.58]],
      0.065,
      mats.airframeMat,
      0.018
    );
    canard.rotation.x = -Math.PI * 0.5;
    canardPivot.add(canard);
  }
  root.add(canardPivot);

  const elevatorPivot = new THREE.Group();
  elevatorPivot.position.set(0, 0.02, 4.95);
  for (const side of [-1, 1]) {
    const stab = createPlanformMesh(
      [[side * 1.25, 0.55], [side * 3.68, -0.65], [side * 3.68, -1.28], [side * 1.25, -0.92]],
      0.075,
      mats.darkCompositeMat,
      0.018
    );
    stab.rotation.x = -Math.PI * 0.5;
    elevatorPivot.add(stab);
  }
  root.add(elevatorPivot);

  const rudderPivots = [];
  for (const side of [-1, 1]) {
    const finGroup = new THREE.Group();
    finGroup.position.set(side * 1.22, 0.34, 4.35);
    finGroup.rotation.z = -side * 0.38;

    const fin = createPlanformMesh([[-1.15, 0], [0.45, 2.2], [1.38, 2.2], [1.55, 0]], 0.085, mats.airframeMat, 0.02);
    fin.rotation.y = -Math.PI * 0.5;
    const finTip = createPlanformMesh([[0.42, 1.96], [0.48, 2.21], [1.39, 2.21], [1.41, 1.96]], 0.095, mats.accentStripeMat, 0.01);
    finTip.rotation.y = -Math.PI * 0.5;

    const rPivot = new THREE.Group();
    rPivot.position.set(0, 0.95, 1.18);
    const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.55, 0.36), mats.darkCompositeMat);
    rudder.position.set(0, 0, 0.18);
    rPivot.add(rudder);
    finGroup.add(fin, finTip, rPivot);
    rudderPivots.push(rPivot);
    root.add(finGroup);
  }

  // Over-Wing High-G Vapor + Nav Lights + Gear/Hook
  const wingVapor = createWingVaporSheets(3.2, 1.5, 0.24);
  root.add(wingVapor.group);

  const portLight = createNavLight(0xef4444, 0.85);
  portLight.group.position.set(-6.75, 0.06, 2.2);
  const starboardLight = createNavLight(0x22c55e, 0.85);
  starboardLight.group.position.set(6.75, 0.06, 2.2);
  const strobeLight = createNavLight(0xffffff, 1.25);
  strobeLight.group.position.set(0, 1.62, 5.45);
  root.add(portLight.group, starboardLight.group, strobeLight.group);

  const gearGroup = createGearAndHook({
    noseZ: -4.15,
    mainZ: 1.65,
    mainX: 1.45,
    hookZ: 5.1,
    hasHook: true,
    titaniumMat: mats.titaniumMat
  });
  root.add(gearGroup);

  return {
    mesh: root,
    type: 'fighter',
    mats,
    maxBaseSpeed: 175,
    maxBoostSpeed: 265,
    agility: 1.22,
    wingtipLeft: new THREE.Vector3(-6.72, 0.04, 3.85),
    wingtipRight: new THREE.Vector3(6.72, 0.04, 3.85),
    gunMuzzle: new THREE.Vector3(0.55, -0.08, -4.8),
    cockpitCamPos: new THREE.Vector3(0, 0.94, -3.15),
    cockpitLookOffset: new THREE.Vector3(0, 0.72, -18.0),
    gearGroup,
    update(dt, time, state) {
      const { pitchInput, rollInput, yawInput, throttle, boost, gearDown, airbrake: ab, gForce, bayOpenTimer } = state;

      aileronLeftPivot.rotation.x = rollInput * 0.44;
      aileronRightPivot.rotation.x = -rollInput * 0.44;
      canardPivot.rotation.x = pitchInput * 0.34;
      elevatorPivot.rotation.x = -pitchInput * 0.38;
      for (const r of rudderPivots) r.rotation.y = yawInput * 0.38;

      airbrake.update(dt, ab);
      wingVapor.update(dt, time, gForce, rollInput);

      // Internal Weapons Bay Door snap animation
      const bayAngle = bayOpenTimer > 0 ? 1.15 : 0.0;
      bayLeftPivot.rotation.z = THREE.MathUtils.lerp(bayLeftPivot.rotation.z, -bayAngle, dt * 14);
      bayRightPivot.rotation.z = THREE.MathUtils.lerp(bayRightPivot.rotation.z, bayAngle, dt * 14);

      for (const n of nozzles) n.update(time, state);
      burnerLight.intensity = boost ? 8.0 : throttle * 3.2;
      burnerLight.color.setHex(boost ? 0xf97316 : 0x38bdf8);

      const phase = time % 1.2;
      strobeLight.sprite.material.opacity = (phase < 0.07 || (phase > 0.15 && phase < 0.22)) ? 1.0 : 0.05;
      gearGroup.visible = gearDown;
    }
  };
}

// ============================================================================
// Aircraft 2: Variable-Sweep Wing Naval Interceptor (VF-88 Swing-Wing Tomcat Style)
// ============================================================================
export function createSwingWingJet() {
  const root = new THREE.Group();
  const mats = createSharedMaterials();

  // Sculpted Nose + Wide Naval "Pancake" Lifting Tunnel Fuselage
  const noseProfile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.22, 0.8),
    new THREE.Vector2(0.52, 2.2),
    new THREE.Vector2(0.76, 4.5),
    new THREE.Vector2(0.78, 9.5),
    new THREE.Vector2(0.45, 13.8),
    new THREE.Vector2(0.001, 14.3)
  ];
  const noseGeo = new THREE.LatheGeometry(noseProfile, 26);
  noseGeo.rotateX(Math.PI * 0.5);
  noseGeo.scale(1.05, 0.88, 1.0);
  noseGeo.translate(0, 0.12, -8.8);
  const noseMesh = new THREE.Mesh(noseGeo, mats.airframeMat);
  noseMesh.castShadow = true;
  root.add(noseMesh);

  // Fixed Wing-Glove Shoulders & Wide Pancake Deck
  const gloveDeck = createPlanformMesh(
    [
      [0, 4.6], [1.15, 3.2], [2.85, 1.35], [2.85, -0.65],
      [1.95, -4.8], [-1.95, -4.8], [-2.85, -0.65], [-2.85, 1.35], [-1.15, 3.2]
    ],
    0.32,
    mats.airframeMat,
    0.05
  );
  gloveDeck.rotation.x = -Math.PI * 0.5;
  gloveDeck.position.set(0, 0.12, 0);
  root.add(gloveDeck);

  buildCockpitAssembly(root, -3.55, 0.45, mats);

  // Twin Wide-Spaced Underslung Variable-Ramp Intakes + Engine Nacelles + 3D Nozzles
  const nozzles = [];
  for (const side of [-1, 1]) {
    const nacelle = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.84, 7.4), mats.airframeMat);
    nacelle.position.set(side * 1.28, -0.16, 1.55);
    nacelle.castShadow = true;
    root.add(nacelle);

    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.68, 0.55), new THREE.MeshBasicMaterial({ color: 0x030712 }));
    intake.position.set(side * 1.28, -0.16, -2.18);
    intake.rotation.x = 0.18;
    root.add(intake);

    const vNozzle = createVectoringNozzle({
      radius: 0.45,
      isScramjet: false,
      titaniumMat: mats.titaniumMat,
      darkMat: mats.darkCompositeMat
    });
    vNozzle.group.position.set(side * 1.25, -0.05, 5.28);
    root.add(vNozzle.group);
    nozzles.push(vNozzle);
  }

  // 4 Heavy Long-Range Phoenix Missiles on Belly Pallets!
  for (const bx of [-0.45, 0.45]) {
    for (const bz of [-0.6, 2.3]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.55, 12).rotateX(Math.PI * 0.5), mats.missileMat);
      m.position.set(bx, -0.48, bz);
      const mn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 12).rotateX(-Math.PI * 0.5), mats.darkCompositeMat);
      mn.position.set(bx, -0.48, bz - 1.44);
      root.add(m, mn);
    }
  }

  // VARIABLE-SWEEP SWING WINGS! (Pivoted at x = +-2.45, z = -0.35)
  const leftWingHinge = new THREE.Group();
  const rightWingHinge = new THREE.Group();
  leftWingHinge.position.set(-2.45, 0.14, -0.35);
  rightWingHinge.position.set(2.45, 0.14, -0.35);

  const localTipLeft = new THREE.Vector3(-5.65, 0, 1.35);
  const localTipRight = new THREE.Vector3(5.65, 0, 1.35);

  const portLight = createNavLight(0xef4444, 0.85);
  const starboardLight = createNavLight(0x22c55e, 0.85);

  for (const side of [-1, 1]) {
    const hinge = side < 0 ? leftWingHinge : rightWingHinge;
    // Unswept reference geometry extending outward along +-X
    const swingWing = createPlanformMesh(
      [
        [0, 0.72],
        [side * 5.65, -0.75],
        [side * 5.65, -1.62],
        [0, -0.95]
      ],
      0.12,
      mats.airframeMat,
      0.03
    );
    swingWing.rotation.x = -Math.PI * 0.5;
    hinge.add(swingWing);

    const wingStripe = createPlanformMesh(
      [
        [side * 0.8, 0.42],
        [side * 5.3, -0.78],
        [side * 5.3, -1.08],
        [side * 0.8, 0.08]
      ],
      0.022,
      mats.accentStripeMat,
      0.005
    );
    wingStripe.rotation.x = -Math.PI * 0.5;
    wingStripe.position.y = 0.075;
    hinge.add(wingStripe);

    const nav = side < 0 ? portLight : starboardLight;
    nav.group.position.set(side * 5.7, 0.02, 1.15);
    hinge.add(nav.group);

    root.add(hinge);
  }

  // All-moving Swept Tailplanes + Twin Tall Naval Tailfins
  const elevatorPivot = new THREE.Group();
  elevatorPivot.position.set(0, -0.05, 4.85);
  for (const side of [-1, 1]) {
    const stab = createPlanformMesh(
      [[side * 1.65, 0.65], [side * 4.25, -0.95], [side * 4.25, -1.65], [side * 1.65, -1.1]],
      0.08,
      mats.darkCompositeMat,
      0.02
    );
    stab.rotation.x = -Math.PI * 0.5;
    elevatorPivot.add(stab);
  }
  root.add(elevatorPivot);

  const rudderPivots = [];
  for (const side of [-1, 1]) {
    const finGroup = new THREE.Group();
    finGroup.position.set(side * 1.52, 0.28, 4.15);
    finGroup.rotation.z = -side * 0.12; // nearly vertical Tomcat twin tails

    const fin = createPlanformMesh([[-1.2, 0], [0.35, 2.45], [1.28, 2.45], [1.55, 0]], 0.09, mats.airframeMat, 0.02);
    fin.rotation.y = -Math.PI * 0.5;
    const finBand = createPlanformMesh([[0.28, 2.1], [0.36, 2.46], [1.29, 2.46], [1.34, 2.1]], 0.1, mats.accentStripeMat, 0.01);
    finBand.rotation.y = -Math.PI * 0.5;

    const rPivot = new THREE.Group();
    rPivot.position.set(0, 1.1, 1.18);
    const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.75, 0.38), mats.darkCompositeMat);
    rudder.position.set(0, 0, 0.18);
    rPivot.add(rudder);
    finGroup.add(fin, finBand, rPivot);
    rudderPivots.push(rPivot);
    root.add(finGroup);
  }

  const airbrake = createDorsalAirbrake(1.15, 1.65, mats.airframeMat, mats.warnRedMat);
  airbrake.group.position.set(0, 0.3, 3.35);
  root.add(airbrake.group);

  const wingVapor = createWingVaporSheets(2.8, 0.4, 0.34);
  root.add(wingVapor.group);

  const strobeLight = createNavLight(0xffffff, 1.25);
  strobeLight.group.position.set(1.52, 2.8, 5.1);
  root.add(strobeLight.group);

  const gearGroup = createGearAndHook({
    noseZ: -4.5,
    mainZ: 1.4,
    mainX: 1.75,
    hookZ: 5.2,
    hasHook: true,
    titaniumMat: mats.titaniumMat
  });
  root.add(gearGroup);

  const dynamicTipL = new THREE.Vector3(-8.0, 0.14, 1.0);
  const dynamicTipR = new THREE.Vector3(8.0, 0.14, 1.0);
  let currentSweep = 0.08;

  return {
    mesh: root,
    type: 'swing',
    mats,
    maxBaseSpeed: 182,
    maxBoostSpeed: 280,
    agility: 1.16,
    wingtipLeft: dynamicTipL,
    wingtipRight: dynamicTipR,
    gunMuzzle: new THREE.Vector3(-0.55, -0.15, -5.2),
    cockpitCamPos: new THREE.Vector3(0, 1.04, -3.55),
    cockpitLookOffset: new THREE.Vector3(0, 0.8, -18.5),
    gearGroup,
    update(dt, time, state) {
      const { pitchInput, rollInput, yawInput, boost, gearDown, airbrake: ab, gForce, mach } = state;

      // Automatic Mach-coupled Variable Wing Sweep! (Wide forward on landing/low speed; swept 66° delta at Mach 1+)
      const targetSweep = gearDown || ab
        ? 0.02
        : boost
          ? 0.76
          : THREE.MathUtils.clamp(((mach || 0.75) - 0.62) * 1.35, 0.04, 0.74);
      currentSweep = THREE.MathUtils.lerp(currentSweep, targetSweep, dt * 3.2);

      // Left wing (-X) sweeps aft (+Z) via positive Y rotation? Check: (-5.65, 0, 0) rotated around +Y by +theta -> z' = -(-5.65)*sin(+theta) = +5.65*sin(theta) (AFT)!
      leftWingHinge.rotation.y = currentSweep;
      rightWingHinge.rotation.y = -currentSweep;

      // Update live wingtip world-local coordinates so contrails follow the sweeping wingtips!
      dynamicTipL.copy(localTipLeft).applyEuler(leftWingHinge.rotation).add(leftWingHinge.position);
      dynamicTipR.copy(localTipRight).applyEuler(rightWingHinge.rotation).add(rightWingHinge.position);

      elevatorPivot.rotation.x = -pitchInput * 0.38;
      elevatorPivot.rotation.z = -rollInput * 0.22; // Differential taileron roll!
      for (const r of rudderPivots) r.rotation.y = yawInput * 0.38;

      airbrake.update(dt, ab);
      wingVapor.update(dt, time, gForce, rollInput);
      for (const n of nozzles) n.update(time, state);

      const phase = time % 1.2;
      strobeLight.sprite.material.opacity = phase < 0.08 ? 1.0 : 0.05;
      gearGroup.visible = gearDown;
    }
  };
}

// ============================================================================
// Aircraft 3: 6th-Gen Tailless Hypersonic Scramjet Fighter (HX-6 Darkstar Mach 3.2+)
// ============================================================================
export function createHypersonicJet() {
  const root = new THREE.Group();
  const mats = createSharedMaterials();

  const plasmaGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.8, 2.8, 4.2)
  });
  const violetGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 1.1, 4.0)
  });

  // Flattened Razor-Needle Cranked-Kite Lifting Body
  const bodyMesh = createPlanformMesh(
    [
      [0, 9.6],
      [0.75, 6.4],
      [2.15, 2.6],
      [7.15, -3.4],
      [7.15, -4.85],
      [3.2, -5.65],
      [0, -6.35],
      [-3.2, -5.65],
      [-7.15, -4.85],
      [-7.15, -3.4],
      [-2.15, 2.6],
      [-0.75, 6.4]
    ],
    0.16,
    mats.airframeMat,
    0.038
  );
  bodyMesh.rotation.x = -Math.PI * 0.5;
  root.add(bodyMesh);

  // Sculpted Dorsal Spine Ridge & Flush Armored Hypersonic Canopy Slit
  const spineProfile = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.38, 2.8),
    new THREE.Vector2(0.68, 6.2),
    new THREE.Vector2(0.62, 11.4),
    new THREE.Vector2(0.28, 14.8),
    new THREE.Vector2(0.001, 15.6)
  ];
  const spineGeo = new THREE.LatheGeometry(spineProfile, 24);
  spineGeo.rotateX(Math.PI * 0.5);
  spineGeo.scale(1.55, 0.58, 1.0);
  spineGeo.translate(0, 0.08, -9.2);
  const spine = new THREE.Mesh(spineGeo, mats.darkCompositeMat);
  spine.castShadow = true;
  root.add(spine);

  // Glowing Holographic Flush Cockpit Visor Strip
  const visorWindow = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45),
    mats.canopyMat
  );
  visorWindow.scale.set(0.95, 0.52, 2.6);
  visorWindow.position.set(0, 0.34, -3.8);
  root.add(visorWindow);

  // Glowing Energy Leading-Edge Chine Strips
  for (const side of [-1, 1]) {
    const chineGlow = createPlanformMesh(
      [
        [side * 2.1, 2.55],
        [side * 6.95, -3.25],
        [side * 6.82, -3.48],
        [side * 2.02, 2.32]
      ],
      0.03,
      plasmaGlowMat,
      0.005
    );
    chineGlow.rotation.x = -Math.PI * 0.5;
    chineGlow.position.y = 0.095;
    root.add(chineGlow);
  }

  // Ventral Scramjet Plasma Intake Grill
  const scramjetBox = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.48, 5.8), mats.darkCompositeMat);
  scramjetBox.position.set(0, -0.28, 0.8);
  const intakePlasma = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.36), violetGlowMat);
  intakePlasma.position.set(0, -0.28, -2.12);
  intakePlasma.rotation.y = Math.PI;
  root.add(scramjetBox, intakePlasma);

  // Split Clamshell Drag-Rudders / Elevons on Trailing Edge
  const splitTopL = new THREE.Group();
  const splitBotL = new THREE.Group();
  const splitTopR = new THREE.Group();
  const splitBotR = new THREE.Group();
  splitTopL.position.set(-4.8, 0.09, 4.9);
  splitBotL.position.set(-4.8, -0.09, 4.9);
  splitTopR.position.set(4.8, 0.09, 4.9);
  splitBotR.position.set(4.8, -0.09, 4.9);

  for (const g of [splitTopL, splitBotL, splitTopR, splitBotR]) {
    const flap = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.04, 0.65), mats.darkCompositeMat);
    flap.position.set(0, 0, 0.32);
    g.add(flap);
    root.add(g);
  }

  // Twin Scramjet Plasma Vectoring Nozzles
  const nozzles = [];
  for (const side of [-1, 1]) {
    const vNozzle = createVectoringNozzle({
      radius: 0.46,
      isScramjet: true,
      titaniumMat: mats.titaniumMat,
      darkMat: mats.darkCompositeMat
    });
    vNozzle.group.position.set(side * 0.82, -0.02, 5.45);
    root.add(vNozzle.group);
    nozzles.push(vNozzle);
  }

  const wingVapor = createWingVaporSheets(3.6, 2.2, 0.22);
  root.add(wingVapor.group);

  const portLight = createNavLight(0xef4444, 0.85);
  portLight.group.position.set(-7.2, 0.02, 4.1);
  const starboardLight = createNavLight(0x22c55e, 0.85);
  starboardLight.group.position.set(7.2, 0.02, 4.1);
  const strobeLight = createNavLight(0x38bdf8, 1.3);
  strobeLight.group.position.set(0, 0.52, 4.6);
  root.add(portLight.group, starboardLight.group, strobeLight.group);

  const gearGroup = createGearAndHook({
    noseZ: -4.6,
    mainZ: 2.1,
    mainX: 1.85,
    hookZ: 5.2,
    hasHook: true,
    titaniumMat: mats.titaniumMat
  });
  root.add(gearGroup);

  return {
    mesh: root,
    type: 'hypersonic',
    mats,
    maxBaseSpeed: 215,
    maxBoostSpeed: 365, // Mach 2.0+ / Hypersonic sprint!
    agility: 1.28,
    wingtipLeft: new THREE.Vector3(-7.15, 0.0, 4.85),
    wingtipRight: new THREE.Vector3(7.15, 0.0, 4.85),
    gunMuzzle: new THREE.Vector3(0, -0.12, -6.2),
    cockpitCamPos: new THREE.Vector3(0, 0.72, -3.8),
    cockpitLookOffset: new THREE.Vector3(0, 0.55, -20.0),
    gearGroup,
    update(dt, time, state) {
      const { pitchInput, rollInput, yawInput, gearDown, airbrake, gForce } = state;

      // Split Clamshell Drag-Rudders open on airbrake OR asymmetric yaw!
      const brakeSplit = airbrake ? 0.58 : 0.0;
      const leftSplit = brakeSplit + Math.max(0, yawInput) * 0.45;
      const rightSplit = brakeSplit + Math.max(0, -yawInput) * 0.45;
      const elevL = -pitchInput * 0.32 + rollInput * 0.35;
      const elevR = -pitchInput * 0.32 - rollInput * 0.35;

      splitTopL.rotation.x = elevL + leftSplit;
      splitBotL.rotation.x = elevL - leftSplit;
      splitTopR.rotation.x = elevR + rightSplit;
      splitBotR.rotation.x = elevR - rightSplit;

      wingVapor.update(dt, time, gForce, rollInput);
      for (const n of nozzles) n.update(time, state);

      const phase = time % 1.0;
      strobeLight.sprite.material.opacity = phase < 0.08 ? 1.0 : 0.12;
      gearGroup.visible = gearDown;
    }
  };
}

// ============================================================================
// Aircraft 4: 4-Engine Heavy Widebody Airliner (Aero-929 Flagship Jetliner)
// ============================================================================
export function createWidebodyAirliner() {
  const root = new THREE.Group();
  const mats = createSharedMaterials();

  const fuselageTex = createAirlinerWindowTexture();
  const cabinBodyMat = new THREE.MeshStandardMaterial({
    map: fuselageTex,
    emissiveMap: fuselageTex,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 0.18,
    metalness: 0.28,
    roughness: 0.24
  });
  const wingWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    bumpMap: sharedBumpTex,
    bumpScale: 0.012,
    metalness: 0.35,
    roughness: 0.26
  });

  // Cylindrical Widebody Cabin + Sculpted Nose & Tailcone (Length ~ 18.8m)
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.12, 11.6, 32).rotateX(Math.PI * 0.5).rotateZ(Math.PI * 0.5),
    cabinBodyMat
  );
  tube.castShadow = true;
  root.add(tube);

  const noseCap = new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(-Math.PI * 0.5),
    wingWhiteMat
  );
  noseCap.scale.set(1.0, 0.95, 2.35);
  noseCap.position.set(0, -0.04, -5.8);
  root.add(noseCap);

  // Dark Wraparound Flight Deck Windshield
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.32, 0.75),
    new THREE.MeshStandardMaterial({ color: 0x020617, metalness: 0.92, roughness: 0.06 })
  );
  windshield.position.set(0, 0.42, -6.95);
  windshield.rotation.x = 0.28;
  root.add(windshield);

  // Tapered Tailcone
  const tailCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.12, 4.4, 28).rotateX(Math.PI * 0.5),
    wingWhiteMat
  );
  tailCone.position.set(0, 0.14, 7.95);
  root.add(tailCone);

  // High-Aspect Swept Wings + Blended Upturned Winglets + Spoilers + 4 Turbofan Pods
  const turbofans = [];
  const spoilerPivots = [];

  for (const side of [-1, 1]) {
    const wing = createPlanformMesh(
      [
        [side * 0.95, 2.35],
        [side * 9.35, -2.55],
        [side * 9.35, -3.55],
        [side * 0.95, -0.95]
      ],
      0.16,
      wingWhiteMat,
      0.035
    );
    wing.rotation.x = -Math.PI * 0.5;
    wing.rotation.z = side * 0.055; // graceful upward dihedral
    wing.position.set(0, -0.32, 0);
    root.add(wing);

    // Blended Upturned Winglet with Livery Accent Color!
    const winglet = createPlanformMesh(
      [[-0.45, 0], [0.25, 1.35], [0.75, 1.35], [0.65, 0]],
      0.06,
      mats.accentStripeMat,
      0.012
    );
    winglet.rotation.y = -Math.PI * 0.5;
    winglet.rotation.z = -side * 0.22;
    winglet.position.set(side * 9.32, 0.22, 3.05);
    root.add(winglet);

    // Upper-wing Hydraulic Spoiler Panel
    const spPivot = new THREE.Group();
    spPivot.position.set(side * 4.4, -0.02, 1.45);
    const spMesh = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 0.45), mats.darkCompositeMat);
    spMesh.position.set(0, 0, 0.22);
    spPivot.add(spMesh);
    root.add(spPivot);
    spoilerPivots.push(spPivot);

    // 2 Underwing High-Bypass Turbofan Nacelles per wing (4 engines total!)
    const podConfigs = [
      { x: 3.35, y: -0.78, z: -0.35 },
      { x: 6.15, y: -0.62, z: 1.25 }
    ];
    for (const pc of podConfigs) {
      const pod = new THREE.Group();
      pod.position.set(side * pc.x, pc.y, pc.z);

      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 1.4), wingWhiteMat);
      pylon.position.set(0, 0.42, 0.2);

      const cowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.48, 1.85, 24, 1, true).rotateX(Math.PI * 0.5),
        wingWhiteMat
      );
      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.045, 10, 24), mats.titaniumMat);
      lip.position.set(0, 0, -0.92);

      // Spinning Multi-Blade Turbofan Rotor!
      const fanRotor = new THREE.Group();
      fanRotor.position.set(0, 0, -0.72);
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.35, 12).rotateX(-Math.PI * 0.5), mats.darkCompositeMat);
      fanRotor.add(spinner);
      for (let b = 0; b < 10; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.46, 0.02), mats.titaniumMat);
        blade.position.set(Math.cos((b / 10) * Math.PI * 2) * 0.24, Math.sin((b / 10) * Math.PI * 2) * 0.24, 0);
        blade.rotation.z = (b / 10) * Math.PI * 2;
        blade.rotation.y = 0.4;
        fanRotor.add(blade);
      }

      const exhaustGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowSpriteTex,
          color: new THREE.Color(0.8, 1.8, 2.8),
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      exhaustGlow.scale.set(0.95, 0.95, 1);
      exhaustGlow.position.set(0, 0, 1.1);

      pod.add(pylon, cowl, lip, fanRotor, exhaustGlow);
      root.add(pod);
      turbofans.push({ fanRotor, exhaustGlow });
    }
  }

  // Swept Horizontal Tail + Tall Vertical Tailfin
  const elevatorPivot = new THREE.Group();
  elevatorPivot.position.set(0, 0.25, 8.2);
  for (const side of [-1, 1]) {
    const hStab = createPlanformMesh(
      [[side * 0.4, 0.8], [side * 3.65, -0.95], [side * 3.65, -1.65], [side * 0.4, -0.8]],
      0.09,
      wingWhiteMat,
      0.02
    );
    hStab.rotation.x = -Math.PI * 0.5;
    elevatorPivot.add(hStab);
  }
  root.add(elevatorPivot);

  const vFin = createPlanformMesh([[-1.6, 0], [0.85, 3.65], [1.95, 3.65], [2.1, 0]], 0.12, mats.accentStripeMat, 0.025);
  vFin.rotation.y = -Math.PI * 0.5;
  vFin.position.set(0, 0.85, 7.6);
  root.add(vFin);

  const rudderPivot = new THREE.Group();
  rudderPivot.position.set(0, 2.4, 9.55);
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.09, 3.1, 0.55), wingWhiteMat);
  rudder.position.set(0, 0, 0.28);
  rudderPivot.add(rudder);
  root.add(rudderPivot);

  const portLight = createNavLight(0xef4444, 0.95);
  portLight.group.position.set(-9.4, 0.22, 2.7);
  const starboardLight = createNavLight(0x22c55e, 0.95);
  starboardLight.group.position.set(9.4, 0.22, 2.7);
  const strobeLight = createNavLight(0xffffff, 1.35);
  strobeLight.group.position.set(0, 4.55, 9.2);
  root.add(portLight.group, starboardLight.group, strobeLight.group);

  const gearGroup = createGearAndHook({
    noseZ: -5.8,
    mainZ: 0.85,
    mainX: 1.95,
    hookZ: 7.5,
    hasHook: false,
    titaniumMat: mats.titaniumMat
  });
  root.add(gearGroup);

  return {
    mesh: root,
    type: 'airliner',
    mats,
    maxBaseSpeed: 145,
    maxBoostSpeed: 198,
    agility: 0.78, // Smooth majestic heavy widebody handling!
    wingtipLeft: new THREE.Vector3(-9.42, 0.88, 3.35),
    wingtipRight: new THREE.Vector3(9.42, 0.88, 3.35),
    gunMuzzle: new THREE.Vector3(0, -0.4, -7.5),
    cockpitCamPos: new THREE.Vector3(0, 0.68, -6.85),
    cockpitLookOffset: new THREE.Vector3(0, 0.45, -22.0),
    gearGroup,
    update(dt, time, state) {
      const { pitchInput, rollInput, yawInput, throttle, boost, gearDown, airbrake } = state;
      const fanSpeed = 16 + (boost ? 34 : throttle * 22);
      for (const tf of turbofans) {
        tf.fanRotor.rotation.z += fanSpeed * dt;
        tf.exhaustGlow.material.opacity = boost ? 0.92 : 0.28 + throttle * 0.35;
      }

      elevatorPivot.rotation.x = -pitchInput * 0.32;
      rudderPivot.rotation.y = yawInput * 0.36;

      const spoilerTarget = airbrake ? 0.68 : 0.0;
      for (const sp of spoilerPivots) {
        sp.rotation.x = THREE.MathUtils.lerp(sp.rotation.x, spoilerTarget, dt * 8.0);
      }

      const phase = time % 1.3;
      strobeLight.sprite.material.opacity = (phase < 0.07 || (phase > 0.16 && phase < 0.23)) ? 1.0 : 0.05;
      gearGroup.visible = gearDown;
    }
  };
}

// ============================================================================
// Aircraft 5: Aerobatic Turboprop Plane (Extra-X Racing Prop Overhaul)
// ============================================================================
export function createPropPlane() {
  const root = new THREE.Group();
  const mats = createSharedMaterials();

  const pearlWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    bumpMap: sharedBumpTex,
    bumpScale: 0.012,
    metalness: 0.35,
    roughness: 0.22
  });
  const racingRedMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    metalness: 0.45,
    roughness: 0.24
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.95,
    roughness: 0.08
  });

  const bodyProfile = [
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.76, 0.55),
    new THREE.Vector2(0.84, 1.85),
    new THREE.Vector2(0.82, 3.85),
    new THREE.Vector2(0.68, 6.2),
    new THREE.Vector2(0.46, 8.6),
    new THREE.Vector2(0.24, 10.5),
    new THREE.Vector2(0.06, 11.0),
    new THREE.Vector2(0.001, 11.1)
  ];
  const fuselageGeo = new THREE.LatheGeometry(bodyProfile, 28);
  fuselageGeo.rotateX(Math.PI * 0.5);
  fuselageGeo.scale(0.95, 1.04, 1.0);
  fuselageGeo.translate(0, 0.0, -5.4);
  const fuselage = new THREE.Mesh(fuselageGeo, pearlWhiteMat);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  root.add(fuselage);

  const cowlGeo = new THREE.LatheGeometry(bodyProfile.slice(0, 3), 28);
  cowlGeo.rotateX(Math.PI * 0.5);
  cowlGeo.scale(0.96, 1.05, 1.0);
  cowlGeo.translate(0, 0.0, -5.42);
  root.add(new THREE.Mesh(cowlGeo, racingRedMat));

  const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.18, 7.6), mats.accentStripeMat);
  sideStripe.position.set(0, 0.06, -0.4);
  sideStripe.scale.set(0.95, 1, 1);
  root.add(sideStripe);

  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.36, 8), chromeMat);
      pipe.position.set(side * 0.68, -0.42, -4.4 + i * 0.24);
      pipe.rotation.z = side * 0.55;
      pipe.rotation.x = 0.35;
      root.add(pipe);
    }
  }

  buildCockpitAssembly(root, -1.55, 0.42, mats);

  // 4-Blade Variable-Pitch Propeller + Blur Disc
  const propHub = new THREE.Group();
  propHub.position.set(0, 0.0, -5.52);

  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 24).rotateX(-Math.PI * 0.5), chromeMat);
  spinner.position.set(0, 0, -0.42);
  propHub.add(spinner);

  const bladesGroup = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const bladeHolder = new THREE.Group();
    bladeHolder.rotation.z = (i * Math.PI) / 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.55, 0.032), mats.darkCompositeMat);
    blade.position.set(0, 0.88, 0);
    blade.rotation.y = 0.34;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.182, 0.18, 0.036), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    tip.position.set(0, 1.57, 0);
    tip.rotation.y = 0.34;
    bladeHolder.add(blade, tip);
    bladesGroup.add(bladeHolder);
  }
  propHub.add(bladesGroup);

  const blurDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.68, 32),
    new THREE.MeshBasicMaterial({
      map: propDiscTex,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  blurDisc.position.set(0, 0, -0.04);
  propHub.add(blurDisc);
  root.add(propHub);

  // Aerobatic Tapered Low Wings + Stripes + Ailerons
  const aileronLeftPivot = new THREE.Group();
  const aileronRightPivot = new THREE.Group();

  for (const side of [-1, 1]) {
    const wing = createPlanformMesh(
      [[side * 0.72, 2.55], [side * 6.45, 1.65], [side * 6.45, 0.62], [side * 0.72, 0.32]],
      0.13,
      pearlWhiteMat,
      0.035
    );
    wing.rotation.x = -Math.PI * 0.5;
    wing.position.set(0, -0.22, 0);
    root.add(wing);

    const stripe1 = createPlanformMesh(
      [[side * 1.4, 2.35], [side * 6.2, 1.62], [side * 6.2, 1.18], [side * 1.4, 1.55]],
      0.02,
      racingRedMat,
      0.005
    );
    stripe1.rotation.x = -Math.PI * 0.5;
    stripe1.position.set(0, -0.14, 0);

    const stripe2 = createPlanformMesh(
      [[side * 2.2, 1.32], [side * 6.2, 1.05], [side * 6.2, 0.78], [side * 2.2, 0.88]],
      0.02,
      mats.accentStripeMat,
      0.005
    );
    stripe2.rotation.x = -Math.PI * 0.5;
    stripe2.position.set(0, -0.14, 0);
    root.add(stripe1, stripe2);

    const pivot = side < 0 ? aileronLeftPivot : aileronRightPivot;
    pivot.position.set(side * 4.2, -0.22, -0.58);
    const aileron = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.38), racingRedMat);
    aileron.position.set(0, 0, 0.22);
    pivot.add(aileron);
    root.add(pivot);
  }

  const elevatorPivot = new THREE.Group();
  elevatorPivot.position.set(0, 0.12, 4.95);
  for (const side of [-1, 1]) {
    const hStab = createPlanformMesh(
      [[side * 0.18, -4.15], [side * 2.35, -4.75], [side * 2.35, -5.35], [side * 0.18, -5.35]],
      0.08,
      pearlWhiteMat,
      0.02
    );
    hStab.rotation.x = -Math.PI * 0.5;
    hStab.position.set(0, 0.12, 0);
    root.add(hStab);

    const elev = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.35), racingRedMat);
    elev.position.set(side * 1.25, 0, 0.52);
    elevatorPivot.add(elev);
  }
  root.add(elevatorPivot);

  const vFin = createPlanformMesh([[-3.85, 0], [-5.15, 2.05], [-5.65, 2.05], [-5.65, 0]], 0.09, racingRedMat, 0.02);
  vFin.rotation.y = Math.PI * 0.5;
  vFin.position.set(0, 0.15, 0);
  root.add(vFin);

  const rudderPivot = new THREE.Group();
  rudderPivot.position.set(0, 1.12, 5.65);
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.075, 1.95, 0.48), mats.accentStripeMat);
  rudder.position.set(0, 0, 0.26);
  rudderPivot.add(rudder);
  root.add(rudderPivot);

  const portLight = createNavLight(0xef4444, 0.78);
  portLight.group.position.set(-6.5, -0.2, -1.15);
  const starboardLight = createNavLight(0x22c55e, 0.78);
  starboardLight.group.position.set(6.5, -0.2, -1.15);
  const strobeLight = createNavLight(0xffffff, 1.15);
  strobeLight.group.position.set(0, 2.22, 5.45);
  root.add(portLight.group, starboardLight.group, strobeLight.group);

  const gearGroup = createGearAndHook({
    noseZ: -3.6,
    mainZ: -1.65,
    mainX: 1.25,
    hookZ: 4.8,
    hasHook: false,
    titaniumMat: mats.titaniumMat
  });
  root.add(gearGroup);

  return {
    mesh: root,
    type: 'prop',
    mats,
    maxBaseSpeed: 118,
    maxBoostSpeed: 162,
    agility: 1.38,
    wingtipLeft: new THREE.Vector3(-6.45, -0.22, -0.62),
    wingtipRight: new THREE.Vector3(6.45, -0.22, -0.62),
    gunMuzzle: new THREE.Vector3(0.95, -0.22, -2.4),
    cockpitCamPos: new THREE.Vector3(0, 0.96, -1.35),
    cockpitLookOffset: new THREE.Vector3(0, 0.78, -16.0),
    gearGroup,
    update(dt, time, state) {
      const { pitchInput, rollInput, yawInput, throttle, boost, gearDown } = state;
      const rpm = 22 + (boost ? 38 : throttle * 26);
      propHub.rotation.z += rpm * dt;
      blurDisc.material.opacity = THREE.MathUtils.clamp(0.32 + throttle * 0.45, 0.25, 0.82);

      aileronLeftPivot.rotation.x = rollInput * 0.46;
      aileronRightPivot.rotation.x = -rollInput * 0.46;
      elevatorPivot.rotation.x = -pitchInput * 0.38;
      rudderPivot.rotation.y = yawInput * 0.42;

      const phase = time % 1.2;
      strobeLight.sprite.material.opacity = phase < 0.08 ? 1.0 : 0.06;
      gearGroup.visible = gearDown;
    }
  };
}

/**
 * Applies one of the 4 PBR Paint Liveries across the entire 5-aircraft fleet!
 */
export const LIVERY_ORDER = ['tactical', 'splinter', 'ace_gold', 'arctic'];

export function createAircraftByType(type) {
  switch (type) {
    case 'swing': return createSwingWingJet();
    case 'hypersonic': return createHypersonicJet();
    case 'airliner': return createWidebodyAirliner();
    case 'prop': return createPropPlane();
    case 'fighter':
    default:
      return createFighterJet();
  }
}

export function applyFleetLivery(fleet, liveryId) {
  const cfg = LIVERY_PRESETS[liveryId] || LIVERY_PRESETS.tactical;
  const tex = getLiveryAlbedoTexture(liveryId);

  for (const key of Object.keys(fleet)) {
    const m = fleet[key].mats;
    if (!m) continue;
    m.airframeMat.map = tex;
    m.airframeMat.metalness = cfg.metalness;
    m.airframeMat.roughness = cfg.roughness;
    m.airframeMat.needsUpdate = true;

    m.accentStripeMat.color.setHex(cfg.accent);
    m.accentStripeMat.emissive.setHex(cfg.emissive);
  }
  return cfg.name;
}
