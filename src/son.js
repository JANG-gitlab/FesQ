let ctx = null;
let sortie = null;
let bourdon = null;
let zap = null;
let voulu = true;

function creer() {
  ctx = new AudioContext();
  const compresseur = ctx.createDynamicsCompressor();
  compresseur.threshold.value = -18;
  compresseur.ratio.value = 4;
  sortie = ctx.createGain();
  sortie.gain.value = 0.9;
  sortie.connect(compresseur).connect(ctx.destination);

  bourdon = ctx.createGain();
  bourdon.gain.value = 0;
  const grave = ctx.createOscillator();
  const quinte = ctx.createOscillator();
  grave.frequency.value = 41.2;
  quinte.frequency.value = 61.9;
  const passeBas = ctx.createBiquadFilter();
  passeBas.type = 'lowpass';
  passeBas.frequency.value = 140;
  grave.connect(passeBas);
  quinte.connect(passeBas);
  passeBas.connect(bourdon).connect(sortie);
  grave.start();
  quinte.start();

  fetch(new URL('sons/decharge.mp3', document.baseURI))
    .then((r) => r.arrayBuffer())
    .then((d) => ctx.decodeAudioData(d))
    .then((b) => { zap = b; });
}

function tamponBruit(duree) {
  const t = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duree), ctx.sampleRate);
  const d = t.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return t;
}

function pret() {
  return ctx && voulu && ctx.state === 'running';
}

function gain(debut, attaque, duree, volume) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, debut);
  g.gain.exponentialRampToValueAtTime(volume, debut + attaque);
  g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  g.connect(sortie);
  return g;
}

function osc(type, frequence, debut, duree, volume, vers = null) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(frequence, debut);
  if (vers) o.frequency.exponentialRampToValueAtTime(vers, debut + duree);
  o.connect(gain(debut, 0.004, duree, volume));
  o.start(debut);
  o.stop(debut + duree + 0.02);
}

function bruit(debut, duree, volume, { type = 'highpass', frequence = 4000, q = 0.7 } = {}) {
  const s = ctx.createBufferSource();
  s.buffer = tamponBruit(duree);
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequence;
  f.Q.value = q;
  s.connect(f).connect(gain(debut, 0.002, duree, volume));
  s.start(debut);
}

function jouer(tampon, debut, volume, vitesse, duree = tampon.duration) {
  const s = ctx.createBufferSource();
  s.buffer = tampon;
  s.playbackRate.value = vitesse;
  const g = ctx.createGain();
  g.gain.setValueAtTime(volume, debut);
  g.gain.setTargetAtTime(0, debut + duree * 0.6, duree * 0.15);
  s.connect(g).connect(sortie);
  s.start(debut);
  s.stop(debut + duree + 0.3);
}

export const son = {
  get actif() {
    return voulu;
  },

  deverrouiller() {
    if (!ctx) creer();
    if (voulu && ctx.state !== 'running') ctx.resume();
    bourdon.gain.setTargetAtTime(voulu ? 0.05 : 0, ctx.currentTime, 0.6);
  },

  basculer() {
    voulu = !voulu;
    if (!ctx) return voulu;
    if (voulu) ctx.resume();
    bourdon.gain.setTargetAtTime(voulu ? 0.05 : 0, ctx.currentTime, 0.2);
    return voulu;
  },

  impact() {
    if (!pret()) return;
    const t = ctx.currentTime;
    osc('sine', 72, t, 0.7, 0.5, 28);
    bruit(t, 0.35, 0.06, { type: 'lowpass', frequence: 400 });
    osc('square', 1975, t + 0.05, 0.03, 0.015);
  },

  donnees() {
    if (!pret()) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      osc('square', 1200 + Math.floor(Math.random() * 8) * 350, t + i * 0.018, 0.016, 0.012);
    }
  },

  sonar() {
    if (!pret()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(1180, t);
    const g = gain(t, 0.003, 1.4, 0.12);
    const retard = ctx.createDelay();
    retard.delayTime.value = 0.21;
    const retour = ctx.createGain();
    retour.gain.value = 0.35;
    o.connect(g);
    g.connect(retard).connect(retour).connect(retard);
    retour.connect(sortie);
    o.start(t);
    o.stop(t + 1.5);
  },

  refus() {
    if (!pret()) return;
    const t = ctx.currentTime;
    osc('square', 155, t, 0.09, 0.07);
    osc('square', 164, t, 0.09, 0.07);
    osc('square', 155, t + 0.12, 0.16, 0.07);
    bruit(t, 0.05, 0.05, { frequence: 6000 });
  },

  verrou() {
    if (!pret()) return;
    const t = ctx.currentTime;
    bruit(t, 0.01, 0.2, { frequence: 3000 });
    osc('square', 880, t + 0.02, 0.05, 0.035);
    osc('square', 1320, t + 0.08, 0.08, 0.035);
  },

  crepiter(k) {
    if (!pret()) return;
    bruit(ctx.currentTime, 0.004 + Math.random() * 0.01, 0.05 * k * Math.random(), { type: 'bandpass', frequence: 900 + Math.random() * 3500, q: 4 });
  },

  decharge() {
    if (!pret() || !zap) return;
    jouer(zap, ctx.currentTime, 0.22, 1.2 + Math.random() * 0.3, 0.45);
  },

  // Relâchement de l'étoile chargée : le zap complet, plus grave quand la charge est pleine, sur un coup sourd.
  liberation(k) {
    if (!pret() || !zap) return;
    const t = ctx.currentTime;
    const force = 0.5 + k * 0.5;
    jouer(zap, t, 0.9 * force, 1 - k * 0.12);
    osc('sine', 96, t, 1.1, 0.5 * force, 24);
  },

  charge(k) {
    if (!pret()) return;
    bourdon.gain.setTargetAtTime(0.05 + k * 0.12, ctx.currentTime, 0.08);
  },

  survol() {
    if (!pret()) return;
    osc('square', 2637, ctx.currentTime, 0.012, 0.02);
  },
};

for (const evenement of ['pointerdown', 'keydown', 'touchstart']) {
  addEventListener(evenement, () => son.deverrouiller(), { passive: true });
}
