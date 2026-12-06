import * as THREE from 'three';

export interface SceneKit {
  group: THREE.Group; background: THREE.Color | THREE.Texture; fog?: THREE.Fog;
  lights: { light: THREE.Light; base: number }[]; update: (t: number) => void;
}
const flat = (c: string | number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9, ...extra });
const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t;
}
function addLights(kit: SceneKit, sun: number, hemi: number, sunColor = '#fff4e0') {
  const h = new THREE.HemisphereLight('#cfe3ff', '#6b5a4a', hemi); kit.group.add(h); kit.lights.push({ light: h, base: hemi });
  const d = new THREE.DirectionalLight(sunColor, sun); d.position.set(-4, 9, 6); d.castShadow = true; d.shadow.mapSize.set(1024, 1024);
  Object.assign(d.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 }); kit.group.add(d); kit.lights.push({ light: d, base: sun });
}

/** A generic kid's bedroom desk: wood desk, striped wallpaper, window, lamp, books, blocks. */
export function bedroomScene(): SceneKit {
  const kit: SceneKit = { group: new THREE.Group(), background: new THREE.Color('#2b2540'), lights: [], update: () => {} };
  const g = kit.group;
  const wood = canvasTex(256, 256, c => { c.fillStyle = '#b9854f'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#a9763f' : '#c4915a'; c.fillRect(0, i * 32, 256, 30); } c.fillStyle = 'rgba(80,40,10,.25)'; for (let i = 0; i < 40; i++) c.fillRect(Math.random() * 256, Math.random() * 256, 30, 1.5); }, [3, 1]);
  const desk = box(18, 0.5, 8, new THREE.MeshStandardMaterial({ map: wood, roughness: 0.8 }), 0, -0.25, 0); g.add(desk);
  for (const [x, z] of [[-8, -3], [8, -3], [-8, 3], [8, 3]]) g.add(box(0.6, 6, 0.6, flat('#8a5a2c'), x, -3.5, z));
  const wall = canvasTex(256, 256, c => { c.fillStyle = '#9fc8e8'; c.fillRect(0, 0, 256, 256); for (let x = 0; x < 256; x += 32) { c.fillStyle = '#b6d8f0'; c.fillRect(x, 0, 16, 256); } c.fillStyle = '#fff6b0'; for (let i = 0; i < 18; i++) { const x = 20 + Math.random() * 216, y = 20 + Math.random() * 216; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); } }, [4, 2]);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(40, 18), new THREE.MeshStandardMaterial({ map: wall })); w.position.set(0, 7, -4.4); w.receiveShadow = true; g.add(w);
  // window with sky and moon
  const sky = canvasTex(128, 128, c => { const gr = c.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#5aa7ff'); gr.addColorStop(1, '#bfe6ff'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); c.fillStyle = '#fff'; c.beginPath(); c.arc(40, 60, 12, 0, 7); c.arc(58, 66, 14, 0, 7); c.arc(76, 60, 11, 0, 7); c.fill(); });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), new THREE.MeshBasicMaterial({ map: sky })); win.position.set(4.5, 6.2, -4.35); g.add(win);
  g.add(box(6.5, 0.3, 0.3, flat('#fff'), 4.5, 8.8, -4.3), box(6.5, 0.3, 0.3, flat('#fff'), 4.5, 3.6, -4.3), box(0.3, 5.5, 0.3, flat('#fff'), 1.3, 6.2, -4.3), box(0.3, 5.5, 0.3, flat('#fff'), 7.7, 6.2, -4.3), box(0.15, 5, 0.3, flat('#fff'), 4.5, 6.2, -4.3));
  // posters
  [['#ff7aa8', -9, 7], ['#ffd54a', -5.5, 8], ['#7be0a8', -7.5, 4.8]].forEach(([c, x, y], i) => { const p = box(2.4, 3, 0.08, flat(c as string), x as number, y as number, -4.3); p.rotation.z = (i - 1) * 0.06; g.add(p); const s = new THREE.Mesh(new THREE.CircleGeometry(0.7, 5), flat('#fff')); s.position.set(x as number, y as number, -4.24); s.rotation.z = i; g.add(s); });
  // bed edge with blanket
  g.add(box(9, 1.6, 4, flat('#e04b5a'), -12, 1.0, -2.5), box(9, 0.3, 4.2, flat('#fff1c9'), -12, 1.95, -2.5), box(3, 0.6, 2, flat('#fff'), -14, 2.3, -3.2));
  // desk lamp
  const lamp = new THREE.Group(); lamp.position.set(-6.2, 0, -2.4);
  lamp.add(box(1.4, 0.2, 1.4, flat('#334'), 0, 0.1, 0), box(0.15, 3.2, 0.15, flat('#556'), 0, 1.7, 0));
  const arm = box(0.15, 2.4, 0.15, flat('#556'), 0.9, 3.5, 0); arm.rotation.z = -1.0; lamp.add(arm);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.0, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#ffcf5a', emissive: '#ffb030', emissiveIntensity: 0.6, side: THREE.DoubleSide, flatShading: true })); shade.position.set(1.9, 4.1, 0); shade.rotation.z = -0.3; lamp.add(shade);
  const pl = new THREE.PointLight('#ffc070', 90, 22, 1.6); pl.position.set(1.9, 3.6, 0.2); lamp.add(pl); kit.lights.push({ light: pl, base: 90 }); g.add(lamp);
  // books, cup of pencils, blocks, clock, paper, rocket
  ['#4aa3ff', '#ff6a4a', '#7ad07a', '#ffd34a'].forEach((c, i) => { const b = box(2.6 - i * 0.15, 0.4, 1.8, flat(c), 6.8, 0.2 + i * 0.4, -2.6); b.rotation.y = (i - 1.5) * 0.12; g.add(b); });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 1.2, 10, 1, true), flat('#ff7aa8', { side: THREE.DoubleSide })); cup.position.set(-3.8, 0.6, -3); g.add(cup);
  ['#f33', '#39f', '#3c6', '#fc3', '#c3f'].forEach((c, i) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 6), flat(c)); p.position.set(-3.8 + (i - 2) * 0.14, 1.3, -3 + ((i * 37) % 3 - 1) * 0.1); p.rotation.z = (i - 2) * 0.15; g.add(p); });
  [['#ff5a5a', 4, 2.4], ['#5aa0ff', 5.1, 2.8], ['#ffd84a', 4.6, 3.8]].forEach(([c, x, z], i) => { const b = box(0.9, 0.9, 0.9, flat(c as string), x as number, 0.45 + (i === 2 ? 0.0 : 0), z as number); b.rotation.y = i * 0.5; g.add(b); });
  const clk = new THREE.Group(); clk.position.set(-1.2, 0.8, -3.4); clk.add(box(1.6, 1.4, 0.7, flat('#5ac8e8'))); const face = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), new THREE.MeshBasicMaterial({ color: '#fff' })); face.position.z = 0.36; clk.add(face); g.add(clk);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.2), new THREE.MeshStandardMaterial({ map: canvasTex(128, 160, c => { c.fillStyle = '#fffdf2'; c.fillRect(0, 0, 128, 160); c.strokeStyle = '#e44'; c.lineWidth = 4; c.beginPath(); c.arc(40, 50, 18, 0, 7); c.stroke(); c.strokeStyle = '#37c'; c.beginPath(); c.moveTo(20, 130); c.bezierCurveTo(50, 80, 80, 150, 110, 100); c.stroke(); }) })); paper.rotation.x = -Math.PI / 2; paper.rotation.z = 0.4; paper.position.set(-5, 0.02, 2.2); g.add(paper);
  const rocket = new THREE.Group(); rocket.position.set(7.6, 0, 2.2); const nose = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.8, 8), flat('#ff4a4a')); nose.position.y = 1.3; rocket.add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.8, 8), flat('#eee')), nose); rocket.children.forEach(c => (c.position.y += 0.9)); rocket.rotation.z = 0.5; rocket.position.y = 0.4; g.add(rocket);
  addLights(kit, 0.55, 0.55, '#ffe9c8');
  return kit;
}

/** Outdoor picnic table on a hill: checked cloth, basket, trees, clouds and a butterfly. */
export function picnicScene(): SceneKit {
  const skyTex = canvasTex(8, 256, c => { const gr = c.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#4d9bf0'); gr.addColorStop(0.7, '#a8d8ff'); gr.addColorStop(1, '#e6f6ff'); c.fillStyle = gr; c.fillRect(0, 0, 8, 256); });
  const kit: SceneKit = { group: new THREE.Group(), background: skyTex, fog: new THREE.Fog('#cfeaff', 30, 90), lights: [], update: () => {} };
  const g = kit.group;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 24), flat('#6cc04a')); ground.rotation.x = -Math.PI / 2; ground.position.y = -3.4; ground.receiveShadow = true; g.add(ground);
  [[-30, -40, 14, '#5fb23f'], [10, -50, 20, '#58a93a'], [38, -35, 12, '#68bc47']].forEach(([x, z, r, c]) => { const h = new THREE.Mesh(new THREE.SphereGeometry(r as number, 12, 8), flat(c as string)); h.scale.y = 0.45; h.position.set(x as number, -3.4, z as number); g.add(h); });
  const wood = flat('#a8703a');
  g.add(box(11, 0.4, 5.2, wood, 0, -0.2, 0));
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.6), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#e84a4a'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) c.fillRect(i * 32, j * 32, 32, 32); }, [5, 2.3]) })); cloth.rotation.x = -Math.PI / 2; cloth.position.y = 0.01; cloth.receiveShadow = true; g.add(cloth);
  for (const z of [-4.1, 4.1]) { g.add(box(11, 0.35, 1.5, wood, 0, -1.8, z)); for (const x of [-4.5, 4.5]) g.add(box(0.5, 1.8, 1.2, wood, x, -2.8, z)); }
  for (const x of [-4.8, 4.8]) { g.add(box(0.6, 3.2, 4.4, wood, x, -1.9, 0)); }
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.8, 0.9, 10, 1, true), flat('#c98f4a', { side: THREE.DoubleSide })); basket.position.set(3.6, 0.45, -1.2); g.add(basket);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.07, 6, 12, Math.PI), flat('#a8703a')); handle.position.set(3.6, 0.9, -1.2); g.add(handle);
  for (let i = 0; i < 4; i++) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), flat(i % 2 ? '#e33' : '#7c3')); a.position.set(3.3 + i * 0.22, 0.95, -1.3 + (i % 2) * 0.3); g.add(a); }
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.08, 14), flat('#fff')); plate.position.set(-3.6, 0.05, 1.3); g.add(plate);
  g.add(box(0.9, 0.35, 0.6, flat('#f1d28a'), -3.6, 0.3, 1.3));
  const tree = (x: number, z: number, s: number) => { const t = new THREE.Group(); t.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 3, 6), flat('#7a4a22'))); for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(3 - i * 0.7, 3, 7), flat(i % 2 ? '#3f9a45' : '#35883c')); c.position.y = 2.6 + i * 1.8; c.castShadow = true; t.add(c); } t.position.set(x, -1.9, z); t.scale.setScalar(s); g.add(t); };
  [[-16, -14, 1.5], [14, -18, 1.8], [-24, -6, 1.3], [22, -4, 1.4], [0, -30, 2]].forEach(([x, z, s]) => tree(x, z, s));
  const flowers = new THREE.Group(); const fc = ['#ff6aa8', '#ffd84a', '#fff', '#b07aff'];
  for (let i = 0; i < 40; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), flat(fc[i % 4])); const a = Math.random() * 6.28, r = 8 + Math.random() * 16; f.position.set(Math.cos(a) * r, -3.1, Math.sin(a) * r * 0.8 - 2); flowers.add(f); } g.add(flowers);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff6a0' })); sun.position.set(-26, 26, -50); g.add(sun);
  const clouds: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(3 + (i % 3), 8, 6), new THREE.MeshBasicMaterial({ color: '#fff' })); c.scale.set(2, 0.7, 1); c.position.set(-40 + i * 22, 22 + (i % 2) * 5, -45); clouds.push(c); g.add(c); }
  const bf = new THREE.Group(); const wm = new THREE.MeshBasicMaterial({ color: '#ff9a3c', side: THREE.DoubleSide });
  const wingA = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), wm), wingB = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), wm); wingA.position.x = -0.2; wingB.position.x = 0.2; bf.add(wingA, wingB); g.add(bf);
  kit.update = t => { clouds.forEach((c, i) => { c.position.x = ((c.position.x + 40 + 0.004 * (i + 1) * 60) % 110) - 40; }); bf.position.set(Math.cos(t * 0.6) * 6, 3 + Math.sin(t * 1.3), Math.sin(t * 0.6) * 3 - 1); wingA.rotation.y = Math.sin(t * 25) * 0.9; wingB.rotation.y = -Math.sin(t * 25) * 0.9; };
  addLights(kit, 1.5, 0.9);
  return kit;
}
