// Eight short, original synthesized cues. Their time in seconds is measured at 1×.
(() => {
  'use strict';

  const duration = [0.27, 0.48, 0.37, 0.83, 0.25, 0.44, 0.56, 0.96];
  const contact = [0.095, 0.145, 0.22, 0.48, 0.15, 0.31, 0.08, 0.22];
  const active = new Set();
  const buffers = new Map();
  let context;
  let master;
  let volume = 0.48;
  const tau = Math.PI * 2;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  function unlock() {
    const Device = window.AudioContext || window.webkitAudioContext;
    if (!Device) return Promise.resolve(false);
    try {
      if (!context || context.state === 'closed') {
        context = new Device();
        master = context.createGain();
        master.gain.value = volume;
        master.connect(context.destination);
        buffers.clear();
      }
      if (context.state === 'running') return Promise.resolve(true);
      return context.resume().then(() => context.state === 'running').catch(() => false);
    } catch {
      return Promise.resolve(false);
    }
  }

  // A short attack and taper prevent discontinuities even at fast frequencies.
  function envelope(t, length, attack, decay) {
    if (t < 0 || t >= length) return 0;
    return Math.min(1, t / attack, (length - t) / 0.012) * Math.exp(-t / decay);
  }

  // Integrated linear frequency glide. The carrier remains phase continuous.
  function sweep(t, length, startHz, endHz) {
    return Math.sin(tau * (startHz * t + (endHz - startHz) * t * t / (2 * length)));
  }

  function synth(index, hit) {
    const key = index * 2 + Number(hit);
    if (buffers.has(key)) return buffers.get(key);
    const rate = context.sampleRate;
    const length = duration[index];
    const buffer = context.createBuffer(1, Math.ceil(rate * length), rate);
    const samples = buffer.getChannelData(0);
    const heavy = index % 2 === 1;
    const family = Math.floor(index / 2);
    let seed = 334 + index * 17;
    let bassNoise = 0;
    let midNoise = 0;
    const bassFilter = 1 - Math.exp(-tau * 210 / rate);
    const midFilter = 1 - Math.exp(-tau * 2400 / rate);
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      bassNoise += bassFilter * (noise - bassNoise);
      midNoise += midFilter * (noise - midNoise);
      const air = noise - midNoise;
      const after = t - contact[index];
      let value;
      if (family === 0) {
        // The swish survives a miss. The leather snap/sub thump requires contact.
        value = (midNoise - bassNoise) * envelope(t, contact[index], 0.05, 0.10) * 0.78;
        if (hit && after >= 0) {
          value += envelope(after, heavy ? 0.3 : 0.15, 0.002, heavy ? 0.085 : 0.036)
            * (sweep(after, 0.35, heavy ? 99 : 170, 43) * 0.8 + midNoise * 0.6);
          value += air * envelope(after, 0.06, 0.001, 0.015) * 0.48;
        }
      } else if (family === 1) {
        // Charged beam separates a rising overtone, a sustained ray and the impact.
        const charge = heavy ? 0.23 : 0.046;
        value = sweep(t, charge, heavy ? 240 : 610, 1280)
          * envelope(t, charge, charge * 0.7, charge * 3) * 0.33;
        const ray = t - charge;
        value += envelope(ray, heavy ? 0.49 : 0.21, 0.008, heavy ? 0.38 : 0.095)
          * (sweep(ray, 0.5, heavy ? 680 : 1080, 190) * 0.48
          + Math.sin(tau * 62 * ray) * midNoise * 0.3);
        if (hit) value += envelope(after, heavy ? 0.31 : 0.12, 0.003, heavy ? 0.10 : 0.04)
          * (sweep(after, 0.32, 240, 65) * 0.40 + midNoise * 0.8);
      } else if (family === 2) {
        // Light Vulcan has two sharp rounds; the heavy burst has four slower rounds.
        const interval = heavy ? 0.078 : 0.049;
        const shot = Math.floor(t / interval);
        const age = t - shot * interval;
        value = shot < (heavy ? 4 : 2)
          ? envelope(age, interval, 0.001, heavy ? 0.023 : 0.012)
            * (air * 0.7 + sweep(age, interval, heavy ? 206 : 390, 84) * 0.55)
          : 0;
        if (hit) value += envelope(after, 0.10, 0.001, 0.018) * (midNoise + 0.2 * sweep(after, 0.1, 730, 420));
      } else {
        // A blast is an action in itself. It plays once even when all squares are empty.
        value = envelope(t, heavy ? 0.17 : 0.06, 0.018, 0.19)
          * sweep(t, 0.18, heavy ? 180 : 500, 820) * 0.20;
        if (after >= 0) {
          const rumble = envelope(after, length - contact[index], 0.004, heavy ? 0.24 : 0.105);
          value += rumble * (bassNoise * 2.6 + sweep(after, length, heavy ? 85 : 148, 34) * 0.54);
          value += midNoise * envelope(after, 0.29, 0.0015, 0.072) * 1.65;
        }
      }
      samples[i] = Math.tanh(value * 1.25) * 0.78;
    }
    buffers.set(key, buffer);
    return buffer;
  }

  function play(index, { hit = true, speed = 1 } = {}) {
    if (!context || context.state === 'closed' || !Number.isInteger(index) || index < 0 || index >= duration.length) return;
    const source = context.createBufferSource();
    source.buffer = synth(index, Boolean(hit));
    source.playbackRate.value = clamp(Number.isFinite(speed) ? speed : 1, 0.25, 4);
    source.connect(master);
    active.add(source);
    source.onended = () => { active.delete(source); source.disconnect(); };
    source.start();
  }

  function stop() {
    for (const source of active) {
      source.stop();
      source.disconnect();
      source.onended = null;
    }
    active.clear();
  }

  function setVolume(level) {
    if (!Number.isFinite(level)) return;
    volume = clamp(level, 0, 1);
    if (master) master.gain.setTargetAtTime(volume, context.currentTime, 0.008);
  }

  window.SFX = Object.freeze({ unlock, play, stop, setVolume, contact: Object.freeze(contact) });
})();
