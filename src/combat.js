import * as THREE from 'three';
import { getTerrainHeight } from './world.js';

function createGlowTex() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,235,180,0.9)');
  g.addColorStop(0.62, 'rgba(251,146,60,0.35)');
  g.addColorStop(1.0, 'rgba(251,146,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const combatGlowTex = createGlowTex();

/**
 * Lightweight 3D Smoke Trail Line/Ribbon for Missiles & Countermeasure Flares
 */
class SmokeTrail {
  constructor(scene, maxPts = 48, colorHex = 0xf8fafc, opacity = 0.55) {
    this.maxPts = maxPts;
    this.pts = [];
    this.positions = new Float32Array(maxPts * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setDrawRange(0, 0);

    this.mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      depthWrite: false
    });
    this.line = new THREE.Line(this.geo, this.mat);
    this.line.frustumCulled = false;
    scene.add(this.line);
  }

  push(pos) {
    this.pts.push(pos.clone());
    if (this.pts.length > this.maxPts) this.pts.shift();
    this.sync();
  }

  decay() {
    if (this.pts.length > 0) {
      this.pts.shift();
      this.sync();
    }
  }

  clear() {
    this.pts.length = 0;
    this.geo.setDrawRange(0, 0);
  }

  sync() {
    for (let i = 0; i < this.pts.length; i++) {
      this.positions[i * 3] = this.pts[i].x;
      this.positions[i * 3 + 1] = this.pts[i].y;
      this.positions[i * 3 + 2] = this.pts[i].z;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.setDrawRange(0, this.pts.length);
  }
}

/**
 * Builds a sleek hostile UCAV Delta-Wing Target Drone mesh (Forward = -Z)
 */
function createDroneMesh() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    metalness: 0.65,
    roughness: 0.32
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    emissive: 0x9f1239,
    emissiveIntensity: 0.45,
    metalness: 0.4,
    roughness: 0.3
  });

  const core = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 7.2, 12).rotateX(-Math.PI * 0.5),
    bodyMat
  );
  core.scale.set(1.2, 0.52, 1.0);
  g.add(core);

  const deltaWing = new THREE.Mesh(
    new THREE.ConeGeometry(5.6, 5.2, 3).rotateX(-Math.PI * 0.5),
    bodyMat
  );
  deltaWing.scale.set(1.35, 0.1, 1.0);
  deltaWing.position.set(0, 0, 0.8);
  g.add(deltaWing);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.14, 0.55), crimsonMat);
  stripe.position.set(0, 0.08, 1.6);
  g.add(stripe);

  const burner = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: combatGlowTex,
      color: new THREE.Color(3.5, 0.6, 0.8),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  burner.scale.set(2.8, 2.8, 1);
  burner.position.set(0, 0, 3.8);
  g.add(burner);

  return g;
}

/**
 * Builds Transonic Prandtl-Glauert Vapor Cone attached to player aircraft around Mach 1.0
 */
export function createVaporCone() {
  const group = new THREE.Group();
  const coneGeo = new THREE.ConeGeometry(5.2, 5.8, 32, 1, true);
  coneGeo.rotateX(-Math.PI * 0.5); // tip toward -Z, skirt toward +Z
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xf1f5f9,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.set(0, 0.1, 1.4);

  const ringGeo = new THREE.RingGeometry(2.2, 6.2, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const shockDisc = new THREE.Mesh(ringGeo, ringMat);
  shockDisc.position.set(0, 0.1, 3.8);

  group.add(cone, shockDisc);
  group.visible = false;

  return {
    mesh: group,
    update(mach, time) {
      // Peak visibility right around Mach 0.96 .. 1.07
      const distFromMach1 = Math.abs(mach - 1.01);
      if (distFromMach1 < 0.085) {
        group.visible = true;
        const alpha = (1.0 - distFromMach1 / 0.085) * (0.38 + Math.sin(time * 42) * 0.08);
        coneMat.opacity = alpha;
        ringMat.opacity = alpha * 0.75;
        const pulse = 0.96 + Math.sin(time * 55) * 0.06;
        group.scale.set(pulse, pulse, 1.0 + (mach - 0.95) * 2.2);
      } else {
        group.visible = false;
      }
    }
  };
}

/**
 * Complete Air Combat System: Bogeys, HUD Target Lock, Fox-2 Homing Missiles, Explosions & Flare Salvos
 */
export function createCombatSystem(scene, audio) {
  // 1. Tactical Target Drones (5 orbiting UCAV bogeys)
  const droneOrbits = [
    { callsign: 'BOGEY-01', cx: -120, cz: -780, rx: 360, rz: 320, baseY: 145, speed: 0.24, phase: 0.2 },
    { callsign: 'BOGEY-02', cx: 340, cz: -520, rx: 410, rz: 380, baseY: 195, speed: -0.21, phase: 1.7 },
    { callsign: 'BOGEY-03', cx: -380, cz: 180, rx: 380, rz: 350, baseY: 135, speed: 0.23, phase: 3.1 },
    { callsign: 'BOGEY-04', cx: 180, cz: 360, rx: 340, rz: 310, baseY: 120, speed: -0.25, phase: 4.4 },
    { callsign: 'BOGEY-05', cx: 0, cz: -180, rx: 520, rz: 480, baseY: 230, speed: 0.19, phase: 5.5 }
  ];

  const drones = droneOrbits.map((cfg) => {
    const mesh = createDroneMesh();
    scene.add(mesh);
    const trail = new SmokeTrail(scene, 36, 0xfb7185, 0.42);
    return {
      ...cfg,
      angle: cfg.phase,
      mesh,
      trail,
      alive: true,
      respawnTimer: 0,
      velocity: new THREE.Vector3()
    };
  });

  // 2. Active Missiles Pool + 20mm Vulcan Cannon Tracer Bolts
  const missileBodyGeo = new THREE.CylinderGeometry(0.11, 0.11, 3.2, 10).rotateX(Math.PI * 0.5);
  const missileMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.4, roughness: 0.25 });
  const missiles = [];
  let launchSide = -1;

  const tracerGeo = new THREE.BoxGeometry(0.09, 0.09, 4.2);
  const tracerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(4.6, 2.9, 0.7),
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const tracers = [];
  let gunCooldown = 0;

  const muzzleFlash = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: combatGlowTex,
      color: new THREE.Color(4.8, 3.2, 1.1),
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  muzzleFlash.scale.set(2.6, 2.6, 1);
  scene.add(muzzleFlash);

  // 3. Countermeasure Flares Pool & Salvo Queue
  const flares = [];
  let flareSalvoRemaining = 0;
  let flareSalvoCooldown = 0;

  // 4. Fireball Explosions
  const explosions = [];
  const expSphereGeo = new THREE.SphereGeometry(1, 18, 16);
  const expRingGeo = new THREE.RingGeometry(0.75, 1.0, 32).rotateX(-Math.PI * 0.5);

  // 5. Lock-On, Hostile SAM/IR Missiles (RWR) & Score Telemetry
  const enemyMissiles = [];
  let enemyFireTimer = 9.5;
  let rwrBeepTimer = 0;
  let closestInboundDist = Infinity;

  let primaryTarget = null;
  let lockProgress = 0;
  let isLocked = false;
  let wasLocked = false;
  let score = 0;
  let lastKillBanner = '';
  let killBannerTimer = 0;

  function spawnExplosion(pos, playerPos) {
    const fireballMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(4.2, 2.1, 0.6),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const fireball = new THREE.Mesh(expSphereGeo, fireballMat);
    fireball.position.copy(pos);
    scene.add(fireball);

    const shockMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.5, 2.8, 1.8),
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const shockRing = new THREE.Mesh(expRingGeo, shockMat);
    shockRing.position.copy(pos);
    scene.add(shockRing);

    const flashLight = new THREE.PointLight(0xff9238, 18, 220);
    flashLight.position.copy(pos);
    scene.add(flashLight);

    // Debris sparks
    const sparkCount = 24;
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkVel = [];
    for (let i = 0; i < sparkCount; i++) {
      sparkPos[i * 3] = pos.x;
      sparkPos[i * 3 + 1] = pos.y;
      sparkPos[i * 3 + 2] = pos.z;
      sparkVel.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * 95,
          (Math.random() - 0.3) * 85,
          (Math.random() - 0.5) * 95
        )
      );
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xfde047,
      size: 2.6,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    sparks.frustumCulled = false;
    scene.add(sparks);

    explosions.push({
      age: 0,
      duration: 1.35,
      fireball,
      fireballMat,
      shockRing,
      shockMat,
      flashLight,
      sparks,
      sparkGeo,
      sparkMat,
      sparkVel
    });

    audio.playExplosion(pos.distanceTo(playerPos));
  }

  function launchMissile(aircraftRig) {
    launchSide *= -1;
    const spawnOffset = new THREE.Vector3(launchSide * 5.6, -0.25, -0.5)
      .applyMatrix4(aircraftRig.matrixWorld);

    const mesh = new THREE.Mesh(missileBodyGeo, missileMat);
    mesh.position.copy(spawnOffset);
    mesh.quaternion.copy(aircraftRig.quaternion);

    const plume = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: combatGlowTex,
        color: new THREE.Color(4.0, 2.4, 0.9),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    plume.scale.set(3.4, 3.4, 1);
    plume.position.set(0, 0, 1.9);
    mesh.add(plume);
    scene.add(mesh);

    const trail = new SmokeTrail(scene, 55, 0xf1f5f9, 0.72);
    const targetRef = isLocked && primaryTarget && primaryTarget.alive ? primaryTarget : null;

    missiles.push({
      mesh,
      trail,
      target: targetRef,
      speed: 395,
      age: 0,
      maxAge: 6.2,
      active: true,
      fadeTimer: 1.2
    });

    audio.playMissileLaunch();
  }

  function spawnFlarePair(aircraftRig, flightSpeed) {
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(aircraftRig.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(aircraftRig.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(aircraftRig.quaternion);

    for (const side of [-1, 1]) {
      const origin = new THREE.Vector3(side * 1.4, -0.35, 5.4).applyMatrix4(aircraftRig.matrixWorld);
      const vel = forward.clone().multiplyScalar(flightSpeed * 0.72)
        .addScaledVector(right, side * (22 + Math.random() * 10))
        .addScaledVector(up, -14 - Math.random() * 8);

      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: combatGlowTex,
          color: new THREE.Color(4.5, 3.3, 1.4),
          transparent: true,
          opacity: 1.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      sprite.position.copy(origin);
      sprite.scale.set(4.6, 4.6, 1);
      scene.add(sprite);

      const trail = new SmokeTrail(scene, 34, 0xfef3c7, 0.58);
      flares.push({
        sprite,
        trail,
        vel,
        age: 0,
        maxAge: 3.1
      });
    }
    audio.playFlare();
  }

  function triggerFlareSalvo() {
    flareSalvoRemaining = 5;
    flareSalvoCooldown = 0;
  }

  // Scratch vectors
  const fwdVec = new THREE.Vector3();
  const dirToBogey = new THREE.Vector3();
  const desiredQuat = new THREE.Quaternion();
  const lookMat = new THREE.Matrix4();
  const projVec = new THREE.Vector3();

  return {
    launchMissile,
    triggerFlareSalvo,
    getScore: () => score,
    getLockState: () => ({ primaryTarget, lockProgress, isLocked, killBanner: killBannerTimer > 0 ? lastKillBanner : '' }),
    getRwrState: () => {
      const activeInbound = enemyMissiles.filter((em) => em.active && !em.spoofedFlare && !em.evaded);
      return {
        inbound: activeInbound.length > 0,
        count: activeInbound.length,
        dist: closestInboundDist
      };
    },
    getRadarContacts: () => ({
      drones: drones.filter((d) => d.alive).map((d) => d.mesh.position),
      friendlyMissiles: missiles.filter((m) => m.active).map((m) => m.mesh.position),
      enemyMissiles: enemyMissiles.filter((m) => m.active).map((m) => m.mesh.position)
    }),

    getHudTargets(camera, playerPos) {
      const list = [];
      const camForward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      for (const d of drones) {
        if (!d.alive) continue;
        const toD = projVec.copy(d.mesh.position).sub(camera.position);
        if (toD.dot(camForward) <= 1.0) continue; // behind camera
        const dist = d.mesh.position.distanceTo(playerPos);
        if (dist > 3400) continue;

        projVec.copy(d.mesh.position).project(camera);
        if (Math.abs(projVec.x) <= 1.05 && Math.abs(projVec.y) <= 1.05) {
          list.push({
            drone: d,
            callsign: d.callsign,
            nx: projVec.x,
            ny: projVec.y,
            dist,
            isPrimary: d === primaryTarget,
            lockProgress: d === primaryTarget ? lockProgress : 0,
            isLocked: d === primaryTarget && isLocked
          });
        }
      }
      return list;
    },

    update(dt, aircraftRig, flightSpeed, gunFiring = false, gunMuzzleOffset = null, barrelRolling = false, allowEnemyFire = true) {
      if (killBannerTimer > 0) killBannerTimer -= dt;

      // Hostile Bogey IR Missile Counter-Attack & Real Flare Spoofing!
      if (allowEnemyFire) {
        enemyFireTimer -= dt;
        if (enemyFireTimer <= 0) {
          enemyFireTimer = 13.5 + Math.random() * 5.0;
          const shooter = drones.find((d) => d.alive && d.mesh.position.distanceTo(aircraftRig.position) < 1750);
          if (shooter) {
            const emMesh = new THREE.Mesh(missileBodyGeo, missileMat);
            emMesh.position.copy(shooter.mesh.position);
            emMesh.lookAt(aircraftRig.position);
            const emGlow = new THREE.Sprite(
              new THREE.SpriteMaterial({
                map: combatGlowTex,
                color: new THREE.Color(4.8, 0.9, 0.7),
                transparent: true,
                blending: THREE.AdditiveBlending,
                depthWrite: false
              })
            );
            emGlow.scale.set(3.8, 3.8, 1);
            emGlow.position.set(0, 0, 1.9);
            emMesh.add(emGlow);
            scene.add(emMesh);

            enemyMissiles.push({
              mesh: emMesh,
              trail: new SmokeTrail(scene, 50, 0xfca5a5, 0.78),
              speed: 255,
              age: 0,
              maxAge: 7.5,
              active: true,
              fadeTimer: 1.0,
              spoofedFlare: null,
              evaded: false
            });
          }
        }
      }

      closestInboundDist = Infinity;
      let hasThreat = false;

      for (let i = enemyMissiles.length - 1; i >= 0; i--) {
        const em = enemyMissiles[i];
        if (!em.active) {
          em.fadeTimer -= dt;
          em.trail.decay();
          if (em.fadeTimer <= 0) {
            scene.remove(em.trail.line);
            em.trail.geo.dispose();
            em.trail.mat.dispose();
            enemyMissiles.splice(i, 1);
          }
          continue;
        }

        em.age += dt;
        const distToPlayer = em.mesh.position.distanceTo(aircraftRig.position);

        // Check if hot IR Flares seduce the incoming missile's seeker!
        if (!em.spoofedFlare && !em.evaded && flares.length > 0 && distToPlayer < 900) {
          em.spoofedFlare = flares[flares.length - 1];
          lastKillBanner = '✨ 红外热诱弹成功诱骗来袭导弹! MISSILE SPOOFED!';
          killBannerTimer = 3.2;
        }

        // Check High-G Barrel Roll kinematic evasion at close range!
        if (!em.spoofedFlare && !em.evaded && barrelRolling && distToPlayer < 250) {
          em.evaded = true;
          lastKillBanner = '🌀 大过载横滚成功甩脱来袭导弹! MISSILE EVADED!';
          killBannerTimer = 3.0;
        }

        if (em.spoofedFlare) {
          const fPos = em.spoofedFlare.sprite.position;
          lookMat.lookAt(em.mesh.position, fPos, new THREE.Vector3(0, 1, 0));
          desiredQuat.setFromRotationMatrix(lookMat);
          em.mesh.quaternion.slerp(desiredQuat, Math.min(1.0, dt * 8.0));
          if (em.mesh.position.distanceTo(fPos) < 22 || em.spoofedFlare.age >= em.spoofedFlare.maxAge - 0.1) {
            spawnExplosion(em.mesh.position, aircraftRig.position);
            em.active = false;
            scene.remove(em.mesh);
            continue;
          }
        } else if (!em.evaded) {
          hasThreat = true;
          closestInboundDist = Math.min(closestInboundDist, distToPlayer);
          lookMat.lookAt(em.mesh.position, aircraftRig.position, new THREE.Vector3(0, 1, 0));
          desiredQuat.setFromRotationMatrix(lookMat);
          em.mesh.quaternion.slerp(desiredQuat, Math.min(1.0, dt * 3.4));
        }

        const emFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(em.mesh.quaternion);
        em.mesh.position.addScaledVector(emFwd, em.speed * dt);
        em.trail.push(em.mesh.position);

        const gnd = Math.max(0, getTerrainHeight(em.mesh.position.x, em.mesh.position.z));
        if (!em.evaded && !em.spoofedFlare && distToPlayer < 15.0) {
          spawnExplosion(em.mesh.position, aircraftRig.position);
          lastKillBanner = '⚡ 机身装甲承受近失弹冲击 // 自动损管系统已恢复!';
          killBannerTimer = 3.0;
          em.active = false;
          scene.remove(em.mesh);
        } else if (em.age >= em.maxAge || em.mesh.position.y <= gnd) {
          if (em.mesh.position.y <= gnd) spawnExplosion(em.mesh.position, aircraftRig.position);
          em.active = false;
          scene.remove(em.mesh);
        }
      }

      if (hasThreat) {
        rwrBeepTimer -= dt;
        const interval = closestInboundDist < 380 ? 0.16 : 0.30;
        if (rwrBeepTimer <= 0) {
          audio.playRwrWarning();
          rwrBeepTimer = interval;
        }
      }

      // 0. 20mm Rotary Vulcan Cannon Stream
      if (gunFiring) {
        const localMuzzle = gunMuzzleOffset || new THREE.Vector3(0.55, -0.1, -4.8);
        const worldMuzzle = localMuzzle.clone().applyMatrix4(aircraftRig.matrixWorld);
        muzzleFlash.position.copy(worldMuzzle);
        muzzleFlash.material.opacity = 0.65 + Math.random() * 0.35;
        const sc = 1.9 + Math.random() * 1.1;
        muzzleFlash.scale.set(sc, sc, 1);

        gunCooldown -= dt;
        if (gunCooldown <= 0) {
          gunCooldown = 0.048; // ~21 tracers/sec visual stream
          const bolt = new THREE.Mesh(tracerGeo, tracerMat);
          bolt.position.copy(worldMuzzle);
          bolt.quaternion.copy(aircraftRig.quaternion);
          // Slight rotary dispersion
          bolt.rotateX((Math.random() - 0.5) * 0.014);
          bolt.rotateY((Math.random() - 0.5) * 0.014);
          scene.add(bolt);

          const vel = new THREE.Vector3(0, 0, -1)
            .applyQuaternion(bolt.quaternion)
            .multiplyScalar(flightSpeed + 620);

          tracers.push({ mesh: bolt, vel, age: 0, maxAge: 1.65 });
          audio.playCannonRound();
        }
      } else {
        muzzleFlash.material.opacity = 0.0;
      }

      for (let i = tracers.length - 1; i >= 0; i--) {
        const tr = tracers[i];
        tr.age += dt;
        tr.vel.y -= 9.8 * dt;
        tr.mesh.position.addScaledVector(tr.vel, dt);

        let hit = false;
        for (const d of drones) {
          if (!d.alive) continue;
          if (tr.mesh.position.distanceTo(d.mesh.position) < 12.5) {
            d.alive = false;
            d.mesh.visible = false;
            d.respawnTimer = 5.0;
            score++;
            lastKillBanner = `🔫 GUN KILL ${d.callsign} // 20mm 火神航炮凌空打爆敌机! (战果 ${score})`;
            killBannerTimer = 3.2;
            spawnExplosion(d.mesh.position, aircraftRig.position);
            hit = true;
            break;
          }
        }

        const gnd = Math.max(0, getTerrainHeight(tr.mesh.position.x, tr.mesh.position.z));
        if (hit || tr.age >= tr.maxAge || tr.mesh.position.y <= gnd) {
          scene.remove(tr.mesh);
          tracers.splice(i, 1);
        }
      }

      // 1. Update Autonomous Bogeys
      for (const d of drones) {
        if (!d.alive) {
          d.trail.decay();
          d.respawnTimer -= dt;
          if (d.respawnTimer <= 0) {
            d.alive = true;
            d.mesh.visible = true;
            d.trail.clear();
          }
          continue;
        }

        const prevPos = d.mesh.position.clone();
        d.angle += d.speed * dt;
        const nx = d.cx + Math.cos(d.angle) * d.rx;
        const nz = d.cz + Math.sin(d.angle * 1.25) * d.rz;
        const minSafeY = Math.max(45, getTerrainHeight(nx, nz) + 42);
        const ny = Math.max(minSafeY, d.baseY + Math.sin(d.angle * 2.0) * 26);

        d.mesh.position.set(nx, ny, nz);
        d.velocity.subVectors(d.mesh.position, prevPos).divideScalar(Math.max(dt, 0.001));
        if (d.velocity.lengthSq() > 0.01) {
          const lookAhead = d.mesh.position.clone().add(d.velocity);
          d.mesh.lookAt(lookAhead);
          // Bank visually into orbit turn
          d.mesh.rotateZ(d.speed > 0 ? 0.48 : -0.48);
        }
        d.trail.push(d.mesh.position);
      }

      // 2. Acquire Primary Target in Forward Seeker Cone
      fwdVec.set(0, 0, -1).applyQuaternion(aircraftRig.quaternion);
      let bestCandidate = null;
      let bestDot = Math.cos(THREE.MathUtils.degToRad(28)); // 28° seeker cone

      for (const d of drones) {
        if (!d.alive) continue;
        const dist = d.mesh.position.distanceTo(aircraftRig.position);
        if (dist > 2500 || dist < 25) continue;
        dirToBogey.subVectors(d.mesh.position, aircraftRig.position).normalize();
        const dot = fwdVec.dot(dirToBogey);
        if (dot > bestDot) {
          bestDot = dot;
          bestCandidate = d;
        }
      }

      if (bestCandidate) {
        if (primaryTarget !== bestCandidate) {
          primaryTarget = bestCandidate;
          lockProgress = 0.15;
          isLocked = false;
        } else {
          lockProgress = Math.min(1.0, lockProgress + dt * 1.35);
          isLocked = lockProgress >= 1.0;
        }
      } else {
        lockProgress = Math.max(0, lockProgress - dt * 2.2);
        if (lockProgress <= 0.01) {
          primaryTarget = null;
          isLocked = false;
        }
      }

      if (isLocked && !wasLocked) {
        audio.playSeekerPip(true);
      }
      wasLocked = isLocked;

      // 3. Update Active Fox-2 Missiles
      for (let i = missiles.length - 1; i >= 0; i--) {
        const m = missiles[i];
        if (!m.active) {
          m.fadeTimer -= dt;
          m.trail.decay();
          if (m.fadeTimer <= 0) {
            scene.remove(m.trail.line);
            m.trail.geo.dispose();
            m.trail.mat.dispose();
            missiles.splice(i, 1);
          }
          continue;
        }

        m.age += dt;
        if (m.target && m.target.alive) {
          // Lead-pursuit proportional homing
          const dist = m.mesh.position.distanceTo(m.target.mesh.position);
          const leadTime = Math.min(0.8, dist / m.speed);
          const interceptPt = m.target.mesh.position.clone()
            .addScaledVector(m.target.velocity, leadTime * 0.65);

          lookMat.lookAt(m.mesh.position, interceptPt, new THREE.Vector3(0, 1, 0));
          desiredQuat.setFromRotationMatrix(lookMat);
          m.mesh.quaternion.slerp(desiredQuat, Math.min(1.0, dt * 6.5));
        }

        const mFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(m.mesh.quaternion);
        m.mesh.position.addScaledVector(mFwd, m.speed * dt);
        m.trail.push(m.mesh.position);

        // Check target proximity detonation
        let detonated = false;
        for (const d of drones) {
          if (!d.alive) continue;
          if (m.mesh.position.distanceTo(d.mesh.position) < 17.5) {
            d.alive = false;
            d.mesh.visible = false;
            d.respawnTimer = 5.5;
            score++;
            lastKillBanner = `🎯 SPLASH ${d.callsign} // 击毁敌靶机! (战果 ${score})`;
            killBannerTimer = 3.2;
            spawnExplosion(d.mesh.position, aircraftRig.position);
            detonated = true;
            break;
          }
        }

        // Terrain / sea impact or timeout
        const gnd = Math.max(0, getTerrainHeight(m.mesh.position.x, m.mesh.position.z));
        if (!detonated && (m.mesh.position.y <= gnd || m.age >= m.maxAge)) {
          if (m.mesh.position.y <= gnd) {
            spawnExplosion(m.mesh.position, aircraftRig.position);
          }
          detonated = true;
        }

        if (detonated) {
          m.active = false;
          scene.remove(m.mesh);
        }
      }

      // 4. Process Flare Salvo & Active Flares
      if (flareSalvoRemaining > 0) {
        flareSalvoCooldown -= dt;
        if (flareSalvoCooldown <= 0) {
          spawnFlarePair(aircraftRig, flightSpeed);
          flareSalvoRemaining--;
          flareSalvoCooldown = 0.13;
        }
      }

      for (let i = flares.length - 1; i >= 0; i--) {
        const f = flares[i];
        f.age += dt;
        // Aerodynamic drag + gravity fall
        f.vel.multiplyScalar(Math.max(0.5, 1.0 - dt * 0.95));
        f.vel.y -= 15.5 * dt;
        f.sprite.position.addScaledVector(f.vel, dt);
        f.trail.push(f.sprite.position);

        const life = 1.0 - f.age / f.maxAge;
        f.sprite.material.opacity = Math.max(0, life);
        f.sprite.scale.setScalar(Math.max(0.5, 4.6 * life));

        if (f.age >= f.maxAge) {
          scene.remove(f.sprite);
          f.sprite.material.dispose();
          scene.remove(f.trail.line);
          f.trail.geo.dispose();
          f.trail.mat.dispose();
          flares.splice(i, 1);
        }
      }

      // 5. Animate Mid-Air Fireball Explosions
      for (let i = explosions.length - 1; i >= 0; i--) {
        const ex = explosions[i];
        ex.age += dt;
        const t = ex.age / ex.duration;
        if (t >= 1.0) {
          scene.remove(ex.fireball, ex.shockRing, ex.flashLight, ex.sparks);
          ex.fireballMat.dispose();
          ex.shockMat.dispose();
          ex.sparkGeo.dispose();
          ex.sparkMat.dispose();
          explosions.splice(i, 1);
          continue;
        }

        const radius = 5.0 + Math.pow(t, 0.45) * 34.0;
        ex.fireball.scale.setScalar(radius);
        ex.fireballMat.opacity = Math.pow(1.0 - t, 1.6) * 0.9;

        ex.shockRing.scale.setScalar(6.0 + t * 72.0);
        ex.shockMat.opacity = Math.pow(1.0 - t, 1.8) * 0.85;
        ex.flashLight.intensity = 18 * Math.pow(1.0 - t, 2.4);

        const sArr = ex.sparkGeo.attributes.position.array;
        for (let s = 0; s < ex.sparkVel.length; s++) {
          ex.sparkVel[s].y -= 22 * dt;
          sArr[s * 3] += ex.sparkVel[s].x * dt;
          sArr[s * 3 + 1] += ex.sparkVel[s].y * dt;
          sArr[s * 3 + 2] += ex.sparkVel[s].z * dt;
        }
        ex.sparkGeo.attributes.position.needsUpdate = true;
        ex.sparkMat.opacity = 1.0 - t;
      }
    }
  };
}
