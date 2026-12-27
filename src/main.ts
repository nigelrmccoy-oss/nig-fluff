import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { EventKind, Reaction, ToyState, EditionId, Utterance } from './core/types';
import { EDITIONS, EDITION_IDS, PALETTES, paletteById } from './core/editions';
import { applyElapsed, createToy, interact, status, ageDays, HOUR, OFFLINE_CAP_MS } from './core/pet';
import { englishLevel, utter, WORDS } from './core/words';
import { irExchange } from './core/ir';
import { FluffStore } from './core/store';
import { Voice } from './audio/voice';
import { Sequencer, TRACKS } from './audio/music';
import { Motor } from './three/motor';
import { ToyRig, zeroExtras, type Extras } from './three/rig';
import { bedroomScene, picnicScene, type SceneKit } from './three/scenes';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const rnd = Math.random;
const uid = () => Math.random().toString(36).slice(2, 10);
const NAMES = ['Pip', 'Moss', 'Zuzu', 'Biscuit', 'Tumble', 'Nugget', 'Pebble', 'Fizz', 'Mochi', 'Waffle'];

class ToyView {
  motor = new Motor(); ex: Extras = zeroExtras(); log: { ev: EventKind; t: number }[] = [];
  talkUntil = 0; nextBlink = 2; nextIdle = 30; nextSnore = 4; starveMs = 0; wasSleeping = false; tickleDist = 0; lastTickle = 0; wiggleUntil = 0;
  constructor(public state: ToyState, public rig: ToyRig) { this.wasSleeping = state.sleeping; }
}

class App {
  renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true });
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  controls = new OrbitControls(this.camera, this.renderer.domElement);
  voice = new Voice(); store!: FluffStore; glb!: THREE.Object3D;
  views: ToyView[] = []; active = 0; saved: ToyState[] = [];
  kits: Record<string, SceneKit> = {}; sceneName = 'bedroom'; kit!: SceneKit;
  speed = 10; covered = false; coverSince = 0; light = 1; danceOn = false; beat = 0; friendOn = false;
  seq = new Sequencer(this.voice, b => this.onBeat(b));
  ray = new THREE.Raycaster(); drag: { view: ToyView; moved: number; x: number; y: number; part: string } | null = null;
  clock = new THREE.Clock(); t = 0; secAcc = 0; saveAcc = 0; micOn = false; micAnalyser?: AnalyserNode; micStream?: MediaStream; micSource?: MediaStreamAudioSourceNode; micCool = 0; bubbleTimer = 0;

  async init() {
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio)); this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.controls.enablePan = false; this.controls.minDistance = 4; this.controls.maxDistance = 16; this.controls.maxPolarAngle = Math.PI * 0.52; this.controls.enableDamping = true;
    this.camera.position.set(0, 2.6, 8); this.controls.target.set(0, 1.5, 0);
    addEventListener('resize', () => this.resize()); this.resize();
    this.store = await new FluffStore().open();
    try { await navigator.storage?.persist?.(); } catch { /* optional */ }
    this.glb = (await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'models/fluff.glb')).scene;
    this.kits = { bedroom: bedroomScene(), picnic: picnicScene() };
    this.speed = (await this.store.getMeta<number>('speed')) ?? 10;
    this.sceneName = (await this.store.getMeta<string>('scene')) ?? 'bedroom';
    this.setScene(this.sceneName, false);
    this.saved = await this.store.listToys();
    const now = Date.now();
    const qp = new URLSearchParams(location.search).get('adopt'); // e.g. ?adopt=deluxe,leopard,Pip : skips the menu
    if (!this.saved.length && qp) {
      const [e, p, n] = qp.split(',');
      const s = createToy({ id: uid(), name: n || 'Fluff', edition: (EDITION_IDS as string[]).includes(e) ? (e as EditionId) : 'classic', palette: paletteById(p ?? '').id, now: Date.now() });
      await this.store.putToy(s); this.saved = [s];
    }
    if (!this.saved.length) { this.adoptDialog(true); } else {
      const activeId = await this.store.getMeta<string>('active'); const second = await this.store.getMeta<string>('friend');
      const first = this.saved.find(t => t.id === activeId) ?? this.saved[0];
      const away = now - first.lastSeen; this.catchUp(first, now); this.addView(first);
      const f = second && this.saved.find(t => t.id === second && t.id !== first.id);
      if (f) { this.catchUp(f, now); this.addView(f); this.friendOn = true; }
      this.layout(); this.refreshUI();
      if (away > 60000) this.say(`Welcome back! I was napping ${fmtDur(Math.min(away, OFFLINE_CAP_MS))}${away > OFFLINE_CAP_MS ? ' (time away is capped)' : ''}.`, 5000);
    }
    this.bindUI();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  resize() { const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  catchUp(s: ToyState, now: number) { applyElapsed(s, now - s.lastSeen); s.lastSeen = now; }
  get cur(): ToyView | undefined { return this.views[this.active]; }

  addView(s: ToyState) {
    const rig = new ToyRig(this.glb, paletteById(s.palette), EDITIONS[s.edition]);
    const v = new ToyView(s, rig); this.views.push(v); this.scene.add(rig.root);
    if (s.sleeping) v.motor.pos = 0.62;
    return v;
  }
  layout() {
    const n = this.views.length; this.views.forEach((v, i) => { v.rig.root.position.x = n === 1 ? 0 : (i === 0 ? -1.7 : 1.7); v.rig.root.rotation.y = n === 1 ? 0 : (i === 0 ? 0.35 : -0.35); });
    this.controls.target.set(0, 1.5, 0); this.camera.position.set(0, 2.6, n === 1 ? 8 : 10.5);
  }
  setScene(name: string, save = true) {
    if (this.kit) this.scene.remove(this.kit.group);
    this.sceneName = name; this.kit = this.kits[name]; this.scene.add(this.kit.group);
    this.scene.background = this.kit.background; this.scene.fog = this.kit.fog ?? null;
    $('#b-scene').textContent = 'Scene: ' + (name === 'bedroom' ? 'Bedroom' : 'Picnic');
    if (save) void this.store.setMeta('scene', name);
  }

  // ---- reactions -------------------------------------------------------
  event(ev: EventKind, v: ToyView | undefined = this.cur) {
    if (!v) return;
    const now = Date.now(); v.log = [...v.log.filter(e => e.t > now - 70000), { ev, t: now }];
    const was = v.state.sleeping;
    const r = interact(v.state, ev, now, rnd, v.log);
    if (r.egg) v.log = [];
    this.react(v, r, was);
    this.refreshHud();
  }
  react(v: ToyView, r: Reaction, wasSleeping: boolean) {
    const ed = EDITIONS[v.state.edition];
    if (r.anim !== 'none') v.motor.play(r.anim === 'dance' ? 'happy' : r.anim);
    if (r.anim === 'sleep' && !wasSleeping) { this.voice.yawn(ed.pitch); v.motor.play('yawn'); setTimeout(() => v.state.sleeping && v.motor.play('sleep'), 2200); }
    if (r.anim === 'giggle') v.ex.squash = 1;
    if (r.anim === 'happy' || r.anim === 'eat') v.ex.squash = 0.6;
    if (r.egg === 'burp-attack') this.voice.burp();
    if (r.egg === 'secret-fanfare') { this.voice.fanfare(ed.pitch); this.danceFor(8000); }
    if (r.egg === 'echo-song' || r.egg === 'giggle-fit') this.danceFor(5000);
    if (r.egg === 'upside-down-lullaby') { v.state.sleeping = true; v.motor.play('sleep'); }
    if (r.say && !v.state.sleeping || (r.say && r.anim === 'wake')) this.talk(v, r.say);
    const bits = [r.egg ? 'secret: ' + r.egg.replace(/-/g, ' ') + '!' : '', r.note ?? ''].filter(Boolean).join('  ');
    if (r.say) this.say(r.say.caption, 2600, bits); else if (bits) this.say('', 2200, bits);
  }
  talk(v: ToyView, u: Utterance) {
    const ms = this.voice.speak(u, EDITIONS[v.state.edition].pitch);
    v.talkUntil = performance.now() + ms;
  }
  say(text: string, ms = 2500, sub = '') {
    const b = $('#bubble'); b.hidden = !text && !sub; b.innerHTML = `${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ''}`;
    clearTimeout(this.bubbleTimer); this.bubbleTimer = window.setTimeout(() => (b.hidden = true), ms);
  }
  danceFor(ms: number) { this.startDance(); setTimeout(() => this.stopDance(), ms); }
  startDance() { if (this.danceOn) return; this.danceOn = true; this.voice.ensure(); this.seq.start(this.seq.track); $('[data-act=dance]').classList.add('on'); this.views.forEach(v => !v.state.sleeping && this.event('dance', v)); }
  stopDance() { this.danceOn = false; this.seq.stop(); $('[data-act=dance]').classList.remove('on'); }
  onBeat(b: number) {
    this.beat = b;
    for (const v of this.views) if (!v.state.sleeping && this.danceOn) { v.motor.playSteps([{ to: b % 2 ? 0.8 : 0.25, speed: 6 }]); v.ex.squash = 0.8; if (b % 16 === 0) this.event('dance', v); }
  }
  ir() {
    if (this.views.length < 2) { void this.toggleFriend().then(() => setTimeout(() => this.ir(), 600)); return; }
    const [a, b] = this.views; this.voice.chirp(6);
    this.say('IR chatter…', 1500);
    setTimeout(() => {
      const ex = irExchange(a.state, b.state); this.voice.chirp(5, 2400);
      for (const v of [a, b]) { v.ex.look = v === a ? 1 : -1; this.event('ir', v); }
      const taught = [...ex.aToB, ...ex.bToA];
      if (taught.length) this.say('', 2500, `chatting: ${[...new Set(taught)].join(', ')}`);
      setTimeout(() => this.views.forEach(v => (v.ex.look = 0)), 1800);
    }, 500);
  }
  async toggleFriend() {
    if (this.friendOn) { const v = this.views.pop()!; this.scene.remove(v.rig.root); this.friendOn = false; this.active = 0; await this.store.setMeta('friend', ''); }
    else {
      await this.saveAll(); this.saved = await this.store.listToys();
      let f = this.saved.find(t => t.id !== this.views[0]?.state.id);
      if (!f) { f = createToy({ id: uid(), name: 'Buddy', edition: EDITION_IDS[Math.floor(rnd() * 3)], palette: PALETTES[Math.floor(rnd() * PALETTES.length)].id, now: Date.now() }); await this.store.putToy(f); this.saved.push(f); }
      this.catchUp(f, Date.now()); this.addView(f); this.friendOn = true; await this.store.setMeta('friend', f.id);
    }
    this.layout(); this.refreshUI();
  }

  // ---- frame -----------------------------------------------------------
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta()); this.t += dt;
    const target = this.covered ? 0.1 : 1; this.light += (target - this.light) * Math.min(1, dt * 4);
    this.renderer.toneMappingExposure = (0.25 + 0.75 * this.light) * 1.3; $('#dim').style.opacity = String(this.covered ? 0.45 : 0);
    for (const l of this.kit.lights) l.light.intensity = l.base * (0.15 + 0.85 * this.light);
    this.kit.update(this.t);
    const now = performance.now();
    for (const v of this.views) {
      v.motor.update(dt);
      const dancing = this.danceOn && !v.state.sleeping;
      const e = v.ex;
      e.squash += (0 - e.squash) * Math.min(1, dt * 6);
      e.bob = dancing ? Math.abs(Math.sin(this.t * Math.PI * (TRACKS[this.seq.track].bpm / 60))) * 0.35 : v.state.sleeping ? Math.sin(this.t * 1.5) * 0.02 : Math.sin(this.t * 2) * 0.015;
      e.arms += ((dancing ? 1 : v.state.mood > 80 ? 0.2 : 0) - e.arms) * Math.min(1, dt * 5);
      e.feet += ((dancing ? 1 : 0) - e.feet) * Math.min(1, dt * 5); e.tail += ((dancing || v.state.mood > 70 ? 1 : 0) - e.tail) * Math.min(1, dt * 4);
      e.talk = now < v.talkUntil ? Math.max(0, Math.sin(this.t * 22)) * 0.6 : 0;
      e.earWiggle = now < v.wiggleUntil ? 1 : 0;
      const wantFlip = this.flipped.has(v) ? 1 : 0; e.flip += (wantFlip - e.flip) * Math.min(1, dt * 6);
      v.rig.pose(v.motor.pos, e, this.t);
    }
    this.secAcc += dt; if (this.secAcc >= 1) { this.secAcc -= 1; this.second(); }
    this.saveAcc += dt; if (this.saveAcc > 5) { this.saveAcc = 0; void this.saveAll(); }
    if (this.micAnalyser) this.pollMic();
    this.controls.update(); this.renderer.render(this.scene, this.camera);
  }
  flipped = new Set<ToyView>();

  second() {
    const now = Date.now();
    for (const v of this.views) {
      const s = v.state; const wasSick = s.sick;
      applyElapsed(s, 1000 * this.speed, Infinity); s.lastSeen = now;
      if (s.hunger >= 99.5) v.starveMs += 1000 * this.speed; else v.starveMs = 0;
      if (!s.sick && v.starveMs > 2 * HOUR) { s.sick = true; s.cureFeeds = 3; this.say('', 3000, `${s.name} feels sick. Feed it a few times.`); }
      if (s.sick && !wasSick) v.motor.play('sick');
      if (s.sleeping && !v.wasSleeping) v.motor.play('sleep');
      if (!s.sleeping && v.wasSleeping) { v.motor.play('wake'); }
      v.wasSleeping = s.sleeping;
      if (s.sleeping) { if (--v.nextSnore <= 0) { v.nextSnore = 4; if (!this.covered || true) this.voice.snore(); } continue; }
      if (--v.nextBlink <= 0 && !v.motor.busy && !s.sick) { v.motor.play('blink'); v.nextBlink = 2 + rnd() * 4; }
      if (--v.nextIdle <= 0) {
        v.nextIdle = 25 + rnd() * 40;
        if (s.hunger > 70) { v.motor.play('upset'); this.talk(v, utter(s, 'feed', rnd, 2)); this.say(s.learned.includes('hungry') ? 'HUNGRY' : '…hungry?', 2000); }
        else if (s.mood > 55 && !v.motor.busy) { const u = utter(s, 'tummy', rnd); v.motor.play('happy'); this.talk(v, u); }
      }
      if (this.covered && now - this.coverSince > 3000 && !s.sleeping) { /* handled in cover() */ }
    }
    if (this.friendOn && this.views.length === 2 && this.views.every(v => !v.state.sleeping) && rnd() < 0.02) this.ir();
    this.refreshHud();
  }

  async saveAll() { const now = Date.now(); for (const v of this.views) { v.state.lastSeen = now; await this.store.putToy(v.state); } await this.store.setMeta('active', this.cur?.state.id ?? ''); await this.store.setMeta('speed', this.speed); }

  // ---- input -----------------------------------------------------------
  pick(e: PointerEvent): { view: ToyView; part: string; point: THREE.Vector3 } | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    for (const view of this.views) {
      const hit = this.ray.intersectObject(view.rig.root, true).find(h => (h.object as THREE.Mesh).isMesh && !h.object.userData.shell);
      if (hit) return { view, part: ToyRig.partOf(hit.object), point: view.rig.pivot.worldToLocal(hit.point.clone()) };
    }
    return null;
  }
  pointerDown = (e: PointerEvent) => {
    this.voice.ensure();
    const h = this.pick(e); if (!h) return;
    this.active = this.views.indexOf(h.view); this.refreshUI();
    const { view, part, point } = h;
    this.controls.enabled = false; this.renderer.domElement.setPointerCapture(e.pointerId);
    this.drag = { view, moved: 0, x: e.clientX, y: e.clientY, part };
    if (part === 'Tummy') this.event('tummy', view);
    else if (part === 'Tongue' || part === 'BeakBottom') this.event('feed', view);
    else if (part === 'BackSwitch' || part === 'Tail' || (part === 'Body' && point.z < -0.35)) this.event('back', view);
    else if (part === 'Ear') { view.wiggleUntil = performance.now() + 700; this.event('poke', view); }
    else if (part === 'Eyeball' || part === 'Lid' || part === 'Pupil' || part === 'Mask' || part === 'BeakTop') { view.motor.play('blink'); this.event('poke', view); }
    else if (part === 'LightSensor') { this.setCover(!this.covered); }
  };
  pointerMove = (e: PointerEvent) => {
    const d = this.drag; if (!d) return;
    const dist = Math.hypot(e.clientX - d.x, e.clientY - d.y); d.x = e.clientX; d.y = e.clientY; d.moved += dist; d.view.tickleDist += dist;
    if (d.view.tickleDist > 220 && performance.now() - d.view.lastTickle > 450) {
      const h = this.pick(e); if (h && h.view === d.view) { d.view.tickleDist = 0; d.view.lastTickle = performance.now(); this.event('tickle', d.view); }
    }
  };
  pointerUp = () => { this.drag = null; this.controls.enabled = true; };

  setCover(on: boolean) {
    if (on === this.covered) return; this.covered = on; $('[data-act=light]').classList.toggle('on', on); this.coverSince = Date.now();
    if (on) { setTimeout(() => { if (this.covered) this.views.forEach(v => this.event('dark', v)); }, 3000); this.say('', 2500, 'light sensor covered…'); }
    else this.views.forEach(v => v.state.sleeping && this.event('light', v));
  }
  act(a: string) {
    this.voice.ensure(); const v = this.cur;
    switch (a) {
      case 'tummy': this.event('tummy'); break; case 'back': this.event('back'); break;
      case 'tickle': this.event('tickle'); break; case 'feed': this.event('feed'); break;
      case 'flip': if (v) { if (this.flipped.has(v)) { this.flipped.delete(v); this.event('unflip', v); } else { this.flipped.add(v); this.event('flip', v); } $('[data-act=flip]').classList.toggle('on', this.flipped.has(v)); } break;
      case 'light': this.setCover(!this.covered); break;
      case 'clap': this.voice.clap(); this.views.forEach(x => this.event('loud', x)); break;
      case 'dance': if (this.danceOn) this.stopDance(); else { if (this.seq.playing === false) this.seq.track = (this.seq.track + 1) % TRACKS.length; this.startDance(); this.say('', 2500, '♪ ' + TRACKS[this.seq.track].name); } break;
      case 'ir': this.ir(); break;
    }
  }
  bindUI() {
    const c = this.renderer.domElement;
    c.addEventListener('pointerdown', this.pointerDown); c.addEventListener('pointermove', this.pointerMove); c.addEventListener('pointerup', this.pointerUp); c.addEventListener('pointercancel', this.pointerUp);
    document.querySelectorAll<HTMLButtonElement>('#bar button').forEach(b => b.addEventListener('click', () => this.act(b.dataset.act!)));
    const keys: Record<string, string> = { t: 'tummy', b: 'back', k: 'tickle', f: 'feed', u: 'flip', l: 'light', c: 'clap', d: 'dance', i: 'ir' };
    addEventListener('keydown', e => { if ((e.target as HTMLElement).tagName === 'INPUT' || $<HTMLDialogElement>('#dlg').open) return; const a = keys[e.key.toLowerCase()]; if (a) this.act(a); });
    $('#b-adopt').onclick = () => this.adoptDialog(false);
    $('#b-scene').onclick = () => this.setScene(this.sceneName === 'bedroom' ? 'picnic' : 'bedroom');
    $('#b-friend').onclick = () => void this.toggleFriend();
    $('#b-menu').onclick = () => this.menuDialog();
    addEventListener('pagehide', () => void this.saveAll()); document.addEventListener('visibilitychange', () => document.hidden && void this.saveAll());
  }

  // ---- UI --------------------------------------------------------------
  refreshUI() {
    $('#tabs').innerHTML = '';
    this.views.forEach((v, i) => { const b = document.createElement('button'); b.textContent = v.state.name; b.className = i === this.active ? 'sel' : ''; b.onclick = () => { this.active = i; this.refreshUI(); }; $('#tabs').append(b); });
    $('#b-friend').textContent = 'Friend toy: ' + (this.friendOn ? 'on' : 'off'); $('#b-friend').classList.toggle('on', this.friendOn);
    this.refreshHud();
  }
  refreshHud() {
    const v = this.cur; if (!v) return; const s = v.state; const lvl = englishLevel(s);
    const meter = (n: string, val: number, col: string) => `${n}<div class="meter"><i style="width:${val.toFixed(0)}%;background:${col}"></i></div>`;
    $('#hud').innerHTML = `<h3 id="h-name" title="Rename">${esc(s.name)} ✎</h3>${EDITIONS[s.edition].label} · ${paletteById(s.palette).label}<br>age ${ageDays(s).toFixed(1)} days · feeling <b>${status(s)}</b><br><br>`
      + meter('Fed', 100 - s.hunger, '#7be07b') + meter('Mood', s.mood, '#ffd84a') + meter('Energy', s.energy, '#6aa8ff') + meter(`English ${(lvl * 100).toFixed(0)}%`, lvl * 100, '#ff8fc8')
      + `Words learned ${s.learned.length}/${WORDS.length}<div class="words">${s.learned.map(w => `<span>${w}</span>`).join('') || '<span>just babble so far</span>'}</div>`
      + (s.stats.eggs.length ? `<br>Secrets found: ${s.stats.eggs.length}<div class="words">${s.stats.eggs.map(w => `<span>${w.replace(/-/g, ' ')}</span>`).join('')}</div>` : '')
      + `<div class="row"><select id="h-pal">${PALETTES.map(p => `<option value="${p.id}" ${p.id === s.palette ? 'selected' : ''}>${p.label}</option>`).join('')}</select></div>`;
    $('#h-name').onclick = () => { const n = prompt('Name your toy', s.name); if (n && n.trim()) { s.name = n.trim().slice(0, 24); this.refreshUI(); void this.saveAll(); } };
    ($('#h-pal') as HTMLSelectElement).onchange = e => { s.palette = (e.target as HTMLSelectElement).value; v.rig.look(paletteById(s.palette), EDITIONS[s.edition]); void this.saveAll(); };
  }
  adoptDialog(first: boolean) {
    const d = $<HTMLDialogElement>('#dlg'); let ed: EditionId = 'classic'; let pal = PALETTES[0].id;
    const draw = () => {
      d.innerHTML = `<h2 style="margin-top:0">${first ? 'Welcome to Nig-Fluff!' : 'Adopt a new toy'}</h2><p>Pick an edition and a fur colour.</p>
      <div class="cards">${EDITION_IDS.map(id => `<div class="card ${id === ed ? 'sel' : ''}" data-ed="${id}"><b>${EDITIONS[id].label}</b><br><small>${EDITIONS[id].blurb}</small></div>`).join('')}</div>
      <div class="sw">${PALETTES.map(p => `<b class="${p.id === pal ? 'sel' : ''}" data-pal="${p.id}" title="${p.label}" style="background:linear-gradient(135deg,${p.fur} 55%,${p.patternColor} 56%,${p.patternColor} 70%,${p.belly} 71%)"></b>`).join('')}</div>
      <label>Name <input id="d-name" type="text" maxlength="24" value="${NAMES[Math.floor(rnd() * NAMES.length)]}"></label>
      <div class="row"><button id="d-ok">Adopt</button>${first ? '' : '<button id="d-cancel">Cancel</button>'}</div>`;
      d.querySelectorAll<HTMLElement>('[data-ed]').forEach(el => el.onclick = () => { const n = (d.querySelector('#d-name') as HTMLInputElement).value; ed = el.dataset.ed as EditionId; draw(); (d.querySelector('#d-name') as HTMLInputElement).value = n; });
      d.querySelectorAll<HTMLElement>('[data-pal]').forEach(el => el.onclick = () => { const n = (d.querySelector('#d-name') as HTMLInputElement).value; pal = el.dataset.pal!; draw(); (d.querySelector('#d-name') as HTMLInputElement).value = n; });
      (d.querySelector('#d-cancel') as HTMLElement | null)?.addEventListener('click', () => d.close());
      (d.querySelector('#d-ok') as HTMLElement).onclick = async () => {
        const name = (d.querySelector('#d-name') as HTMLInputElement).value.trim() || 'Fluff';
        const s = createToy({ id: uid(), name, edition: ed, palette: pal, now: Date.now() });
        await this.store.putToy(s); this.saved.push(s);
        for (const v of this.views.splice(0)) this.scene.remove(v.rig.root);
        this.friendOn = false; this.active = 0; this.addView(s); this.layout(); await this.saveAll(); this.refreshUI(); d.close();
        this.say('mibo… zup?', 3000, 'Say hello! Click the tummy.'); this.voice.ensure();
      };
    };
    draw(); d.oncancel = e => { if (first) e.preventDefault(); }; d.showModal();
  }
  menuDialog() {
    const d = $<HTMLDialogElement>('#dlg');
    const toys = this.saved.map(t => `<option value="${t.id}">${esc(t.name)} (${EDITIONS[t.edition].label})</option>`).join('');
    d.innerHTML = `<h2 style="margin-top:0">Menu</h2>
      <label>Switch to saved toy <select id="m-toy">${toys}</select> <button id="m-load">Load</button> <button id="m-del">Delete</button></label>
      <label>Time speed <select id="m-speed"><option value="1">Real time (x1)</option><option value="10">Lively (x10)</option><option value="60">Fast (x60)</option></select></label>
      <label><input id="m-mute" type="checkbox"> Mute sound</label>
      <label><input id="m-speech" type="checkbox" checked> Use the browser voice for learned English words</label>
      <label><input id="m-mic" type="checkbox" ${this.micOn ? 'checked' : ''}> Listen with the microphone (loud sounds count as claps)</label>
      <div class="row"><button id="m-exp">Export saves (JSON)</button><button id="m-imp">Import saves…</button><input id="m-file" type="file" accept="application/json" hidden></div>
      <p style="font-size:12px;opacity:.7">Saves live in this browser (IndexedDB). Time away counts for up to 12 hours.</p>
      <div class="row"><button id="m-close">Close</button></div>`;
    (d.querySelector('#m-speed') as HTMLSelectElement).value = String(this.speed);
    (d.querySelector('#m-speed') as HTMLSelectElement).onchange = e => { this.speed = Number((e.target as HTMLSelectElement).value); void this.store.setMeta('speed', this.speed); };
    (d.querySelector('#m-mute') as HTMLInputElement).onchange = e => (this.voice.muted = (e.target as HTMLInputElement).checked);
    (d.querySelector('#m-speech') as HTMLInputElement).onchange = e => (this.voice.useSpeech = (e.target as HTMLInputElement).checked);
    (d.querySelector('#m-mic') as HTMLInputElement).onchange = e => void this.setMic((e.target as HTMLInputElement).checked);
    (d.querySelector('#m-load') as HTMLElement).onclick = async () => {
      const id = (d.querySelector('#m-toy') as HTMLSelectElement).value; await this.saveAll(); this.saved = await this.store.listToys(); const s = this.saved.find(t => t.id === id); if (!s) return;
      for (const v of this.views.splice(0)) this.scene.remove(v.rig.root); this.friendOn = false; this.catchUp(s, Date.now()); this.active = 0; this.addView(s); this.layout(); this.refreshUI(); d.close();
    };
    (d.querySelector('#m-del') as HTMLElement).onclick = async () => {
      const id = (d.querySelector('#m-toy') as HTMLSelectElement).value; if (this.views.some(v => v.state.id === id) || !confirm('Delete this saved toy for good?')) { if (this.views.some(v => v.state.id === id)) alert('Load a different toy first.'); return; }
      await this.store.deleteToy(id); this.saved = await this.store.listToys(); d.close();
    };
    (d.querySelector('#m-exp') as HTMLElement).onclick = async () => { await this.saveAll(); const blob = new Blob([JSON.stringify(await this.store.exportAll(), null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `nig-fluff-save-${new Date().toISOString().slice(0, 10)}.json`; a.click(); };
    const file = d.querySelector('#m-file') as HTMLInputElement; (d.querySelector('#m-imp') as HTMLElement).onclick = () => file.click();
    file.onchange = async () => { const f = file.files?.[0]; if (!f) return; try { const n = await this.store.importAll(await f.text()); this.saved = await this.store.listToys(); alert(`Imported ${n} toy(s). Use "Switch to saved toy" to load them.`); d.close(); } catch (err) { alert('Import failed: ' + (err as Error).message); } };
    (d.querySelector('#m-close') as HTMLElement).onclick = () => d.close(); d.showModal();
  }
  async setMic(on: boolean) {
    if (!on) { this.releaseMic(); this.micOn = false; return; }
    // Plain HTTP over the LAN is not a secure context, so browsers hide mediaDevices there.
    if (!navigator.mediaDevices?.getUserMedia) {
      this.micOn = false;
      const box = document.querySelector<HTMLInputElement>('#m-mic'); if (box) box.checked = false;
      this.say('', 5000, 'Microphone needs HTTPS or localhost, so it is unavailable on this plain HTTP address. Use the Clap button instead.');
      return;
    }
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.releaseMic();
      const c = this.voice.ensure(); const an = c.createAnalyser(); an.fftSize = 512;
      const src = c.createMediaStreamSource(st); src.connect(an);
      this.micStream = st; this.micSource = src; this.micAnalyser = an; this.micOn = true;
    }
    catch { this.releaseMic(); this.say('', 3000, 'Microphone not allowed. Use the Clap button.'); this.micOn = false; }
  }
  /** Stop every microphone track so the browser mic indicator goes off and the device is released. */
  releaseMic() {
    try { this.micSource?.disconnect(); } catch { /* already disconnected */ }
    this.micStream?.getTracks().forEach(tr => tr.stop());
    this.micStream = undefined; this.micSource = undefined; this.micAnalyser = undefined;
  }
  pollMic() {
    const a = this.micAnalyser!; const buf = new Uint8Array(a.fftSize); a.getByteTimeDomainData(buf);
    let sum = 0; for (const x of buf) { const d = (x - 128) / 128; sum += d * d; } const rms = Math.sqrt(sum / buf.length);
    if (rms > 0.18 && performance.now() > this.micCool) { this.micCool = performance.now() + 900; this.views.forEach(v => this.event('loud', v)); }
  }
}
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const fmtDur = (ms: number) => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };

new App().init().catch(e => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;top:60px;left:10px;color:#faa">${esc(String(e))}</pre>`); });
