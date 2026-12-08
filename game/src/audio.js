// Small synthesised sounds, WebAudio only, no files and no network: a kick thump, a whistle
// and a short goal cheer. Everything is guarded: with no user gesture yet, or in a headless
// browser, creating audio must never break the game.
export function createAudio() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, when = 0) {
    const ac = ensure();
    if (ac === null) return;
    try {
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(gain, ac.currentTime + when);
      amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + dur);
      osc.connect(amp);
      amp.connect(ac.destination);
      osc.start(ac.currentTime + when);
      osc.stop(ac.currentTime + when + dur + 0.02);
    } catch {
      // Sound is garnish: a failure here never stops the match.
    }
  }

  return {
    unlock() {
      const ac = ensure();
      if (ac !== null && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    kick() {
      tone(140, 0.09, 'sine', 0.25);
    },
    whistle(long) {
      tone(2350, long ? 0.7 : 0.25, 'square', 0.08);
      if (long) tone(2350, 0.5, 'square', 0.08, 0.55);
    },
    goal() {
      tone(523, 0.14, 'triangle', 0.2);
      tone(659, 0.14, 'triangle', 0.2, 0.12);
      tone(784, 0.3, 'triangle', 0.22, 0.24);
    },
  };
}
