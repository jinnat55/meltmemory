// Schematic 3D billet: copper dots in proportion to Cu content, surface cracks above tolerance.
import * as THREE from '../vendor/three.module.min.js';

export function createScene(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 2.9, 7.3); camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xbfd3ff, 0x2a150a, 1.1));
  const rim = new THREE.DirectionalLight(0x8fb4ff, 1.4); rim.position.set(-5, 1, 3); scene.add(rim);
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 5, 4); scene.add(key);
  const heat = new THREE.PointLight(0xff6a2a, 6, 9); heat.position.set(0, 0.2, 0); scene.add(heat);

  const billet = new THREE.Group(); scene.add(billet);
  const W = 4.6, H = 1.5, D = 2;
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D),
    new THREE.MeshStandardMaterial({ color: 0x9a6a5a, emissive: 0x3a0f04, metalness: 0.7, roughness: 0.3, transparent: true, opacity: 0.34, depthWrite: false }));
  body.add(new THREE.LineSegments(new THREE.EdgesGeometry(body.geometry), new THREE.LineBasicMaterial({ color: 0xaec3e0, transparent: true, opacity: 0.55 })));
  billet.add(body);

  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const MAX = 700, dummy = new THREE.Object3D();
  const atoms = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xf08a4b, emissive: 0x8a3208, metalness: 0.8, roughness: 0.3 }), MAX);
  for (let i = 0; i < MAX; i++) {
    dummy.position.set((rnd() - 0.5) * (W - 0.15), (rnd() - 0.5) * (H - 0.15), (rnd() - 0.5) * (D - 0.15));
    dummy.updateMatrix(); atoms.setMatrixAt(i, dummy.matrix);
  }
  billet.add(atoms);

  // Jagged surface cracks on the top and front faces.
  const cracks = new THREE.Group(); billet.add(cracks);
  const crackMat = new THREE.MeshBasicMaterial({ color: 0xff4a1c });
  const line = (pts, r) => { for (let k = 1; k < pts.length; k++) cracks.children.at(-1).add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(pts[k - 1], pts[k]), 1, r * (1 - 0.6 * k / pts.length), 4), crackMat)); };
  for (let c = 0; c < 14; c++) {
    cracks.add(new THREE.Group());
    const top = c % 3 !== 2;
    let u = -W / 2 + 0.3 + ((c * 0.618) % 1) * (W - 0.6), v = -0.5;
    const span = top ? D : H, at = () => top ? new THREE.Vector3(u, H / 2 + 0.012, v * span) : new THREE.Vector3(u, -v * span, D / 2 + 0.012);
    const pts = [at()];
    while (v < -0.5 + 0.45 + 0.4 * rnd()) { u += (rnd() - 0.5) * 0.24; v += 0.06 + rnd() * 0.05; pts.push(at()); }
    line(pts, 0.022);
  }

  // Work rolls under the billet: hot working is where the cracks open.
  const rollMat = new THREE.MeshStandardMaterial({ color: 0x8b95a8, metalness: 0.45, roughness: 0.38 });
  for (let i = -2; i <= 2; i++) {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, D + 0.7, 40), rollMat);
    roll.rotation.x = Math.PI / 2; roll.position.set(i * 1.05, -H / 2 - 0.34, 0); billet.add(roll);
  }
  billet.position.y = 0.3;

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let drag = null, yaw = -0.45, t = 0;
  el.addEventListener('pointerdown', e => { drag = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointerup', () => (drag = null));
  el.addEventListener('pointermove', e => { if (drag !== null) { yaw += (e.clientX - drag) * 0.008; drag = e.clientX; if (still) draw(); } });
  const draw = () => { billet.rotation.y = yaw + (still ? 0 : Math.sin(t) * 0.22); renderer.render(scene, camera); };
  new ResizeObserver(() => {
    const w = el.clientWidth, h = el.clientHeight;
    renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h; camera.fov = w / h < 1.3 ? 44 : 34; camera.updateProjectionMatrix(); draw();
  }).observe(el);
  let seen = true; // skip rendering while the view is scrolled away
  new IntersectionObserver(([e]) => (seen = e.isIntersecting)).observe(el);
  if (!still) renderer.setAnimationLoop(ms => { t = ms / 2600; if (seen) draw(); });

  return {
    set(cu, limit) { // cu and limit in wt%
      atoms.count = Math.max(0, Math.min(MAX, Math.round(cu * 1800)));
      const over = Math.max(0, cu / limit - 1);
      cracks.children.forEach((m, i) => (m.visible = over > 0 && i < Math.ceil(Math.min(1, over / 2) * 14)));
      draw();
    },
  };
}
