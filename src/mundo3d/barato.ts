/**
 * Vía de dibujo para gráficas flojas (portátiles con gráfica integrada, tabletas): la misma escena con la
 * luz mucho más barata por píxel. En una Intel UHD 620 la mitad del tiempo se iba en eso.
 *  - Materiales del mundo: de MeshStandard (reflejos y cielo por píxel) a MeshLambert, con la luz del cielo
 *    resumida en 9 números (armónicos esféricos, sacados de la misma foto): casi el mismo aspecto.
 *  - El ruido (manchas de la pradera, asfalto…) sale de una textura en vez de calcularse.
 *  - Sombras con 4 lecturas en vez de 16.
 * Los ciclistas no cambian. Se decide una vez, al arrancar.
 */
import * as THREE from 'three';
import { GLSL_RUIDO } from './sombreado';

const SH = new THREE.SphericalHarmonics3();
const uSH = { value: SH.coefficients };
const uGiroSH = { value: new THREE.Vector2(1, 0) };
export const girarCieloBarato = (g: number) => uGiroSH.value.set(Math.cos(-g), Math.sin(-g));

/** Resume la luz de la foto del cielo (equirrectangular, RGBA) en armónicos esféricos. */
export function resumirCielo(d: Float32Array, w: number, h: number, intensidad: number) {
  SH.set(SH.coefficients.map(() => new THREE.Vector3()));
  const c = new THREE.Vector3();
  const base: number[] = new Array(9);
  const dir = new THREE.Vector3();
  const paso = Math.max(1, Math.floor(h / 512));
  let peso = 0;
  for (let y = 0; y < h; y += paso) {
    const te = (0.5 - (y + 0.5) / h) * Math.PI;
    const ct = Math.cos(te);
    for (let x = 0; x < w; x += paso) {
      const fi = ((x + 0.5) / w - 0.5) * Math.PI * 2;
      dir.set(ct * Math.cos(fi), Math.sin(te), ct * Math.sin(fi));
      const k = (y * w + x) * 4;
      // (con el sol incluido, como hace el cielo de siempre: es lo que da calidez al ambiente)
      c.set(Math.min(d[k], 65000), Math.min(d[k + 1], 65000), Math.min(d[k + 2], 65000));
      THREE.SphericalHarmonics3.getBasisAt(dir, base);
      for (let j = 0; j < 9; j++) SH.coefficients[j].addScaledVector(c, base[j] * ct);
      peso += ct;
    }
  }
  SH.scale(((4 * Math.PI) / peso) * intensidad);
  uSH.value = SH.coefficients;
}

let texRuido: THREE.DataTexture | null = null;
function texturaRuido() {
  if (texRuido) return texRuido;
  const N = 256;
  const d = new Uint8Array(N * N);
  const fr = (x: number) => x - Math.floor(x);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      // El mismo hash12 de sombreado.ts
      let a = fr(x * 0.1031), b = fr(y * 0.1031), c = fr(x * 0.1031);
      const k = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
      a += k; b += k; c += k;
      d[y * N + x] = Math.floor(fr((a + b) * c) * 255.99);
    }
  texRuido = new THREE.DataTexture(d, N, N, THREE.RedFormat);
  texRuido.wrapS = texRuido.wrapT = THREE.RepeatWrapping;
  texRuido.minFilter = texRuido.magFilter = THREE.LinearFilter;
  texRuido.needsUpdate = true;
  return texRuido;
}
const RUIDO_TEXTURA = GLSL_RUIDO.replace(
  /float ruido\(vec2 p\) \{[\s\S]*?\n\}/,
  `uniform sampler2D tRuidoRC;
float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  return texture2D(tRuidoRC, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0).r;
}`,
);

/** Sombras con 4 lecturas (llamar antes de que se compile nada). */
export function sombrasBaratas() {
  const t = THREE.ShaderChunk.shadowmap_pars_fragment;
  const i = t.indexOf('vec2 uv = shadowCoord.xy;');
  const j = t.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
  if (i < 0 || j < 0) return console.warn('Sombras baratas: three.js ha cambiado');
  THREE.ShaderChunk.shadowmap_pars_fragment =
    t.slice(0, i) +
    /* glsl */ `vec2 uv = shadowCoord.xy - 0.5 * texelSize;
			vec2 f = fract( uv * shadowMapSize );
			uv = ( floor( uv * shadowMapSize ) + 0.5 ) * texelSize;
			shadow = mix(
				mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ), f.x ),
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ), texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ), f.x ),
				f.y );

		` +
    t.slice(j);
}

const hechos = new WeakMap<THREE.Material, THREE.MeshLambertMaterial>();
function lambert(m: THREE.MeshStandardMaterial) {
  let l = hechos.get(m);
  if (l) return l;
  l = new THREE.MeshLambertMaterial({
    map: m.map, color: m.color, vertexColors: m.vertexColors, side: m.side, alphaTest: m.alphaTest, flatShading: m.flatShading,
    emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, fog: m.fog,
    normalMap: m.normalMap, normalScale: m.normalScale, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor,
    polygonOffsetUnits: m.polygonOffsetUnits, depthWrite: m.depthWrite,
  });
  l.name = m.name;
  l.userData = m.userData;
  const antes = m.onBeforeCompile;
  l.onBeforeCompile = (sh, r) => {
    antes.call(m, sh, r);
    sh.uniforms.uSH = uSH;
    sh.uniforms.uGiroSH = uGiroSH;
    sh.uniforms.tRuidoRC = { value: texturaRuido() };
    sh.vertexShader = sh.vertexShader.replace(GLSL_RUIDO, RUIDO_TEXTURA);
    sh.fragmentShader = sh.fragmentShader
      .replace(GLSL_RUIDO, RUIDO_TEXTURA)
      .replace('#include <common>', '#include <common>\nuniform vec3 uSH[9]; uniform vec2 uGiroSH; float roughnessFactor = 1.0;')
      // El brillo suave que todo material mate tiene (2 %): en colores oscuros (hierba, hojas) es media luz
      .replace('#include <lights_lambert_fragment>', `#include <lights_lambert_fragment>
material.diffuseColor += vec3(0.018);`)
      .replace(
        '#include <lights_fragment_maps>',
        `{
  vec3 nM = inverseTransformDirection(normal, viewMatrix);
  nM.xz = vec2(nM.x * uGiroSH.x + nM.z * uGiroSH.y, nM.z * uGiroSH.x - nM.x * uGiroSH.y);
  irradiance += max(shGetIrradianceAt(nM, uSH), vec3(0.0));
}
#include <lights_fragment_maps>`,
      );
  };
  const clave = m.customProgramCacheKey.bind(m);
  l.customProgramCacheKey = () => 'barato|' + clave();
  hechos.set(m, l);
  return l;
}

/** Cambia los materiales del mundo por los baratos (metales, cristales y agua se quedan como están). */
export function abaratar(raiz: THREE.Object3D) {
  const uno = (x: THREE.Material) => {
    const m = x as THREE.MeshStandardMaterial & { isMeshPhysicalMaterial?: boolean };
    if (!m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.metalness > 0.3 || m.roughness < 0.3 || m.transparent) return x;
    return lambert(m);
  };
  raiz.traverse((o) => {
    const malla = o as THREE.Mesh;
    if (!malla.isMesh) return;
    malla.material = Array.isArray(malla.material) ? malla.material.map(uno) : uno(malla.material);
  });
}

/**
 * Sombra de cada ciclista en el suelo (una mancha suave alargada hacia donde manda el sol): en esta vía el mapa
 * de sombras solo lleva lo que no se mueve y se rehace cada pocos metros, no en cada imagen.
 */
export class SombrasCiclistas {
  readonly malla: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private x = new THREE.Vector3();
  private y = new THREE.Vector3();
  private z = new THREE.Vector3();
  constructor(max: number) {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      // Ruedas y cuerpo: una mancha larga fina más otra ancha en el centro
      fragmentShader: `varying vec2 v; void main(){
        float ruedas = (1.0 - smoothstep(0.55, 1.0, abs(v.x))) * (1.0 - smoothstep(0.05, 0.5, abs(v.y + 0.45)));
        float cuerpo = 1.0 - smoothstep(0.25, 1.0, length(v * vec2(1.5, 1.05) + vec2(0.0, -0.05)));
        gl_FragColor = vec4(0.01, 0.012, 0.02, 0.5 * max(ruedas * 0.75, cuerpo));
      }`,
    });
    this.malla = new THREE.InstancedMesh(g, mat, max);
    this.malla.frustumCulled = false;
    this.malla.renderOrder = 1;
    this.malla.count = 0;
    this.malla.name = 'sombras-ciclistas';
  }
  /** @param sol dirección hacia el sol @param lista ciclistas visibles (su raíz) */
  poner(sol: THREE.Vector3, lista: THREE.Object3D[]) {
    let n = 0;
    const alto = 1.45; // hasta dónde llega la sombra del casco
    const sx = (-sol.x / Math.max(0.25, sol.y)) * alto, sz = (-sol.z / Math.max(0.25, sol.y)) * alto;
    for (const r of lista) {
      if (n >= this.malla.instanceMatrix.count) break;
      const a = r.rotation.y;
      // x: a lo largo de la bici · z: hacia donde cae la sombra (con un ancho mínimo si cae a lo largo)
      this.x.set(Math.cos(a), 0, -Math.sin(a));
      const lx = -this.x.z, lz = this.x.x;
      let lado = sx * lx + sz * lz;
      const largo = sx * this.x.x + sz * this.x.z;
      if (Math.abs(lado) < 0.55) lado = lado < 0 ? -0.55 : 0.55;
      this.z.set(lx * lado + this.x.x * largo, 0, lz * lado + this.x.z * largo).negate();
      this.y.set(0, 1, 0);
      this.m.makeBasis(this.x.multiplyScalar(2.0), this.y, this.z.multiplyScalar(1.25));
      this.m.setPosition(r.position.x - this.z.x * 0.4, r.position.y + 0.025, r.position.z - this.z.z * 0.4);
      this.malla.setMatrixAt(n++, this.m);
    }
    this.malla.count = n;
    this.malla.instanceMatrix.needsUpdate = true;
  }
}
