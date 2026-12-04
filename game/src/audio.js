// All sound is synthesised in code with WebAudio — no audio files, no network.
// Short bleeps and sweeps: a scan ping, a discovery chime, a harvest clunk, a
// low-fuel alarm and a soft thrust hum that follows the engine.

/** Create the sound engine; call unlock() from a user gesture before playing. */
export function createAudio() {
  let ctx = null;
  let master = null;
  let thrustNodes = null;
  const audio = {
    enabled: true,
    /** Build the AudioContext on first user gesture (browsers require one). */
    unlock() {
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume();
        return;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.35;
        master.connect(ctx.destination);
      } catch {
        ctx = null;
      }
    },
    /** Start the engine hum while thrusting; stopThrust() ends it. */
    startThrust() {
      if (!ctx || thrustNodes) return;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 52;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = ctx.createGain();
      gain.gain.value = 0.0;
      gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.15);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start();
      thrustNodes = { osc, gain };
    },
    stopThrust() {
      if (!ctx || !thrustNodes) return;
      const { osc, gain } = thrustNodes;
      thrustNodes = null;
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.12);
      osc.stop(ctx.currentTime + 0.15);
    },
    /** A short two-note ping when a scan channel starts. */
    scanPing() {
      blip(ctx, master, 880, 0.12, 'sine', 0.18);
      setTimeout(() => blip(ctx, master, 1320, 0.16, 'sine', 0.18), 90);
    },
    /** A rising three-note chime when a discovery lands. */
    discovery() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        setTimeout(() => blip(ctx, master, freq, 0.28, 'triangle', 0.22), i * 110);
      });
    },
    /** A low clunk when a harvest finishes. */
    harvest() {
      blip(ctx, master, 180, 0.14, 'square', 0.16);
      setTimeout(() => blip(ctx, master, 120, 0.2, 'square', 0.14), 80);
    },
    /** A soft dock clunk. */
    dock() {
      blip(ctx, master, 240, 0.1, 'sine', 0.18);
      setTimeout(() => blip(ctx, master, 360, 0.18, 'sine', 0.18), 120);
    },
    /** A dull thud on an asteroid hit. */
    hit() {
      blip(ctx, master, 90, 0.22, 'sawtooth', 0.25);
    },
    /** Two short alarm notes when fuel runs low. */
    alarm() {
      blip(ctx, master, 660, 0.09, 'square', 0.12);
      setTimeout(() => blip(ctx, master, 660, 0.09, 'square', 0.12), 140);
    },
    /** A warm major chord when the mission completes. */
    win() {
      [392, 494, 587, 784].forEach((freq, i) => {
        setTimeout(() => blip(ctx, master, freq, 0.5, 'triangle', 0.2), i * 130);
      });
    },
    /** A low falling tone when the mission is lost. */
    lose() {
      blip(ctx, master, 220, 0.5, 'sawtooth', 0.16);
      setTimeout(() => blip(ctx, master, 147, 0.7, 'sawtooth', 0.16), 200);
    },
  };
  return audio;
}

/** One oscillator note: frequency, seconds, wave shape, peak gain. */
function blip(ctx, master, freq, seconds, type, gainValue) {
  if (!ctx || !master) return;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainValue, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
  osc.connect(gain);
  gain.connect(master);
  osc.start();
  osc.stop(ctx.currentTime + seconds + 0.05);
}
