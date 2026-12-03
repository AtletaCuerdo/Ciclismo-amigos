/**
 * Aspecto general (30-11): cielo ligero, curva de color y mancha de sombra de los bosques en el suelo.
 */
import * as THREE from 'three';
import { U } from './sombreado';

/** Cielo: foto de 8 bits (70 KB) con la curva v/(1+v), dibujada al final y solo donde no hay nada delante. */
const uCielo = { tCielo: { value: null as THREE.Texture | null }, uGiro: { value: new THREE.Vector2(1, 0) } };
export function crearCielo(tex: THREE.Texture) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  uCielo.tCielo.value = tex;
  const mat = new THREE.ShaderMaterial({
    uniforms: uCielo,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 vDir;
      void main() {
        vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
        vDir = transpose(mat3(viewMatrix)) * (v.xyz / v.w);
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }`,
    fragmentShader: `varying vec3 vDir; uniform sampler2D tCielo; uniform vec2 uGiro;
      void main() {
        vec3 d = normalize(vDir);
        d.xz = vec2(d.x * uGiro.x + d.z * uGiro.y, d.z * uGiro.x - d.x * uGiro.y);
        vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
        vec3 c = min(textureLod(tCielo, uv, 0.0).rgb, vec3(0.985));
        gl_FragColor = vec4(c / (1.0 - c), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // Grano de medio escalón: evita las bandas en el azul
        gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 200.0;
      }`,
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 0.5; // tras lo opaco (para no pintar lo que queda tapado) y antes de lo transparente
  m.name = 'cielo';
  return m;
}
export const girarCielo = (a: number) => uCielo.uGiro.value.set(Math.cos(-a), Math.sin(-a));

/** Curva de película propia: la ACES de siempre, con colores algo más vivos, sombras frías y luces cálidas. */
export function curvaDeColor() {
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
	vec3 c = ACESFilmicToneMapping( color );
	float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
	c = mix( vec3( l ), c, 1.09 );
	c *= mix( vec3( 0.965, 0.99, 1.04 ), vec3( 1.03, 1.0, 0.955 ), smoothstep( 0.02, 0.5, l ) );
	return clamp( c, 0.0, 1.0 );
}`,
  );
}

/**
 * Mancha de los bosques: un mapa de toda la vuelta con lo tapado que está el suelo por las copas. Lo usan el
 * terreno y la hierba: los árboles lejanos (sin sombra propia) dejan de parecer pegados encima del prado.
 */
export function crearManchas(caja: THREE.Box2, arboles: { x: number; z: number; alto: number; v: number }[]) {
  const t = caja.getSize(new THREE.Vector2());
  const paso = Math.max(2.5, Math.max(t.x, t.y) / 2048);
  const W = Math.ceil(t.x / paso), H = Math.ceil(t.y / paso);
  const f = new Float32Array(W * H);
  for (const a of arboles) {
    // Radio de la copa: los chopos (2 y 3) son estrechos
    const r = (a.v === 2 || a.v === 3 ? a.alto * 0.16 : a.alto * 0.42) / paso;
    const cx = (a.x - caja.min.x) / paso, cy = (a.z - caja.min.y) / paso;
    const R = r * 1.5 + 0.5;
    for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(H - 1, cy + R); y++)
      for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(W - 1, cx + R); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / R;
        if (d < 1) f[y * W + x] = 1 - (1 - f[y * W + x]) * (1 - 0.85 * (1 - d * d) ** 1.5);
      }
  }
  const b = new Uint8Array(W * H);
  for (let i = 0; i < f.length; i++) b[i] = f[i] * 255;
  soltarManchas();
  const tex = new THREE.DataTexture(b, W, H, THREE.RedFormat);
  tex.unpackAlignment = 1;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  U.tManchas.value = tex;
  U.uManchas.value.set(caja.min.x, caja.min.y, 1 / (W * paso), 1 / (H * paso));
}
const vacia = U.tManchas.value;
export function soltarManchas() {
  if (U.tManchas.value !== vacia) U.tManchas.value.dispose();
  U.tManchas.value = vacia;
}
