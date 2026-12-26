// Sons fabriqués à la volée : vent, fil, pas, chocs, lumignon.
export class Son {
  constructor() { this.volume = .7; }
  demarrer() {
    if (this.a) return void this.a.resume(); const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return;
    const a = this.a = new A(), n = a.sampleRate * 2, b = this.b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.s = a.createGain(); this.s.gain.value = this.volume; this.s.connect(a.destination);
    const v = a.createBufferSource(); v.buffer = b; v.loop = true; this.f = a.createBiquadFilter(); this.f.type = 'bandpass'; this.f.Q.value = .6; this.g = a.createGain(); this.g.gain.value = 0; v.connect(this.f).connect(this.g).connect(this.s); v.start();
  }
  regler(v) { this.volume = v; if (this.s) this.s.gain.value = v; }
  vent(v) { if (!this.a) return; const t = this.a.currentTime, k = Math.min(1, v / 45); this.g.gain.setTargetAtTime(k * k * .5 + .012, t, .15); this.f.frequency.setTargetAtTime(220 + k * 900, t, .2); }
  bruit(dur, freq, fin, vol, type = 'bandpass') { if (!this.a) return; const a = this.a, t = a.currentTime, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.b; f.type = type; f.Q.value = 1.2; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(fin, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(this.s); s.start(t, Math.random()); s.stop(t + dur); }
  fil(k) { this.bruit(.16, 1400 * k, 5200 * k, .32); }
  souffle(k) { this.bruit(.5, 300, 1100, .35 * k); }
  impact(k) { this.bruit(.3, 240, 50, .3 + k * .8, 'lowpass'); }
  pas(k) { this.bruit(.07, 700, 260, .05 + k * .09, 'lowpass'); }
  bang() { this.bruit(1.1, 180, 32, 1.6, 'lowpass'); this.bruit(.25, 1600, 300, .5); }
  teleport() { this.bruit(.35, 300, 4200, .35); this.bruit(.5, 3200, 200, .25); }
  piqure() { this.bruit(.09, 2600, 700, .3); this.bruit(.35, 420, 1500, .3); }
  // Bourdonnement d'ailes, k de 0 à 1.
  bourdon(k) {
    if (!this.a) return; const a = this.a, t = a.currentTime;
    if (!this.o) { if (!k) return; this.o = a.createOscillator(); this.o.type = 'sawtooth'; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; this.go = a.createGain(); this.go.gain.value = 0; this.o.connect(f).connect(this.go).connect(this.s); this.o.start(); }
    this.go.gain.setTargetAtTime(k ? .035 : 0, t, .08); this.o.frequency.setTargetAtTime(150 + k * 90 + Math.sin(t * 9) * 5, t, .05);
  }
  lumignon() { if (!this.a) return; [659, 988, 1319].forEach((f, i) => { const a = this.a, t = a.currentTime + i * .09, o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.2, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .9); o.connect(g).connect(this.s); o.start(t); o.stop(t + 1); }); }
}
