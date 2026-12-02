// ===== الأصوات: كلها مصنوعة بالكود =====
(function (G) {
  let ac = null, master, crowd, nb, muted = localStorage.getItem('tiran_mute') === '1';
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ac.destination);
    nb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
    const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // الجمهور
    const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = 0.6;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 0.6;
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 0.23; lg.gain.value = 170; l.connect(lg).connect(f.frequency); l.start();
    crowd = ac.createGain(); crowd.gain.value = 0; s.connect(f).connect(crowd).connect(master); s.start();
  }
  function noise(t, dur, type, freq, q, g, f2) {
    const s = ac.createBufferSource(); s.buffer = nb; const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur); f.Q.value = q;
    const a = ac.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(a).connect(master); s.start(t, Math.random() * 2); s.stop(t + dur);
  }
  function tone(t, dur, type, f1, f2, g) {
    const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(a).connect(master); o.start(t); o.stop(t + dur);
  }
  function whistle(t, dur) {
    const o = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), a = ac.createGain(); o.type = 'square'; o.frequency.value = 2350; m.frequency.value = 34; mg.gain.value = 190; m.connect(mg).connect(o.frequency);
    a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(0.07, t + 0.02); a.gain.setValueAtTime(0.07, t + dur - 0.04); a.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(a).connect(master); o.start(t); m.start(t); o.stop(t + dur); m.stop(t + dur);
  }
  const S = {
    kick(t) { tone(t, 0.11, 'sine', 190, 60, 0.45); noise(t, 0.05, 'lowpass', 1800, 0.5, 0.2); },
    shot(t, e) { const c = e.c || 0.5; tone(t, 0.17, 'sine', 170, 42, 0.6 + c * 0.35); noise(t, 0.09, 'lowpass', 2600, 0.5, 0.35); noise(t + 0.02, 0.35, 'bandpass', 900, 1, 0.07 * c, 300); },
    trap(t) { tone(t, 0.06, 'sine', 150, 80, 0.18); },
    wall(t, e) { tone(t, 0.12, 'triangle', 120, 55, Math.min(0.5, (e.v || 200) / 1500)); noise(t, 0.12, 'lowpass', 700, 0.7, 0.14); },
    block(t) { tone(t, 0.1, 'sine', 130, 60, 0.4); },
    post(t) { for (const f of [820, 1370, 2210]) tone(t, 0.55, 'sine', f, f * 0.995, 0.14); S.ooh(t); },
    slide(t) { noise(t, 0.4, 'bandpass', 1500, 0.7, 0.14, 500); },
    tackle(t) { tone(t, 0.08, 'triangle', 160, 70, 0.35); noise(t, 0.08, 'lowpass', 1500, 0.5, 0.18); },
    save(t) { tone(t, 0.09, 'sine', 210, 90, 0.4); noise(t, 0.07, 'bandpass', 1100, 1, 0.3); S.ooh(t); },
    ooh(t) { bump(t, 0.17, 1.2); },
    whistle(t) { whistle(t, 0.4); },
    end(t) { whistle(t, 0.3); whistle(t + 0.4, 0.3); whistle(t + 0.8, 0.8); bump(t, 0.25, 4); },
    gold(t) { whistle(t, 0.2); whistle(t + 0.3, 0.5); },
    goal(t) { whistle(t + 0.12, 0.6); noise(t, 0.3, 'bandpass', 2400, 0.8, 0.16, 900); bump(t, 0.42, 4.5); for (let i = 0; i < 5; i++) for (const f of [233, 311]) tone(t + 0.5 + i * 0.24, 0.2, 'sawtooth', f, f * 0.98, 0.045); },
    tick(t) { tone(t, 0.09, 'square', 660, 655, 0.07); },
    ui(t) { tone(t, 0.06, 'triangle', 520, 700, 0.14); },
    call(t) { tone(t, 0.09, 'triangle', 620, 880, 0.12); },
    switch(t) { tone(t, 0.05, 'triangle', 900, 1100, 0.07); }
  };
  let base = 0;
  function bump(t, g, d) { crowd.gain.cancelScheduledValues(t); crowd.gain.setTargetAtTime(g, t, 0.1); crowd.gain.setTargetAtTime(base, t + d * 0.4, d * 0.35); }
  G.Sound = {
    init, play(k, e) { if (ac && !muted && !document.hidden && S[k]) S[k](ac.currentTime + 0.005, e || {}); },
    ambience(v) { if (!ac || base === v) return; base = v; crowd.gain.setTargetAtTime(v, ac.currentTime, 0.8); },
    get muted() { return muted; }, toggle() { muted = !muted; localStorage.setItem('tiran_mute', muted ? '1' : '0'); if (master) master.gain.value = muted ? 0 : 0.8; return muted; }
  };
  for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, init, { passive: true });
})(window);
