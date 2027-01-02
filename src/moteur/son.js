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
  calmer() { this.vent(0); this.bourdon(0); this.rumeur(0); }
  // rumeur de la rue : un grondement sourd et continu, de 0 à 1
  rumeur(k) {
    if (!this.a) return; const a = this.a;
    if (!this.rue) { const v = a.createBufferSource(), f = a.createBiquadFilter(), g = this.rue = a.createGain(); v.buffer = this.b; v.loop = true; v.playbackRate.value = .6; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0; v.connect(f).connect(g).connect(this.s); v.start(); }
    this.rue.gain.setTargetAtTime(k * .09, a.currentTime, .6);
  }
  // note courte et glissée : f0 vers f1 en d secondes, après r secondes
  note(f0, f1, d, vol, r = 0, type = 'sine') { if (!this.a) return; const a = this.a, t = a.currentTime + r, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, d / 3)); g.gain.setValueAtTime(vol, t + d * .6); g.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(g).connect(this.s); o.start(t); o.stop(t + d + .02); }
  oiseau(k = 1) { const f = 2600 + Math.random() * 1400, n = 2 + Math.random() * 4 | 0; for (let i = 0; i < n; i++) this.note(f * (1 + Math.random() * .2), f * (1.15 + Math.random() * .3), .07 + Math.random() * .05, .035 * k, i * .13); }
  envol() { for (let i = 0; i < 9; i++) setTimeout(() => this.bruit(.05, 1500, 600, .13 * (1 - i / 10)), i * 55 + Math.random() * 25); }
  klaxon(k = 1) { for (const r of [0, .22]) for (const f of [415, 523]) this.note(f * k, f * k, r ? .32 : .14, .05, r, 'square'); }
  miaule() { this.note(620, 980, .16, .06, 0, 'triangle'); this.note(980, 520, .34, .06, .15, 'triangle'); }
  bruit(dur, freq, fin, vol, type = 'bandpass') { if (!this.a) return; const a = this.a, t = a.currentTime, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.b; f.type = type; f.Q.value = 1.2; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(fin, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(this.s); s.start(t, Math.random()); s.stop(t + dur); }
  fil(k) { this.bruit(.16, 1400 * k, 5200 * k, .32); }
  souffle(k) { this.bruit(.5, 300, 1100, .35 * k); }
  impact(k) { this.bruit(.3, 240, 50, .3 + k * .8, 'lowpass'); }
  pas(k) { this.bruit(.07, 700, 260, .05 + k * .09, 'lowpass'); }
  aie() { if (!this.a) return; const a = this.a, t = a.currentTime, o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(760, t + .09); o.frequency.exponentialRampToValueAtTime(260, t + .42); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + .45); o.connect(g).connect(this.s); o.start(t); o.stop(t + .5); }
  // cri de boss ; k : hauteur de la voix
  rugir(k = 1) { if (!this.a) return; const a = this.a, t = a.currentTime, g = a.createGain(), f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900 * k, t); f.frequency.exponentialRampToValueAtTime(260 * k, t + 1.1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + .08); g.gain.exponentialRampToValueAtTime(.001, t + 1.2); f.connect(g).connect(this.s); for (const r of [1, 1.06, .51]) { const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95 * k * r, t); o.frequency.linearRampToValueAtTime(150 * k * r, t + .2); o.frequency.exponentialRampToValueAtTime(48 * k * r, t + 1.15); o.connect(f); o.start(t); o.stop(t + 1.25); } this.bruit(.9, 500 * k, 90, .5, 'lowpass'); }
  zap(k = 1) { if (!this.a) return; const a = this.a, t = a.currentTime, o = a.createOscillator(), g = a.createGain(); o.type = 'square'; o.frequency.setValueAtTime(1500, t); for (let i = 1; i < 9; i++) o.frequency.setValueAtTime(200 + Math.random() * 1700, t + i * .022); g.gain.setValueAtTime(.1 * k, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); o.connect(g).connect(this.s); o.start(t); o.stop(t + .24); this.bruit(.2, 4200, 900, .22 * k); }
  coup(k = 1) { this.bruit(.16, 900, 120, .35 + k * .6, 'lowpass'); }
  transformation() { this.bruit(.5, 500, 3600, .3); [392, 523, 784].forEach((f, i) => { if (!this.a) return; const a = this.a, t = a.currentTime + i * .06, o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.14, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .4); o.connect(g).connect(this.s); o.start(t); o.stop(t + .45); }); }
  bang() { this.bruit(1.1, 180, 32, 1.6, 'lowpass'); this.bruit(.25, 1600, 300, .5); }
  teleport() { this.bruit(.35, 300, 4200, .35); this.bruit(.5, 3200, 200, .25); }
  piqure() { this.bruit(.09, 2600, 700, .3); this.bruit(.35, 420, 1500, .3); }
  // Vrai moustique : battement d'ailes vers 480 à 720 Hz, riche en harmoniques, qui tremble, glisse et tourne d'une oreille à l'autre.
  // k : allure de 0 à 1, 0 pour couper. nuee : plusieurs insectes désaccordés.
  bourdon(k, nuee = false) {
    if (!this.a) return; const a = this.a, t = a.currentTime;
    if (!this.ailes) {
      if (!k) return; const f = a.createBiquadFilter(), p = a.createBiquadFilter(), g = a.createGain(), pan = a.createStereoPanner?.() ?? a.createGain(); f.type = 'highpass'; f.frequency.value = 380; p.type = 'peaking'; p.frequency.value = 2400; p.Q.value = .9; p.gain.value = 9; g.gain.value = 0; f.connect(p).connect(g).connect(pan).connect(this.s);
      const voix = [1, 1.012, 1.19, .87].map((r, i) => { const o = a.createOscillator(), v = a.createGain(); o.type = 'sawtooth'; v.gain.value = i < 2 ? .5 : 0; o.connect(v).connect(f); o.start(); return { o, v, r }; });
      const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = 27; lg.gain.value = 11; l.connect(lg); for (const v of voix) lg.connect(v.o.frequency); l.start(); this.ailes = { g, pan, voix, b: 0 };      // tremblement rapide
    }
    const A = this.ailes, h = Math.sin(t * 1.7) + Math.sin(t * 2.9 + 1) * .7 + Math.sin(t * 6.3) * .3; if (Math.random() < .012) A.b = Math.random() * 130 - 50; A.b *= .985;      // petites embardées
    for (const { o, v, r } of A.voix) o.frequency.setTargetAtTime((500 + k * 170 + h * 24 + A.b) * r, t, .035); A.voix[2].v.gain.setTargetAtTime(nuee ? .4 : 0, t, .1); A.voix[3].v.gain.setTargetAtTime(nuee ? .4 : 0, t, .1);
    A.g.gain.setTargetAtTime(k ? .2 * (.72 + .28 * Math.sin(t * 2.3)) : 0, t, .06); A.pan.pan?.setTargetAtTime(Math.sin(t * .9) * .75, t, .1);
  }
  lumignon() { if (!this.a) return; [659, 988, 1319].forEach((f, i) => { const a = this.a, t = a.currentTime + i * .09, o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.2, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .9); o.connect(g).connect(this.s); o.start(t); o.stop(t + 1); }); }
}
