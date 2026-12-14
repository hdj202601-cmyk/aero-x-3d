/**
 * Procedural Web Audio API Synthesizer for Flight Propulsion, Sonic Boom, Avionics & Combat
 * Zero external audio files required — pure real-time DSP synthesis.
 */
export function createFlightAudio() {
  let ctx = null;
  let muted = false;
  let initialized = false;

  // Continuous nodes
  let masterGain = null;
  let engineOscLow = null;
  let engineOscHigh = null;
  let engineFilter = null;
  let engineGain = null;
  let whineGain = null;

  let propLfo = null;
  let propLfoGain = null;

  let windFilter = null;
  let windGain = null;
  let rumbleFilter = null;
  let rumbleGain = null;
  let noiseBuffer = null;

  let seekTimer = 0;

  function createNoiseBuffer(context, durationSec = 3.0) {
    const sampleRate = context.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = context.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Warm pink-ish noise blend for realistic jet thrust & wind roar
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 0.65;
    }
    return buffer;
  }

  function init() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended' && !muted) {
        ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    initialized = true;
    noiseBuffer = createNoiseBuffer(ctx, 3.0);

    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0.0 : 0.42;
    masterGain.connect(ctx.destination);

    // 1. Core Turbine / Piston Oscillator Chain
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 320;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0.08;

    engineOscLow = ctx.createOscillator();
    engineOscLow.type = 'sawtooth';
    engineOscLow.frequency.value = 68;

    // Propeller chop AM modulator
    propLfo = ctx.createOscillator();
    propLfo.type = 'sine';
    propLfo.frequency.value = 24;
    propLfoGain = ctx.createGain();
    propLfoGain.gain.value = 0.0; // active in prop mode
    propLfo.connect(propLfoGain);
    propLfoGain.connect(engineGain.gain);

    engineOscLow.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(masterGain);

    // 2. High Compressor Turbine Whine (Jet mode)
    engineOscHigh = ctx.createOscillator();
    engineOscHigh.type = 'sine';
    engineOscHigh.frequency.value = 620;
    whineGain = ctx.createGain();
    whineGain.gain.value = 0.015;
    engineOscHigh.connect(whineGain);
    whineGain.connect(masterGain);

    // 3. Jet Exhaust Rumble Loop
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = noiseBuffer;
    rumbleSrc.loop = true;
    rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 260;
    rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.14;
    rumbleSrc.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(masterGain);

    // 4. Aerodynamic Cockpit Wind Rush Loop
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;
    windSrc.loopStart = 0.3;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 780;
    windFilter.Q.value = 0.85;
    windGain = ctx.createGain();
    windGain.gain.value = 0.05;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);

    engineOscLow.start();
    engineOscHigh.start();
    propLfo.start();
    rumbleSrc.start();
    windSrc.start();
  }

  function canPlay() {
    return initialized && ctx && !muted && ctx.state === 'running';
  }

  return {
    unlock() {
      init();
      if (ctx && ctx.state === 'suspended' && !muted) {
        ctx.resume().catch(() => {});
      }
    },

    toggleMute() {
      if (!initialized) init();
      muted = !muted;
      if (ctx && masterGain) {
        if (!muted && ctx.state === 'suspended') ctx.resume().catch(() => {});
        masterGain.gain.setTargetAtTime(muted ? 0.0 : 0.42, ctx.currentTime, 0.05);
      }
      return !muted;
    },

    isEnabled() {
      return !muted;
    },

    update(dt, aircraftType, state) {
      if (!canPlay()) return;
      const now = ctx.currentTime;
      const { throttle, boost, speed, gForce, airbrake, lockProgress, isLocked } = state;
      const pwr = boost ? 1.38 : throttle;

      if(aircraftType==='racer'){
        const load=Math.min(1.25,pwr+.00076*speed);
        engineOscLow.frequency.setTargetAtTime(59+load*62,now,.17);
        engineFilter.frequency.setTargetAtTime(234+load*385,now,.12);
        engineGain.gain.setTargetAtTime(.048+load*.044,now,.11);
        propLfo.frequency.setTargetAtTime(19+load*31,now,.15);
        propLfoGain.gain.setTargetAtTime(.032,now,.1);
        engineOscHigh.frequency.setTargetAtTime(388+load*393,now,.21);
        whineGain.gain.setTargetAtTime(.005+load*.007,now,.15);
        rumbleFilter.frequency.setTargetAtTime(170+load*100,now,.1);
        rumbleGain.gain.setTargetAtTime(.072+load*.042,now,.12);
      }else if (aircraftType === 'prop') {
        // Aerobatic Turboprop / Radial chop
        engineOscLow.frequency.setTargetAtTime(44 + pwr * 54, now, 0.08);
        engineFilter.frequency.setTargetAtTime(340 + pwr * 420, now, 0.08);
        engineGain.gain.setTargetAtTime(0.09 + pwr * 0.07, now, 0.08);

        propLfo.frequency.setTargetAtTime(18 + pwr * 24, now, 0.06);
        propLfoGain.gain.setTargetAtTime(0.055, now, 0.06);
        whineGain.gain.setTargetAtTime(0.002, now, 0.06);

        rumbleFilter.frequency.setTargetAtTime(160 + pwr * 180, now, 0.08);
        rumbleGain.gain.setTargetAtTime(0.06 + pwr * 0.08, now, 0.08);
      } else if (aircraftType === 'hypersonic') {
        // 6th-Gen Scramjet Plasma Pulse Hum
        engineOscLow.frequency.setTargetAtTime(78 + pwr * 105, now, 0.07);
        engineFilter.frequency.setTargetAtTime(360 + pwr * 820, now, 0.07);
        engineGain.gain.setTargetAtTime(0.065 + pwr * 0.075, now, 0.07);
        propLfoGain.gain.setTargetAtTime(0.0, now, 0.05);

        engineOscHigh.frequency.setTargetAtTime(760 + pwr * 1120, now, 0.07);
        whineGain.gain.setTargetAtTime(0.018 + pwr * 0.02, now, 0.07);

        rumbleFilter.frequency.setTargetAtTime(boost ? 820 : 240 + throttle * 310, now, 0.07);
        rumbleGain.gain.setTargetAtTime(boost ? 0.45 : 0.1 + throttle * 0.16, now, 0.07);
      } else if (aircraftType === 'airliner') {
        // Smooth 4-Engine High-Bypass Widebody Fan Hum
        engineOscLow.frequency.setTargetAtTime(50 + pwr * 48, now, 0.1);
        engineFilter.frequency.setTargetAtTime(210 + pwr * 360, now, 0.1);
        engineGain.gain.setTargetAtTime(0.06 + pwr * 0.045, now, 0.1);
        propLfoGain.gain.setTargetAtTime(0.0, now, 0.05);

        engineOscHigh.frequency.setTargetAtTime(430 + pwr * 520, now, 0.1);
        whineGain.gain.setTargetAtTime(0.016 + throttle * 0.014, now, 0.1);

        rumbleFilter.frequency.setTargetAtTime(170 + pwr * 190, now, 0.1);
        rumbleGain.gain.setTargetAtTime(0.09 + pwr * 0.14, now, 0.1);
      } else {
        // Stealth Fighter & Swing-Wing Naval Twin Turbofan
        engineOscLow.frequency.setTargetAtTime(58 + pwr * 72, now, 0.08);
        engineFilter.frequency.setTargetAtTime(220 + pwr * 580, now, 0.08);
        engineGain.gain.setTargetAtTime(0.055 + pwr * 0.06, now, 0.08);
        propLfoGain.gain.setTargetAtTime(0.0, now, 0.05);

        engineOscHigh.frequency.setTargetAtTime(540 + pwr * 780, now, 0.08);
        whineGain.gain.setTargetAtTime(0.012 + throttle * 0.016, now, 0.08);

        rumbleFilter.frequency.setTargetAtTime(boost ? 680 : 180 + throttle * 240, now, 0.07);
        rumbleGain.gain.setTargetAtTime(boost ? 0.42 : 0.08 + throttle * 0.14, now, 0.07);
      }

      // Airflow rush + High-G buffet + Speedbrake aerodynamic drag roar
      const speedNorm = Math.min(1.8, speed / 180);
      const gBuffet = Math.max(0, (gForce - 1.5) * 0.03) + (airbrake ? 0.08 : 0);
      windFilter.frequency.setTargetAtTime(420 + speedNorm * 720 + (airbrake ? 320 : 0), now, 0.08);
      windGain.gain.setTargetAtTime(0.02 + speedNorm * 0.065 + gBuffet, now, 0.08);

      if (lockProgress > 0.12 && !isLocked) {
        seekTimer -= dt;
        if (seekTimer <= 0) {
          this.playSeekerPip(false);
          seekTimer = Math.max(0.09, 0.28 - lockProgress * 0.18);
        }
      }
    },

    playCannonRound() {
      if (!canPlay()) return;
      const now = ctx.currentTime;
      // M61 Vulcan 20mm rotary cannon bark
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.042);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.048);

      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 1350;
      flt.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.16, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      src.connect(flt);
      flt.connect(ng);
      ng.connect(masterGain);
      src.start(now, Math.random() * 1.5, 0.05);
    },

    playSeekerPip(locked = false) {
      if (!canPlay()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(locked ? 1480 : 980, now);
      if (locked) {
        osc.frequency.setValueAtTime(1760, now + 0.06);
      }
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(locked ? 0.09 : 0.04, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, now + (locked ? 0.22 : 0.055));
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + (locked ? 0.24 : 0.06));
    },

    playSonicBoom() {
      if (!canPlay()) return;
      const now = ctx.currentTime;

      // Sub-bass shockwave thump
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(24, now + 0.55);
      og.gain.setValueAtTime(0.55, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.connect(og);
      og.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.68);

      // Crackling shockwave burst
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1400, now);
      flt.frequency.exponentialRampToValueAtTime(140, now + 0.75);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.5, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
      src.connect(flt);
      flt.connect(ng);
      ng.connect(masterGain);
      src.start(now);
      src.stop(now + 0.85);
    },

    playMissileLaunch() {
      if (!canPlay()) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1650, now);
      flt.frequency.exponentialRampToValueAtTime(420, now + 0.75);
      flt.Q.value = 1.2;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.38, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.82);

      src.connect(flt);
      flt.connect(g);
      g.connect(masterGain);
      src.start(now);
      src.stop(now + 0.85);
    },

    playFlare() {
      if (!canPlay()) return;
      const now = ctx.currentTime;

      // Pyrotechnic cartridge pop
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.11);
      og.gain.setValueAtTime(0.22, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(og);
      og.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.13);

      // Magnesium flare sizzle
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'highpass';
      flt.frequency.value = 1800;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.14, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      src.connect(flt);
      flt.connect(ng);
      ng.connect(masterGain);
      src.start(now);
      src.stop(now + 0.3);
    },

    playExplosion(distance = 300) {
      if (!canPlay()) return;
      const now = ctx.currentTime;
      const atten = Math.max(0.12, Math.min(1.0, 450 / Math.max(80, distance)));

      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(20, now + 0.7);
      og.gain.setValueAtTime(0.6 * atten, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
      osc.connect(og);
      og.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.78);

      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(950, now);
      flt.frequency.exponentialRampToValueAtTime(110, now + 0.95);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.52 * atten, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
      src.connect(flt);
      flt.connect(ng);
      ng.connect(masterGain);
      src.start(now);
      src.stop(now + 1.05);
    },

    playCarrierTrap() {
      if (!canPlay()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.45);
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.52);
    },

    playThunder() {
      if (!canPlay()) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(620, now);
      flt.frequency.exponentialRampToValueAtTime(68, now + 1.85);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.48, now + 0.06);
      g.gain.setValueAtTime(0.32, now + 0.28);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.95);

      src.connect(flt);
      flt.connect(g);
      g.connect(masterGain);
      src.start(now);
      src.stop(now + 2.0);
    },

    playRwrWarning() {
      if (!canPlay()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1360, now);
      osc.frequency.setValueAtTime(920, now + 0.07);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  };
}
