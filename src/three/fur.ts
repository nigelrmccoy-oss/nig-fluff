import * as THREE from 'three';
import type { Palette } from '../core/editions';

let noiseTex: THREE.DataTexture | undefined;
export function furNoise(): THREE.DataTexture {
  if (noiseTex) return noiseTex;
  const n = 128, d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const v = Math.random() * 255; d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  noiseTex = new THREE.DataTexture(d, n, n); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.needsUpdate = true;
  return noiseTex;
}

/** Colour map for the fur: solid, spots or stripes. */
export function patternTexture(p: Palette): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d')!;
  g.fillStyle = p.fur; g.fillRect(0, 0, 512, 256);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = p.patternColor;
  if (p.pattern === 'spots') for (let i = 0; i < 70; i++) { g.beginPath(); g.ellipse(rnd() * 512, rnd() * 256, 8 + rnd() * 14, 6 + rnd() * 10, rnd() * 3, 0, 7); g.fill(); }
  if (p.pattern === 'stripes') for (let x = 0; x < 512; x += 36) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 14, 0); g.lineTo(x + 8, 256); g.lineTo(x - 6, 256); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}

export interface FurLook { map: THREE.Texture; tip: THREE.Color; tipAmt: number }

/** One shell layer: the same mesh pushed out along its normals with random strands cut out. */
export function shellMaterial(look: FurLook, layer: number, len: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: look.map, roughness: 1, metalness: 0 });
  m.customProgramCacheKey = () => 'fur-shell';
  m.onBeforeCompile = sh => {
    sh.uniforms.uLayer = { value: layer }; sh.uniforms.uLen = { value: len }; sh.uniforms.uNoise = { value: furNoise() };
    sh.uniforms.uTip = { value: look.tip }; sh.uniforms.uTipAmt = { value: look.tipAmt };
    sh.vertexShader = 'uniform float uLayer; uniform float uLen;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(objectNormal) * uLen * uLayer;');
    sh.fragmentShader = 'uniform float uLayer; uniform sampler2D uNoise; uniform vec3 uTip; uniform float uTipAmt;\n' + sh.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n float nz = texture2D(uNoise, vMapUv * 9.0).r;\n if (nz < uLayer * 0.92 + 0.04) discard;\n diffuseColor.rgb = mix(diffuseColor.rgb, uTip, uLayer * uTipAmt);\n diffuseColor.rgb *= mix(0.8, 1.15, uLayer);');
  };
  return m;
}
