import { CanvasTexture, LinearFilter } from 'three';

const VIRAGE = 0.5;
const ECLAT = 0.14;
const DISPARITION = 0.8;
const RELEVE = 2.6;
const QUEUE = 1.22;
const SEGMENTS = 30;

export function creerRequins() {
  const toile = document.createElement('canvas');
  const texture = new CanvasTexture(toile);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  const bancs = [];
  let taille = { l: 1, h: 1 };
  let prochain = 0;
  let sens = 1;

  function lacher(centre, t) {
    const m = Math.min(taille.l, taille.h);
    // On entre par le point du bord le plus éloigné des requins déjà là.
    const essais = Array.from({ length: 8 }, () => Math.random() * Math.PI * 2);
    const isolement = (angle) => Math.min(Infinity, ...bancs.map((r) => Math.hypot(r.x - centre.x - Math.cos(angle) * m, r.y - centre.y - Math.sin(angle) * m)));
    const a = essais.reduce((x, y) => (isolement(y) > isolement(x) ? y : x));
    const longueur = m * (0.42 + Math.random() * 0.18);
    const bord = Math.min(taille.l / 2 / Math.abs(Math.cos(a)), taille.h / 2 / Math.abs(Math.sin(a)));
    const loin = bord + longueur * 0.6;
    const requin = {
      x: centre.x + Math.cos(a) * loin,
      y: centre.y + Math.sin(a) * loin,
      cap: a + Math.PI - sens * 1.3,
      virage: 0,
      vitesse: longueur * 0.16,
      orbite: m * (0.46 + Math.random() * 0.12),
      longueur,
      phase: Math.random() * 10,
      foudroye: null,
      ne: t,
    };
    aligner(requin);
    bancs.push(requin);
  }

  // L'axe du corps est construit maillon par maillon depuis la tête : il se courbe dans le virage
  // et ondule vers la queue sans jamais changer de longueur.
  function aligner(r) {
    const flexion = Math.max(-1.1, Math.min(1.1, (r.virage / Math.max(r.vitesse, 1)) * r.longueur));
    const pas = (r.longueur * QUEUE) / SEGMENTS;
    let x = r.x;
    let y = r.y;
    r.axe = [[x, y]];
    for (let i = 1; i <= SEGMENTS; i++) {
      const u = ((i - 0.5) / SEGMENTS) * QUEUE;
      const angle = r.cap - flexion * u + Math.sin(r.phase - u * 4) * 0.22 * u;
      x -= Math.cos(angle) * pas;
      y -= Math.sin(angle) * pas;
      r.axe.push([x, y]);
    }
  }

  function epine(r, u) {
    const k = Math.min(SEGMENTS, Math.max(0, (u / QUEUE) * SEGMENTS));
    const i = Math.min(SEGMENTS - 1, Math.floor(k));
    const [x0, y0] = r.axe[i];
    const [x1, y1] = r.axe[i + 1];
    return [x0 + (x1 - x0) * (k - i), y0 + (y1 - y0) * (k - i)];
  }

  function normale(r, u) {
    const [x0, y0] = epine(r, Math.max(0, u - 0.02));
    const [x1, y1] = epine(r, u + 0.02);
    const l = Math.hypot(x1 - x0, y1 - y0) || 1;
    return [(y0 - y1) / l, (x1 - x0) / l];
  }

  function largeur(r, u) {
    if (u > 1) return r.longueur * 0.008 * (QUEUE - u) / (QUEUE - 1);
    const forme = u < 0.28 ? Math.pow(Math.sin((u / 0.28) * Math.PI / 2), 0.7) : Math.pow(1 - (u - 0.28) / 0.72, 1.25);
    return r.longueur * 0.1 * forme + r.longueur * 0.008;
  }

  function cote(r, u, decalage) {
    const [x, y] = epine(r, u);
    const [nx, ny] = normale(r, u);
    return [x + nx * decalage, y + ny * decalage];
  }

  // Contour fermé lissé : on passe par les milieux des points avec des courbes, jamais d'angle vif.
  function lisse(ctx, points) {
    const milieu = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    ctx.beginPath();
    ctx.moveTo(...milieu(points[points.length - 1], points[0]));
    points.forEach((p, i) => ctx.quadraticCurveTo(p[0], p[1], ...milieu(p, points[(i + 1) % points.length])));
    ctx.fill();
  }

  function corps(ctx, r, echelle, de, a) {
    const n = 24;
    const gauche = [];
    const droite = [];
    for (let i = 0; i <= n; i++) {
      const u = de + ((a - de) * i) / n;
      const w = largeur(r, u) * echelle;
      gauche.push(cote(r, u, w));
      droite.push(cote(r, u, -w));
    }
    lisse(ctx, [...gauche, ...droite.reverse()]);
  }

  function nageoire(ctx, r, avant, arriere, pointe, envergure) {
    for (const s of [-1, 1]) {
      lisse(ctx, [
        cote(r, avant, largeur(r, avant) * 0.9 * s),
        cote(r, (avant + pointe) / 2, r.longueur * envergure * 0.75 * s),
        cote(r, pointe, r.longueur * envergure * s),
        cote(r, (arriere + pointe) / 2, r.longueur * envergure * 0.45 * s),
        cote(r, arriere, largeur(r, arriere) * 0.9 * s),
      ]);
    }
  }

  function dessinerRequin(ctx, r, eclat) {
    ctx.fillStyle = `rgb(255,0,${eclat ? 255 : 150})`;
    corps(ctx, r, 1, 0, QUEUE);
    nageoire(ctx, r, 0.27, 0.38, 0.5, 0.24);
    nageoire(ctx, r, 0.62, 0.68, 0.74, 0.07);
    ctx.fillStyle = `rgb(255,0,${eclat ? 255 : 225})`;
    corps(ctx, r, 0.5, 0.05, 0.62);
  }

  // Les requins se repoussent avant de se toucher et glissent sur un autre couloir d'orbite.
  function ecartement(r, i) {
    let px = 0;
    let py = 0;
    bancs.forEach((o, j) => {
      if (j === i || o.foudroye !== null) return;
      const seuil = (r.longueur + o.longueur) * 0.3;
      for (const u of [0, 0.35, 0.7]) {
        const [ax, ay] = epine(r, u);
        for (const v of [0, 0.35, 0.7]) {
          const [bx, by] = epine(o, v);
          const d = Math.hypot(ax - bx, ay - by) + 0.01;
          if (d < seuil) {
            px += ((ax - bx) / d) * (1 - d / seuil);
            py += ((ay - by) / d) * (1 - d / seuil);
          }
        }
      }
    });
    const force = Math.hypot(px, py);
    return force > 1 ? [px / force, py / force] : [px, py];
  }

  return {
    texture,

    redimensionner(colonnes, rangees, l, h) {
      toile.width = colonnes * 2;
      toile.height = rangees * 2;
      taille = { l, h };
      texture.dispose();
    },

    mettreAJour(dt, t, { presence, etoile, nombre }) {
      // Tout le banc tourne dans le même sens : les requins se suivent au lieu de se croiser de face.
      if (presence < 0.05) {
        bancs.length = 0;
        prochain = t + 0.4;
        sens = Math.random() < 0.5 ? 1 : -1;
      } else {
        if (t > prochain && bancs.filter((r) => !r.foudroye).length < nombre) {
          lacher(etoile, t);
          prochain = t + 0.5 + Math.random() * 0.9;
        }
        const m = Math.min(taille.l, taille.h);
        for (let i = bancs.length - 1; i >= 0; i--) {
          const r = bancs[i];
          if (r.foudroye !== null) {
            if (t - r.foudroye > ECLAT + DISPARITION) bancs.splice(i, 1);
            else r.cap += Math.sin(t * 40 + r.phase) * dt * 3;
            aligner(r);
            continue;
          }
          const d = Math.hypot(r.x - etoile.x, r.y - etoile.y) + 0.01;
          const rx = (r.x - etoile.x) / d;
          const ry = (r.y - etoile.y) / d;
          const [px, py] = ecartement(r, i);
          r.orbite = Math.min(m * 0.75, Math.max(m * 0.46, r.orbite + (px * rx + py * ry) * r.longueur * 0.4 * dt));
          const ecart = Math.max(-1.5, Math.min(1.5, ((r.orbite - d) / r.orbite) * 2.2));
          const repli = Math.max(0, 1 - d / (m * 0.38)) * 8;
          const voulu = Math.atan2(rx * sens + ry * (ecart + repli) + py * 3, -ry * sens + rx * (ecart + repli) + px * 3);
          const delta = Math.atan2(Math.sin(voulu - r.cap), Math.cos(voulu - r.cap));
          const limite = VIRAGE * (d < r.orbite * 0.8 ? 2.2 : 1);
          const consigne = Math.max(-limite, Math.min(limite, delta * 1.2));
          r.virage += (consigne - r.virage) * Math.min(1, dt * (d < r.orbite * 0.8 ? 3 : 1.2));
          r.cap += r.virage * dt;
          r.phase += dt * 2.2;
          const bouchon = Math.max(0, -(px * Math.cos(r.cap) + py * Math.sin(r.cap)));
          r.vitesse = r.longueur * 0.16 * (1 + 0.12 * Math.sin(r.phase)) * (1 - 0.6 * bouchon);
          r.x += Math.cos(r.cap) * r.vitesse * dt;
          r.y += Math.sin(r.cap) * r.vitesse * dt;
          aligner(r);
          for (const o of bancs) {
            if (o === r || o.foudroye !== null) continue;
            const contact = (r.longueur + o.longueur) * 0.14;
            for (const u of [0, 0.3, 0.6, 0.9, QUEUE]) {
              const [ax, ay] = epine(r, u);
              for (const v of [0, 0.3, 0.6, 0.9, QUEUE]) {
                const [bx, by] = epine(o, v);
                const ecartCorps = Math.hypot(ax - bx, ay - by) + 0.01;
                if (ecartCorps < contact) {
                  const dx = ((ax - bx) / ecartCorps) * (contact - ecartCorps) * 0.25;
                  const dy = ((ay - by) / ecartCorps) * (contact - ecartCorps) * 0.25;
                  r.x += dx;
                  r.y += dy;
                  o.x -= dx;
                  o.y -= dy;
                }
              }
            }
            aligner(o);
          }
          aligner(r);
          // Collision avec la zone de l'étoile : le requin est repoussé sur son bord et la longe.
          const zone = m * 0.3;
          const dx = r.x - etoile.x;
          const dy = r.y - etoile.y;
          const proche = Math.hypot(dx, dy);
          if (proche < zone) {
            r.x = etoile.x + (dx / proche) * zone;
            r.y = etoile.y + (dy / proche) * zone;
            const tangente = Math.atan2(dx * sens, -dy * sens);
            r.cap += Math.atan2(Math.sin(tangente - r.cap), Math.cos(tangente - r.cap)) * Math.min(1, dt * 4);
          }
          aligner(r);
        }
      }

      const ctx = toile.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, toile.width, toile.height);
      ctx.setTransform(toile.width / taille.l, 0, 0, toile.height / taille.h, 0, 0);
      for (const r of bancs) {
        const age = r.foudroye === null ? 0 : t - r.foudroye;
        ctx.globalAlpha = presence * Math.min(1, (t - r.ne) * 2) * (age > ECLAT ? 1 - (age - ECLAT) / DISPARITION : 1);
        dessinerRequin(ctx, r, r.foudroye !== null && age < ECLAT);
      }
      texture.needsUpdate = true;
    },

    // L'étoile frappe tous les requins à l'écran ; la relève arrive des bords quelques secondes plus tard.
    foudroyer(t) {
      const cibles = bancs.filter((r) => r.foudroye === null && r.x > 0 && r.x < taille.l && r.y > 0 && r.y < taille.h);
      for (const r of cibles) r.foudroye = t;
      prochain = t + RELEVE;
      return cibles.map((r) => epine(r, 0.3));
    },
  };
}
