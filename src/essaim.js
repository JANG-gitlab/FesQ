import { InstancedMesh, MeshBasicMaterial, Object3D, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const NOMBRE = 2400;
const ETENDUE = { x: 38, z: 24 };
const FUITE = 5;
const MARCHE = 1.15;

// Silhouette réduite à l'essentiel : de loin, un corps et une tête suffisent à lire une personne.
function silhouette() {
  const corps = new SphereGeometry(1, 7, 5);
  corps.scale(0.26, 0.72, 0.2);
  corps.translate(0, 0.72, 0);
  const tete = new SphereGeometry(0.15, 6, 4);
  tete.translate(0, 1.6, 0);
  return mergeGeometries([corps, tete]);
}

export function creerEssaim(scene) {
  const matiere = new MeshBasicMaterial({ color: 0xffffff, transparent: true, fog: true });
  const nuee = new InstancedMesh(silhouette(), matiere, NOMBRE);
  nuee.frustumCulled = false;
  scene.add(nuee);

  const x = new Float32Array(NOMBRE);
  const z = new Float32Array(NOMBRE);
  const cap = new Float32Array(NOMBRE);
  const allure = new Float32Array(NOMBRE);
  const phase = new Float32Array(NOMBRE);
  for (let i = 0; i < NOMBRE; i++) {
    x[i] = (Math.random() * 2 - 1) * ETENDUE.x;
    z[i] = (Math.random() * 2 - 1) * ETENDUE.z;
    cap[i] = Math.random() * Math.PI * 2;
    allure[i] = 0.8 + Math.random() * 0.4;
    phase[i] = Math.random() * 100;
  }
  const pose = new Object3D();

  function boucler(v, demi) {
    return v > demi ? v - demi * 2 : v < -demi ? v + demi * 2 : v;
  }

  return {
    // grouille : 0 foule qui marche, 1 organismes erratiques ; regroupement : 1 tous ramassés sur la cible.
    mettreAJour(dt, t, { camera, opacite, grouille, regroupement, curseur, cible }) {
      matiere.opacity = opacite;
      nuee.visible = opacite > 0.01;
      if (!nuee.visible) return;
      // Plus la caméra recule, plus la foule proche apparaît : elle se densifie depuis la périphérie.
      const proche = 20;
      for (let i = 0; i < NOMBRE; i++) {
        const ph = phase[i];
        let sx = Math.cos(cap[i]);
        let sz = Math.sin(cap[i]);
        let panique = 0;
        if (curseur && grouille > 0) {
          const dx = x[i] - curseur.x;
          const dz = z[i] - curseur.z;
          const d = Math.hypot(dx, dz);
          if (d < FUITE) {
            panique = (1 - d / FUITE) * grouille * (1 - regroupement);
            sx += (dx / (d + 0.01)) * panique * 6;
            sz += (dz / (d + 0.01)) * panique * 6;
          }
        }
        const vx = cible.x - x[i];
        const vz = cible.z - z[i];
        const reste = Math.hypot(vx, vz);
        const appel = regroupement * Math.min(1, regroupement * 2 + 6 / (reste + 1));
        sx += (vx / (reste + 0.01)) * appel * 8;
        sz += (vz / (reste + 0.01)) * appel * 8;
        cap[i] += (Math.sin(t * 1.7 + ph * 3) * 1.4 + (Math.random() - 0.5) * 5) * dt * grouille * (1 - appel);
        const voulu = Math.atan2(sz, sx);
        const ecart = Math.atan2(Math.sin(voulu - cap[i]), Math.cos(voulu - cap[i]));
        cap[i] += ecart * Math.min(1, dt * (4 + panique * 12));
        const saccade = 0.25 + 0.75 * Math.max(0, Math.sin(t * 2.3 + ph));
        const vitesse = MARCHE * allure[i] * (1 - grouille + grouille * saccade * 1.4) + panique * 7 + appel * 9;
        x[i] += Math.cos(cap[i]) * vitesse * dt;
        z[i] += Math.sin(cap[i]) * vitesse * dt;
        if (regroupement < 0.05) {
          x[i] = boucler(x[i], ETENDUE.x);
          z[i] = boucler(z[i], ETENDUE.z);
        }
        const distance = Math.hypot(x[i] - camera.position.x, camera.position.y, z[i] - camera.position.z);
        const apparition = Math.min(1, Math.max(0, (distance - proche) / 8));
        const arrivee = regroupement > 0 ? Math.min(1, reste / 2) : 1;
        // En grouillant, la silhouette se tasse et se déforme comme un corps mou.
        const mou = grouille * 0.22;
        pose.position.set(x[i], 0, z[i]);
        pose.rotation.set(0, -cap[i], 0);
        pose.scale.set(
          (1 + mou * Math.sin(t * 6 + ph)) * (1 + grouille * 0.5),
          1 - grouille * 0.6,
          (1 + mou * Math.cos(t * 5 + ph * 2)) * (1 + grouille * 0.2),
        ).multiplyScalar(apparition * arrivee);
        pose.updateMatrix();
        nuee.setMatrixAt(i, pose.matrix);
      }
      nuee.instanceMatrix.needsUpdate = true;
    },
  };
}
