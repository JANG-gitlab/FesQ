const PROFONDEUR = 7;
const PAS = 3;
const SOUPLESSE = 0.7;
const CASE = 40;

function aleatoire(graine) {
  let a = graine;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gris(v) {
  return `rgb(${Math.round(v * 255)},0,0)`;
}

export function creerArbre() {
  const hasard = aleatoire(7);

  function pousser(angle, longueur, profondeur, sens, ouverture) {
    const s = {
      angle, longueur, profondeur, sens, enfants: [], flexion: 0, ecart: 0,
      courbe: (hasard() - 0.5) * 0.9,
      graine: hasard() * 100,
    };
    if (profondeur >= PROFONDEUR) return s;
    const n = profondeur < 2 ? 2 : hasard() < 0.7 ? 2 : 3;
    for (let k = 0; k < n; k++) {
      const ecart = (k - (n - 1) / 2) * (ouverture + hasard() * 0.35) + (hasard() - 0.5) * 0.3;
      s.enfants.push(pousser(angle + ecart, longueur * (0.7 + hasard() * 0.16), profondeur + 1, sens, ouverture));
    }
    return s;
  }

  const tronc = pousser(-Math.PI / 2, 2.1, 0, -1, 0.5);
  const racines = Array.from({ length: 6 }, (_, i) => pousser(Math.PI / 2 + (i - 2.5) * 0.55 + (hasard() - 0.5) * 0.2, 1.25, 1, 1, 0.45));

  let zone = { x: 0, y: 0, l: 1, h: 1 };
  const vise = { x: 0, y: 0, actif: false };
  const grille = { colonnes: 0, rangees: 0, bois: new Float32Array(0) };

  function vider() {
    grille.colonnes = Math.ceil(zone.l / CASE);
    grille.rangees = Math.ceil(zone.h / CASE);
    if (grille.bois.length !== grille.colonnes * grille.rangees) grille.bois = new Float32Array(grille.colonnes * grille.rangees);
    else grille.bois.fill(0);
  }

  // Bois déjà posé autour d'un point ; hors de l'écran compte comme plein.
  function encombrement(x, y) {
    const c = Math.floor((x - zone.x) / CASE);
    const r = Math.floor((y - zone.y) / CASE);
    if (c < 0 || r < 0 || c >= grille.colonnes || r >= grille.rangees) return 3;
    return grille.bois[r * grille.colonnes + c];
  }

  function marquer(x, y, largeur) {
    const c = Math.floor((x - zone.x) / CASE);
    const r = Math.floor((y - zone.y) / CASE);
    if (c >= 0 && r >= 0 && c < grille.colonnes && r < grille.rangees) grille.bois[r * grille.colonnes + c] += largeur / CASE;
  }

  // Au contact d'un bord de l'écran, la tige bute et rampe le long au lieu de sortir.
  function buter(x, y, angle) {
    const marge = 14;
    if (x < zone.x + marge || x > zone.x + zone.l - marge) {
      return { x: Math.min(zone.x + zone.l - marge, Math.max(zone.x + marge, x)), y, angle: Math.sin(angle) >= 0 ? Math.PI / 2 : -Math.PI / 2 };
    }
    if (y < zone.y + marge || y > zone.y + zone.h - marge) {
      return { x, y: Math.min(zone.y + zone.h - marge, Math.max(zone.y + marge, y)), angle: Math.cos(angle) >= 0 ? 0 : Math.PI };
    }
    return { x, y, angle };
  }

  function trait(ctx, x, y, angle, longueur, largeur, courbe, ondule) {
    ctx.lineWidth = largeur;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < PAS; i++) {
      angle += (courbe + ondule) / PAS;
      ({ x, y, angle } = buter(x + (Math.cos(angle) * longueur) / PAS, y + (Math.sin(angle) * longueur) / PAS, angle));
      ctx.lineTo(x, y);
      marquer(x, y, largeur);
    }
    ctx.stroke();
    return { x, y, angle };
  }

  // Comme du lierre, chaque tige se tord lentement vers le curseur et les pointes s'allongent pour l'attaquer.
  function tracer(ctx, s, x, y, etat, unite, decalage = 0) {
    const visible = Math.min(1, Math.max(0, etat.croissance * (PROFONDEUR + 1) - s.profondeur));
    if (visible <= 0) return;
    let voulue = 0;
    let allonge = 1;
    if (vise.actif) {
      const d = Math.hypot(vise.x - x, vise.y - y);
      const proximite = Math.max(0, 1 - d / (unite * 7));
      const vers = Math.atan2(vise.y - y, vise.x - x);
      const ecart = Math.atan2(Math.sin(vers - s.angle - decalage), Math.cos(vers - s.angle - decalage));
      voulue = Math.max(-0.9, Math.min(0.9, ecart)) * proximite * (0.25 + s.profondeur / PROFONDEUR);
      if (!s.enfants.length) allonge = 1 + proximite * 1.1;
    }
    // Plutôt que de repasser sur du bois déjà posé, la tige se pousse vers l'espace le plus libre ;
    // si tout est déjà pris autour d'elle, elle cesse de pousser.
    let etouffee = false;
    if (s.profondeur > 0) {
      const portee = s.longueur * unite * 0.7;
      const depart = s.angle + decalage + s.flexion + s.ecart;
      let libre = 0;
      let moindre = Infinity;
      for (const o of [-0.8, -0.4, 0, 0.4, 0.8]) {
        const a = depart + o;
        const charge = encombrement(x + Math.cos(a) * portee, y + Math.sin(a) * portee) + Math.abs(o) * 0.2;
        if (charge < moindre) {
          moindre = charge;
          libre = o;
        }
      }
      s.ecart = Math.max(-1.2, Math.min(1.2, s.ecart + libre * Math.min(1, etat.dt * SOUPLESSE)));
      etouffee = s.profondeur > 1 && moindre > 0.9;
    }
    s.flexion += (voulue - s.flexion) * Math.min(1, etat.dt * SOUPLESSE);
    const largeur = Math.max(5, (s.sens > 0 ? 22 : 28) * Math.pow(0.76, s.profondeur));
    const longueur = s.longueur * unite * visible * (etouffee ? 0.45 : 1 + (allonge - 1) * Math.min(1, Math.abs(s.flexion) * 3));
    const ondule = Math.sin(etat.t * 0.5 + s.graine) * 0.12;
    const fin = trait(ctx, x, y, s.angle + decalage + s.flexion + s.ecart, longueur, largeur, s.courbe, ondule);
    if (visible >= 1 && !etouffee) for (const e of s.enfants) tracer(ctx, e, fin.x, fin.y, etat, unite, fin.angle - s.angle);
  }

  // Le lierre traverse les blocs de texte d'un bord à l'autre, en passant à travers les lettres.
  function ramper(ctx, cadre, pousse, graine) {
    const alea = aleatoire(graine);
    const depuisGauche = cadre.x + cadre.l / 2 > zone.x + zone.l / 2;
    for (let y = cadre.y + 10; y < cadre.y + cadre.h; y += 34 + alea() * 22) {
      const retard = alea() * 0.4;
      const part = Math.min(1, Math.max(0, (pousse - retard) / (1 - retard)));
      if (part <= 0) continue;
      let x = depuisGauche ? cadre.x - 12 : cadre.x + cadre.l + 12;
      let yy = y;
      const cap = depuisGauche ? 0 : Math.PI;
      const pas = 14;
      const n = Math.ceil(((cadre.l + 24) * part) / pas);
      ctx.lineWidth = 5 + alea() * 3;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      for (let i = 0; i < n; i++) {
        const angle = cap + Math.sin(i * 0.45 + y) * 0.45;
        x += Math.cos(angle) * pas;
        yy += Math.sin(angle) * pas;
        ctx.lineTo(x, yy);
        if (i % 4 === 2) {
          const cote = i % 8 === 2 ? 1 : -1;
          ctx.lineTo(x + Math.cos(angle + cote * 1.2) * 18, yy + Math.sin(angle + cote * 1.2) * 18);
          ctx.moveTo(x, yy);
        }
      }
      ctx.stroke();
    }
  }

  return {
    placer(z) {
      zone = z;
    },

    base() {
      return { x: zone.x + zone.l / 2, y: zone.y + zone.h * 0.64 };
    },

    dessiner(ctx, { croissance, cadres, souris, dt, t }) {
      if (souris) {
        const k = vise.actif ? Math.min(1, dt * 0.8) : 1;
        vise.x += (souris.x - vise.x) * k;
        vise.y += (souris.y - vise.y) * k;
      }
      vise.actif = Boolean(souris);
      const { x, y } = this.base();
      const unite = Math.hypot(zone.l, zone.h) / 10;
      const etat = { croissance, dt, t };
      vider();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = gris(1);
      tracer(ctx, tronc, x, y, { ...etat, croissance: Math.min(1, croissance * 1.4) }, unite * 0.8);
      ctx.strokeStyle = gris(0.9);
      for (const r of racines) tracer(ctx, r, x, y, etat, unite * 0.85);
      const envahit = Math.max(0, croissance * 1.6 - 0.6);
      if (envahit > 0) cadres.forEach((c, i) => ramper(ctx, c, envahit, 11 + i * 7));
      const sol = Math.min(1, croissance * 4);
      ctx.strokeStyle = gris(0.6 * sol);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(zone.x, y);
      ctx.lineTo(zone.x + zone.l, y);
      ctx.stroke();
      ctx.fillStyle = gris(0.3 * sol);
      const grains = aleatoire(3);
      for (let k = 0; k < 160; k++) {
        ctx.fillRect(zone.x + grains() * zone.l, y + 8 + grains() * zone.h * 0.34, 4, 4 + Math.sin(t + k) * 2);
      }
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
    },
  };
}
