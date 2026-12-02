/**
 * Trozos de sombreador compartidos: ruido, viento en la vegetación, luz a través de las hojas
 * y normales "de copa" (sin dar la vuelta en la cara de atrás).
 */
import * as THREE from 'three';

/** Valores comunes a todos los materiales (se actualizan en cada fotograma). */
export const U = {
  uTiempo: { value: 0 },
  /** Dirección hacia el sol en coordenadas de cámara. */
  uSolVista: { value: new THREE.Vector3(0, 1, 0) },
  uColorSol: { value: new THREE.Color(1, 0.95, 0.85) },
  uCamara: { value: new THREE.Vector3() },
  /** Radio al que desaparece la hierba (m). */
  uRadioHierba: { value: 45 },
  /** Suelo tapado por las copas (aspecto.ts): textura y caja (x, z, 1/ancho, 1/alto). */
  tManchas: { value: new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat) as THREE.Texture },
  uManchas: { value: new THREE.Vector4(0, 0, 1, 1) },
};

/**
 * Sombras que se desvanecen con la distancia (de 45 a 70 m de la cámara) y en el borde del mapa
 * de sombras: así ni la sombra de un árbol que se acerca ni el límite de la zona con sombras
 * aparecen de golpe. Más allá de 75 m los árboles ya no dibujan sombra (ver vegetacion.ts).
 * Se cambia el trozo de three.js que calcula la sombra, para todos los materiales a la vez.
 */
const FIN_SOMBRA = 'return mix( 1.0, shadow, shadowIntensity );';
if (!THREE.ShaderChunk.shadowmap_pars_fragment.includes(FIN_SOMBRA)) console.warn('Fundido de sombras: three.js ha cambiado');
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  FIN_SOMBRA,
  /* glsl */ `float bordeSombra = min(min(shadowCoord.x, 1.0 - shadowCoord.x), min(shadowCoord.y, 1.0 - shadowCoord.y));
		float fundeSombra = smoothstep(0.0, 0.1, bordeSombra) * (1.0 - smoothstep(45.0, 70.0, length(vViewPosition)));
		return mix( 1.0, shadow, shadowIntensity * fundeSombra );`,
);

export const GLSL_RUIDO = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;

export type TipoVegetacion = 'corteza' | 'hojas' | 'hierba' | 'impostor';

/**
 * Añade viento, translucidez y normales de copa a un material de vegetación.
 * `flex`: cuánto se dobla por metro de altura (al cuadrado).
 */
export function vegetacion(material: THREE.Material, tipo: TipoVegetacion, flex: number) {
  // Árboles y matorrales: fundido entre niveles de detalle (ver Instancias.fundido en vegetacion.ts)
  const funde = tipo !== 'hierba';
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uFlex: { value: flex } });
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTiempo; uniform float uFlex; uniform vec3 uCamara; uniform float uRadioHierba;
${tipo === 'hierba' ? 'uniform sampler2D tManchas; uniform vec4 uManchas;' : ''}
${funde ? 'attribute float aFundido; varying float vFundido;' : ''}
${GLSL_RUIDO}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
${funde ? 'vFundido = aFundido;' : ''}
{
  vec3 ip = vec3(0.0);
  #ifdef USE_INSTANCING
  ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
  #endif
  float rafaga = 0.65 + 0.35 * ruido(ip.xz * 0.02 + vec2(uTiempo * 0.15, 0.0));
  float fase = uTiempo * 1.4 + ip.x * 0.05 + ip.z * 0.07;
  float h = max(transformed.y, 0.0);
  float dobla = h * h * uFlex * rafaga;
  transformed.x += (sin(fase) + 0.35 * sin(fase * 2.7)) * dobla;
  transformed.z += cos(fase * 0.83) * dobla * 0.6;
  ${tipo === 'hojas' ? 'transformed += normal * sin(uTiempo * 5.0 + dot(position, vec3(3.1, 1.7, 2.3))) * 0.035 * rafaga;' : ''}
  ${
    tipo === 'hierba'
      ? `float dCam = distance(ip.xz, uCamara.xz);
  transformed *= 1.0 - smoothstep(uRadioHierba * 0.7, uRadioHierba, dCam);
  // Bajo los árboles y hacia la raíz, más oscura (como si se taparan unas a otras)
  vColor.rgb *= 1.0 - 0.25 * textureLod(tManchas, (ip.xz - uManchas.xy) * uManchas.zw, 0.0).r;
  vColor.rgb *= mix(0.72, 1.14, smoothstep(0.0, 0.42, position.y));`
      : ''
  }
}`,
      );
    if (funde)
      // Trama de puntos fija en pantalla: la versión cercana pinta los puntos con valor < f y la
      // otra el resto, así entre las dos cubren cada píxel una sola vez (sin transparencias).
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vFundido;')
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
{
  float trama = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  ${tipo === 'hojas' ? '' : 'if (vFundido >= 0.0 ? trama >= vFundido : trama < -vFundido) discard;'}
}`,
        );
    if (tipo === 'impostor') return;
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uSolVista; uniform vec3 uColorSol;`,
      )
      // Cara de atrás con la misma normal que la de delante (copa iluminada como un volumen)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);')
      .replace(
        '#include <opaque_fragment>',
        `{
  vec3 V = normalize(vViewPosition);
  float atras = pow(max(dot(-V, uSolVista), 0.0), 3.0);
  outgoingLight += diffuseColor.rgb * uColorSol * atras * ${tipo === 'hierba' ? '0.4' : '0.6'};
}
#include <opaque_fragment>`,
      );
    if (tipo === 'hojas') {
      // Al alejarse, la textura se suaviza y las hojas con recorte "adelgazan": se compensa
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <alphatest_fragment>',
        `{
  vec2 dd = max(abs(dFdx(vMapUv)), abs(dFdy(vMapUv))) * 1024.0;
  float mip = max(0.0, log2(max(dd.x, dd.y)));
  diffuseColor.a *= 1.0 + mip * 0.28;
  // Las tarjetas vistas casi de canto se apagan: se veían como pinceladas estiradas
  vec3 nTarjeta = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  diffuseColor.a *= smoothstep(0.08, 0.34, abs(dot(nTarjeta, normalize(vViewPosition))));
  // Fundido entre niveles: las hojas menguan y crecen (antes, una trama de puntos que se veía)
  float f = vFundido >= 0.0 ? vFundido : 1.0 + vFundido;
  diffuseColor.a = min(diffuseColor.a, 1.0) * smoothstep(0.0, 0.75, f);
}
#include <alphatest_fragment>`,
      );
    }
  };
  material.customProgramCacheKey = () => 'veg-' + tipo + flex;
}
