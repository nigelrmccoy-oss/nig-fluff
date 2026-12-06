import * as THREE from 'three';
import type { Edition, Palette } from '../core/editions';
import { camPose } from './motor';
import { patternTexture, shellMaterial } from './fur';

const SHELLED: Record<string, { layers: number; len: number }> = {
  Body: { layers: 16, len: 0.07 }, Tail: { layers: 8, len: 0.05 }, EarL: { layers: 8, len: 0.045 }, EarR: { layers: 8, len: 0.045 },
  ArmL: { layers: 6, len: 0.04 }, ArmR: { layers: 6, len: 0.04 }, Crest: { layers: 5, len: 0.04 }, CrestTuft0: { layers: 4, len: 0.03 }, CrestTuft1: { layers: 4, len: 0.03 },
};
const BASE_Y = 1.1; // body centre height in the model

export interface Extras { bob: number; squash: number; arms: number; feet: number; tail: number; flip: number; talk: number; earWiggle: number; look: number }
export const zeroExtras = (): Extras => ({ bob: 0, squash: 0, arms: 0, feet: 0, tail: 0, flip: 0, talk: 0, earWiggle: 0, look: 0 });

/** A placed toy: loads colours, builds fur shells, and poses the named parts from the cam position. */
export class ToyRig {
  root = new THREE.Group();
  pivot = new THREE.Group();
  model: THREE.Object3D;
  nodes = new Map<string, THREE.Object3D>();
  private base = new Map<string, THREE.Quaternion>();
  private basePos = new Map<string, THREE.Vector3>();
  private body?: THREE.Mesh;
  edition!: Edition;

  constructor(src: THREE.Object3D, public palette: Palette, edition: Edition) {
    this.model = src.clone(true);
    this.model.position.y = -BASE_Y;
    this.pivot.position.y = BASE_Y; this.pivot.add(this.model); this.root.add(this.pivot);
    this.model.traverse(o => {
      this.nodes.set(o.name, o); this.base.set(o.name, o.quaternion.clone()); this.basePos.set(o.name, o.position.clone());
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.material = (m.material as THREE.Material).clone(); m.userData.part = this.partOf(o); m.castShadow = true; }
    });
    this.body = this.nodes.get('Body') as THREE.Mesh;
    this.look(palette, edition);
  }
  private partOf(o: THREE.Object3D): string { return o.name.replace(/(Inner)?[LR]$/, '').replace(/^Toe.*/, 'Foot'); }

  /** (Re)apply colours, fur and edition traits. */
  look(p: Palette, ed: Edition) {
    this.palette = p; this.edition = ed;
    for (const o of [...this.nodes.values()]) if (o.userData.shell) o.parent?.remove(o);
    const map = patternTexture(p);
    const tip = new THREE.Color(p.pattern === 'tipped' ? p.patternColor : p.fur).offsetHSL(0, 0, p.pattern === 'tipped' ? 0 : 0.1);
    const furLook = { map, tip, tipAmt: p.pattern === 'tipped' ? 0.85 : 0.5 };
    const col = (hex: string) => new THREE.Color(hex);
    const byName: Record<string, string> = { belly: p.belly, mask: p.belly, ear_inner: p.inner, beak: p.beak, feet: p.feet, pupil: p.iris };
    this.model.traverse(o => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat.name === 'fur') { mat.map = map; mat.color.set('#ffffff'); mat.roughness = 1; }
      else if (mat.name === 'lid') { mat.color.set(p.fur); mat.side = THREE.DoubleSide; }
      else if (byName[mat.name]) { mat.color.set(col(byName[mat.name])); if (mat.name === 'belly' || mat.name === 'mask') { mat.emissive = col(byName[mat.name]); mat.emissiveIntensity = 0.28; } }
      if (mat.name === 'eyewhite' || mat.name === 'pupil') { mat.roughness = 0.08; mat.metalness = 0.1; }
      if (mat.name === 'glint') { mat.emissive = new THREE.Color('#ffffff'); mat.emissiveIntensity = 2; mat.color.set('#ffffff'); }
      mat.needsUpdate = true;
    });
    for (const [name, cfg] of Object.entries(SHELLED)) {
      const n = this.nodes.get(name) as THREE.Mesh | undefined; if (!n || !n.isMesh) continue;
      for (let k = 1; k <= cfg.layers; k++) {
        const s = new THREE.Mesh(n.geometry, shellMaterial(furLook, k / cfg.layers, cfg.len));
        s.userData.shell = true; s.userData.part = n.userData.part; s.raycast = () => {};
        if (n.morphTargetInfluences) { s.morphTargetInfluences = n.morphTargetInfluences; s.morphTargetDictionary = n.morphTargetDictionary; }
        n.add(s);
      }
    }
    for (const nm of ['Crest', 'CrestTuft0', 'CrestTuft1']) { const c = this.nodes.get(nm); if (c) c.visible = ed.crest; }
    this.root.scale.setScalar(ed.scale);
    for (const side of ['L', 'R']) {
      const eye = this.basePos.get('Eyeball' + side)!;
      for (const part of ['Eyeball', 'Lid']) this.nodes.get(part + side)!.scale.setScalar(ed.eyeScale);
      for (const part of ['Pupil', 'Glint']) {
        const n = this.nodes.get(part + side)!; const b = this.basePos.get(part + side)!;
        n.scale.setScalar(ed.eyeScale); n.position.copy(eye).add(b.clone().sub(eye).multiplyScalar(ed.eyeScale));
      }
    }
  }

  private rot(name: string, axis: 'x' | 'y' | 'z', ang: number) {
    const n = this.nodes.get(name); if (!n) return;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0), ang);
    n.quaternion.copy(this.base.get(name)!).multiply(q);
  }

  /** Pose every part. cam = motor position; ex = non-cam extras (bounce, squash, arms...). */
  pose(cam: number, ex: Extras, t: number) {
    const c = camPose(cam);
    const closed = Math.min(1, c.lidsClosed);
    for (const s of ['L', 'R']) {
      this.rot('Lid' + s, 'x', -(1 - closed) * 3.0);
      const sign = s === 'L' ? 1 : -1;
      this.rot('Ear' + s, 'z', sign * (c.earDroop * 0.9 - c.earUp * 0.2 + Math.sin(t * 40) * ex.earWiggle * 0.2));
      this.rot('Arm' + s, 'z', sign * (-0.1 + ex.arms * Math.sin(t * 9 + (s === 'L' ? 0 : Math.PI)) * 0.8));
      this.rot('Foot' + s, 'x', ex.feet * Math.max(0, Math.sin(t * 8 + (s === 'L' ? 0 : Math.PI))) * 0.5);
      const pu = this.nodes.get('Pupil' + s), pb = this.basePos.get('Pupil' + s);
      if (pu && pb) { pu.position.x = pb.x + ex.look * 0.03; }
    }
    this.rot('BeakBottom', 'x', Math.min(1, c.mouth + ex.talk) * 0.55);
    this.rot('Tail', 'y', Math.sin(t * 7) * ex.tail * 0.6);
    this.pivot.rotation.x = c.lean * (1 - ex.flip);
    this.pivot.rotation.z = ex.flip * Math.PI;
    this.root.position.y = ex.bob + ex.flip * 0.5;
    if (this.body?.morphTargetInfluences) this.body.morphTargetInfluences[0] = ex.squash;
    const sq = 1 - ex.squash * 0.1; this.model.scale.set(1 + ex.squash * 0.06, sq, 1 + ex.squash * 0.06);
    this.model.position.y = -BASE_Y * sq;
  }

  /** Which logical part did a ray hit? */
  static partOf(o: THREE.Object3D): string { return (o.userData.part as string) ?? o.name; }
}
