// Synthesised sound: no audio files, everything is WebAudio oscillators.
// The engine hum follows thrust; the rest are short one-shot blips.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let padOsc = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // A low ambient pad that starts on the first user gesture.
      padOsc = ctx.createOscillator();
      padOsc.type = 'sine';
      padOsc.frequency.value = 55;
      const padGain = ctx.createGain();
      padGain.gain.value = 0.035;
      padOsc.connect(padGain);
      padGain.connect(master);
      padOsc.start();
      // The engine hum, silent until thrust.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 62;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    resume() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
      if (engineGain && muted) engineGain.gain.value = 0;
    },
    isMuted() {
      return muted;
    },
    setEngine(level) {
      if (!ensure() || muted) return;
      try {
        engineGain.gain.setTargetAtTime(level * 0.06, ctx.currentTime, 0.08);
        engineOsc.frequency.setTargetAtTime(62 + level * 40, ctx.currentTime, 0.1);
      } catch {
        // Ignore.
      }
    },
    scanTick() {
      tone(880, 0.07, 'sine', 0.12);
    },
    scanDone() {
      tone(523, 0.12, 'sine', 0.16);
      setTimeout(() => tone(784, 0.2, 'sine', 0.16), 110);
      setTimeout(() => tone(1047, 0.28, 'sine', 0.14), 230);
    },
    thud() {
      tone(90, 0.18, 'triangle', 0.3, 45);
    },
    alarm() {
      tone(440, 0.16, 'square', 0.1, 660);
      setTimeout(() => tone(440, 0.16, 'square', 0.1, 660), 200);
    },
    sell() {
      tone(1319, 0.1, 'sine', 0.14);
      setTimeout(() => tone(1760, 0.16, 'sine', 0.12), 90);
    },
    complete() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.15), i * 130));
    },
  };
}
