/**
 * Ciclista humano con esqueleto (Universal Base Characters de Quaternius, CC0).
 *
 * - La equipación se pinta en el propio cuerpo, píxel a píxel, a partir de la posición en
 *   reposo: cada píxel se asigna al hueso (segmento) más cercano y los cortes (mangas,
 *   culotte, calcetines, guantes…) son planos a lo largo de ese hueso, con bordes limpios.
 *   Incluye cremallera, cuello, puños, paneles laterales, bolsillos traseros y rotulación.
 * - Piel con mapa de normales y de rugosidad; la ropa con brillo de lycra (sheen).
 * - Peinados, barba y cejas son mallas aparte que se enganchan al mismo esqueleto; el pelo
 *   que quedaría por encima del casco se recorta en el shader.
 * - Casco, gafas y correas: ver equipamiento.ts.
 * - En cada imagen se coloca el cuerpo en la bici con cinemática inversa:
 *   las piernas siguen a los pedales y los brazos van al manillar.
 */
import * as THREE from 'three';
import { clone as clonarConEsqueleto } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Avatar, Peinado, Sexo } from './avatar';
import { EquipoCabeza, GLSL_RECORTE_PELO, medirCabeza, type MedidasCabeza } from './equipamiento';
import { cargadorGltf, rutaPublica } from './recursos';
import { EMPAQUETADO, binario } from '../archivos';
import { materialCuadro } from './bici';
import { enDetalleBajo } from './sdf';
import { atuendoDe, prendaCorrer } from '../../recorrido/ropaCorrer';
import { GLSL_ATUENDO, GLSL_ATUENDO_COMUN, colorearCorredor, uniformesAtuendo, vestirCorredor } from '../../recorrido/ropaCorrer3d';
import type { Avatar as AvatarWeb } from '../../recorrido/avatar';
import { SUELA_CORRER, geometriaZapatilla } from './zapatilla';
import { equipacionPorId, texturaEquipacion } from './equipaciones';
import { BARRIGA, PIEL_OGRO, rasgosOgro } from './ogro';

// ---------------------------------------------------------------------------
// Plantillas (se cargan una vez y se clonan para cada ciclista)
// ---------------------------------------------------------------------------

const ARCHIVOS_PELO: Record<Exclude<Peinado, 'calvo'>, { hombre: string; mujer: string }> = {
  rapado: { hombre: 'pelo_buzzed', mujer: 'pelo_buzzedfemale' },
  corto: { hombre: 'pelo_simpleparted', mujer: 'pelo_simpleparted' },
  largo: { hombre: 'pelo_long', mujer: 'pelo_long' },
  monos: { hombre: 'pelo_buns', mujer: 'pelo_buns' },
};

export interface Plantillas {
  cuerpos: Record<Sexo, THREE.Group>;
  pelos: Record<string, THREE.SkinnedMesh>;
  materialBase: Record<Sexo, THREE.MeshPhysicalMaterial>;
  medidas: Record<Sexo, MedidasCabeza>;
  normalPelo: Record<string, THREE.Texture>;
}

let plantillas: Plantillas | null = null;
let promesa: Promise<Plantillas> | null = null;

/** Devuelve las plantillas si ya están cargadas (sin esperar). */
export function plantillasHumanas() {
  return plantillas;
}

async function cargarGltf(nombre: string) {
  // En el paquete para el enlace de Claude va como .glb en texto (igual que los árboles)
  if (EMPAQUETADO) return cargadorGltf().parseAsync(await binario(`modelos/ciclista/${nombre}.glb`), 'modelos/ciclista/');
  return cargadorGltf().loadAsync(rutaPublica(`modelos/ciclista/${nombre}.gltf`));
}

/** Textura con las UV de glTF (sin voltear). */
async function cargarTexturaCuerpo(nombre: string, esColor = false) {
  const t = await new THREE.TextureLoader().loadAsync(rutaPublica(`modelos/ciclista/${nombre}`));
  t.flipY = false;
  t.anisotropy = 8;
  if (esColor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Carga cuerpos, peinados y texturas (unos 6 MB en total, se hace una sola vez). */
export function cargarPlantillasHumanas(): Promise<Plantillas> {
  if (!promesa) {
    promesa = (async () => {
      const nombresPelo = [...new Set(Object.values(ARCHIVOS_PELO).flatMap((p) => [p.hombre, p.mujer])), 'pelo_beard'];
      const [hombre, mujer, nH, nM, rH, rM, np1, np2, ...pelos] = await Promise.all([
        cargarGltf('cuerpo_hombre'),
        cargarGltf('cuerpo_mujer'),
        cargarTexturaCuerpo('normal_hombre.jpg'),
        cargarTexturaCuerpo('normal_mujer.jpg'),
        cargarTexturaCuerpo('rugosidad_hombre.jpg'),
        cargarTexturaCuerpo('rugosidad_mujer.jpg'),
        cargarTexturaCuerpo('pelo_1_normal.jpg'),
        cargarTexturaCuerpo('pelo_2_normal.jpg'),
        ...nombresPelo.map(cargarGltf),
      ]);
      const cuerpoH = prepararCuerpo(hombre.scene, nH, rH);
      const cuerpoM = prepararCuerpo(mujer.scene, nM, rM);
      const p: Plantillas = {
        cuerpos: { hombre: hombre.scene, mujer: mujer.scene },
        pelos: {},
        materialBase: { hombre: cuerpoH.material, mujer: cuerpoM.material },
        medidas: { hombre: cuerpoH.medidas, mujer: cuerpoM.medidas },
        normalPelo: { pelo_1: np1, pelo_2: np2 },
      };
      nombresPelo.forEach((n, i) => {
        let malla: THREE.SkinnedMesh | null = null;
        pelos[i].scene.traverse((o) => {
          if (o instanceof THREE.SkinnedMesh && !malla) malla = o;
        });
        if (malla) p.pelos[n] = malla;
      });
      plantillas = p;
      return p;
    })();
  }
  return promesa;
}

/** Malla del cuerpo (la que usa la textura de piel). */
export function mallaCuerpo(raiz: THREE.Object3D) {
  let cuerpo: THREE.SkinnedMesh | null = null;
  raiz.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh && /Superhero|SuperHero/i.test((o.material as THREE.Material).name + o.name)) {
      cuerpo = o;
    }
  });
  if (!cuerpo) throw new Error('No se encontró la malla del cuerpo');
  return cuerpo as THREE.SkinnedMesh;
}

function mallaOjos(raiz: THREE.Object3D) {
  let ojos: THREE.Mesh | null = null;
  raiz.traverse((o) => {
    if (o instanceof THREE.Mesh && /eye/i.test((o.material as THREE.Material).name) && !ojos) ojos = o;
  });
  return ojos as THREE.Mesh | null;
}

/** Segmentos (hueso inicial → final) con los que se decide la zona de cada píxel. */
const SEGMENTOS: [string, string | [string, number]][] = [
  ['pelvis', 'neck_01'], // 0 tronco
  ['neck_01', 'Head'], // 1 cuello
  ['Head', ['Head', 0.2]], // 2 cabeza
  ['upperarm_l', 'lowerarm_l'], // 3 brazo
  ['upperarm_r', 'lowerarm_r'], // 4
  ['lowerarm_l', 'hand_l'], // 5 antebrazo
  ['lowerarm_r', 'hand_r'], // 6
  ['hand_l', 'middle_02_l'], // 7 mano
  ['hand_r', 'middle_02_r'], // 8
  ['thigh_l', 'calf_l'], // 9 muslo
  ['thigh_r', 'calf_r'], // 10
  ['calf_l', 'foot_l'], // 11 gemelo
  ['calf_r', 'foot_r'], // 12
  ['foot_l', 'ball_l'], // 13 pie
  ['foot_r', 'ball_r'], // 14
];

/**
 * Mide el cuerpo en reposo (posición de los huesos y de la cabeza) y crea el material base.
 */
function prepararCuerpo(raiz: THREE.Group, normal: THREE.Texture, rugosidad: THREE.Texture) {
  raiz.updateMatrixWorld(true);
  const cuerpo = mallaCuerpo(raiz);
  const sk = cuerpo.skeleton;
  // Posición de cada hueso en la pose de enlace (coordenadas de la malla)
  const enReposo = (n: string) => {
    const i = sk.bones.findIndex((b) => b.name === n);
    if (i < 0) return new THREE.Vector3();
    return new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert());
  };
  const a: THREE.Vector3[] = [];
  const b: THREE.Vector3[] = [];
  for (const [ini, fin] of SEGMENTOS) {
    a.push(enReposo(ini));
    b.push(typeof fin === 'string' ? enReposo(fin) : enReposo(fin[0]).add(new THREE.Vector3(0, fin[1], 0)));
  }
  const yPelvis = enReposo('pelvis').y;
  const cuello = enReposo('neck_01');
  const yCadera = enReposo('thigh_l').y;
  const bajo = yCadera + 0.035; // bajo del maillot
  const franja = [yPelvis + (cuello.y - yPelvis) * 0.5, yPelvis + (cuello.y - yPelvis) * 0.62];

  const original = cuerpo.material as THREE.MeshStandardMaterial;
  const material = new THREE.MeshPhysicalMaterial({
    map: original.map,
    normalMap: normal,
    roughnessMap: rugosidad,
    roughness: 1,
    metalness: 0,
    sheen: 1,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(1, 1, 1),
  });
  material.name = 'CuerpoCiclista';
  material.userData.medidas = {
    segA: a,
    segB: b,
    bajo,
    franja,
    // Cuello del maillot: altura detrás, cuánto baja por delante y z del cuello
    cuello: new THREE.Vector3(cuello.y + 0.05, 0.028, cuello.z + 0.02),
    // Rotulación: espalda (sobre los bolsillos) y pecho (dentro de la franja)
    textoY: new THREE.Vector2(bajo + 0.125, franja[0] + (franja[1] - franja[0]) * 0.22),
    textoTam: new THREE.Vector4(0.3, 0.045, 0.22, (franja[1] - franja[0]) * 0.56),
  };
  return { material, medidas: medirCabeza(cuerpo, mallaOjos(raiz)) };
}

// ---------------------------------------------------------------------------
// Material con la equipación
// ---------------------------------------------------------------------------

/** Tono de referencia de la textura de piel (el más claro de la paleta). */
export const PIEL_REFERENCIA = new THREE.Color('#f3d2b3');
/** Color medio de piel_hombre.jpg / piel_mujer.jpg. */
const PIEL_TEXTURA = new THREE.Color('#a97c5c');

let texturaTexto: THREE.CanvasTexture | null = null;

/** Rotulación del maillot (blanco sobre transparente; el color lo pone el shader). */
function rotulacion() {
  if (!texturaTexto) {
    const lienzo = document.createElement('canvas');
    lienzo.width = 1024;
    lienzo.height = 128;
    const ctx = lienzo.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 900 92px "Arial Black", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RIDECREW', 512, 68, 1000);
    texturaTexto = new THREE.CanvasTexture(lienzo);
    texturaTexto.anisotropy = 4;
  }
  return texturaTexto;
}

/** Número de dorsal fijo para cada nombre (1-199). */
function numeroDorsal(texto: string) {
  let h = 7;
  for (const c of texto) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 1 + (h % 199);
}

/**
 * Dorsal de papel: número grande y, debajo, el nombre (sin nombre, solo el número).
 * Cuatro imperdibles en las esquinas, como en una carrera.
 */
function texturaDorsal(nombre: string | null, semilla: string) {
  // Doble resolución y letra gruesa: se tiene que leer desde la bici de detrás
  const lienzo = document.createElement('canvas');
  lienzo.width = 512;
  lienzo.height = 340;
  const ctx = lienzo.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 340);
  ctx.fillStyle = '#d62828';
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 190px "Arial Black", Impact, system-ui, sans-serif';
  ctx.fillText(String(numeroDorsal(nombre ?? semilla)), 256, nombre ? 140 : 180, 480);
  if (nombre) {
    ctx.font = '900 64px "Arial Black", system-ui, sans-serif';
    ctx.fillText(nombre.toUpperCase().slice(0, 12), 256, 285, 490);
  }
  ctx.fillStyle = '#8a8a8a';
  for (const [x, y] of [[18, 44], [494, 44], [18, 320], [494, 320]]) {
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(lienzo);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function materialEquipacion(base: THREE.MeshPhysicalMaterial) {
  const m = base.clone();
  const md = base.userData.medidas;
  const uniformes = {
    uTono: { value: new THREE.Color(1, 1, 1) },
    uMaillot: { value: new THREE.Color() },
    uFranja: { value: new THREE.Color() },
    uCulotte: { value: new THREE.Color() },
    uGuantes: { value: new THREE.Color('#1c1c1f') },
    uZapatillas: { value: new THREE.Color('#f1f1f1') },
    uCalcetin: { value: new THREE.Color('#ffffff') },
    uSegA: { value: md.segA },
    uSegB: { value: md.segB },
    uFranjaY: { value: new THREE.Vector2(...(md.franja as [number, number])) },
    uBajo: { value: md.bajo },
    uCuello: { value: md.cuello },
    uTexto: { value: rotulacion() },
    uTextoY: { value: md.textoY },
    uTextoTam: { value: md.textoTam },
    uDorsal: { value: null as THREE.Texture | null },
    uCascoCentro: { value: new THREE.Vector3() },
    uCascoBorde: { value: new THREE.Vector3() },
    uCascoActivo: { value: 0 },
    uConGuantes: { value: 1 },
    uConDorsal: { value: 0 },
    uArcoiris: { value: 0 },
    ...uniformesAtuendo(),
    // Taller 3D: equipación dibujada (ver equipaciones.ts)
    uDiseno: { value: null as THREE.Texture | null },
    uConDiseno: { value: 0 },
    /** 1 si la equipación lleva letras en el costado de la pernera (se leen bien en las dos piernas). */
    uEspejoPierna: { value: 0 },
    /** 1 en el vestuario: trama de la tela (punto) en el relieve. */
    uFino: { value: 0 },
  };
  m.userData.uniformes = uniformes;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nvarying vec3 vRestN;\n#ifdef CAPA\nattribute vec3 aReposo;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef CAPA\nvRest = aReposo;\n#else\nvRest = position;\n#endif\nvRestN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRest;
        varying vec3 vRestN;
        uniform vec3 uTono, uMaillot, uFranja, uCulotte, uGuantes, uZapatillas, uCalcetin;
        uniform vec3 uSegA[ 15 ];
        uniform vec3 uSegB[ 15 ];
        uniform vec2 uFranjaY;
        uniform float uBajo;
        uniform vec3 uCuello;
        uniform sampler2D uTexto;
        uniform vec2 uTextoY;
        uniform vec4 uTextoTam;
        uniform sampler2D uDorsal;
        uniform float uConDorsal;
        uniform vec3 uCascoCentro, uCascoBorde;
        uniform float uCascoActivo;
        uniform float uConGuantes;
        uniform float uArcoiris;
        uniform float uFino;
        // Rayas del campeón del mundo, de arriba abajo: azul, rojo, negro, amarillo y verde (k de 0 a 1)
        vec3 arcoiris( float k ) {
          float i = floor( clamp( k, 0.0, 0.9999 ) * 5.0 );
          return i < 0.5 ? vec3( 0.014, 0.125, 0.552 ) : i < 1.5 ? vec3( 0.687, 0.019, 0.025 ) : i < 2.5 ? vec3( 0.007, 0.007, 0.007 ) : i < 3.5 ? vec3( 0.913, 0.552, 0.000 ) : vec3( 0.012, 0.323, 0.067 );
        }
        uniform sampler2D uDiseno;
        uniform float uConDiseno;
        uniform float uEspejoPierna;
        // Coordenadas que dan la vuelta (x de 0 a 1): derivadas sin salto en la costura
        void gradVuelta( vec2 uv, out vec2 dx, out vec2 dy ) {
          dx = dFdx( uv ); dy = dFdy( uv );
          vec2 u2 = vec2( fract( uv.x + 0.5 ), uv.y );
          vec2 dx2 = dFdx( u2 ), dy2 = dFdy( u2 );
          if ( abs( dx2.x ) + abs( dy2.x ) < abs( dx.x ) + abs( dy.x ) ) { dx = dx2; dy = dy2; }
          // En la unión de dos zonas las coordenadas saltan: sin este tope saldría una mancha borrosa
          float k = min( 1.0, 0.012 / max( length( dx ) + length( dy ), 1e-6 ) );
          dx *= k; dy *= k;
        }
        // Parámetro (0 a 1) a lo largo de un segmento concreto
        float tSeg( int i, vec3 p ) { vec3 ab = uSegB[ i ] - uSegA[ i ]; return clamp( dot( p - uSegA[ i ], ab ) / dot( ab, ab ), 0.0, 1.0 ); }
        ${GLSL_ATUENDO_COMUN}
        float cE( float x, float e, float w ) { return smoothstep( e - w, e + w, x ); }
        float bE( float x, float a, float b, float w ) { return cE( x, a, w ) * ( 1.0 - cE( x, b, w ) ); }
        float puntada( float s ) { return 0.55 + 0.45 * step( 0.4, fract( s * 260.0 ) ); }
        float letra( vec2 uv ) {
          float dentro = step( 0.0, uv.x ) * step( uv.x, 1.0 ) * step( 0.0, uv.y ) * step( uv.y, 1.0 );
          return texture2D( uTexto, clamp( uv, 0.0, 1.0 ) ).a * dentro;
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float lum = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
        // Los pliegues pintados en la textura se conservan un poco en la ropa
        float pliegue = clamp( lum / 0.42, 0.93, 1.04 );
        // Arrugas de la tela (relieve, se aplica en la normal más abajo)
        float zArruga = 0.0;
        vec3 pielC = diffuseColor.rgb * uTono;
        // Los brazos de la textura son más amarillos que la cara: se iguala el color y se deja el detalle
        pielC = mix( pielC, uTono * vec3( 0.397, 0.202, 0.107 ) * ( lum / 0.237 ), 0.6 );
        pielC = mix( pielC, vec3( dot( pielC, vec3( 0.2126, 0.7152, 0.0722 ) ) ) * vec3( 1.04, 1.0, 0.98 ), 0.16 );

        // Segmento (hueso) más cercano en reposo
        float mejorD = 1e9;
        int seg = 0;
        float tS = 0.0;
        for ( int i = 0; i < 15; i++ ) {
          vec3 ab = uSegB[ i ] - uSegA[ i ];
          float t = dot( vRest - uSegA[ i ], ab ) / dot( ab, ab );
          float d = length( vRest - ( uSegA[ i ] + ab * clamp( t, 0.0, 1.0 ) ) );
          if ( i == 0 ) d *= 0.7; // el tronco es más ancho que los miembros
          if ( d < mejorD ) { mejorD = d; seg = i; tS = t; }
        }
        vec3 nR = normalize( vRestN );
        // Anchos de antialias (fuera de ramas)
        float wT = fwidth( tS ) * 0.75 + 1e-4;
        float wY = fwidth( vRest.y ) * 0.75 + 1e-5;
        float wX = fwidth( vRest.x ) * 0.75 + 1e-5;
        float wN = fwidth( nR.x ) * 0.75 + 1e-4;
        float letraEsp = letra( vec2( 0.5 - vRest.x / uTextoTam.x, ( vRest.y - uTextoY.x ) / uTextoTam.y ) );
        float letraPecho = letra( vec2( 0.5 + vRest.x / uTextoTam.z, ( vRest.y - uTextoY.y ) / uTextoTam.w ) );

        vec3 col = pielC;
        float zTela = 0.0;   // 1 = lycra
        float zRug = -1.0;   // rugosidad fija (-1 = la del mapa)
        float lateral = cE( abs( nR.x ), 0.66, wN );
        float frente = cE( nR.z, 0.2, 0.05 );
        float espalda = 1.0 - cE( nR.z, -0.3, 0.05 );
        // Eje del hueso en este punto: para franjas laterales finas y del mismo ancho
        vec3 ejeSeg = uSegA[ seg ] + ( uSegB[ seg ] - uSegA[ seg ] ) * clamp( tS, 0.0, 1.0 );
        float wZ = fwidth( vRest.z ) * 0.75 + 1e-5;
        float franjaLateral = cE( abs( nR.x ), 0.5, wN ) * ( 1.0 - cE( abs( vRest.z - ejeSeg.z ), 0.0075, wZ ) );
        // Equipación dibujada: tronco (cilindro), mangas y perneras (alrededor de su hueso)
        // Cada zona con su propio hueso (no el más cercano): así no salta entre vecinos
        float ejeTz = uSegA[ 0 ].z + ( uSegB[ 0 ].z - uSegA[ 0 ].z ) * tSeg( 0, vRest );
        bool izq = vRest.x * uSegA[ 3 ].x > 0.0;
        float tMa = izq ? tSeg( 3, vRest ) : tSeg( 4, vRest );
        float tPi = vRest.x * uSegA[ 9 ].x > 0.0 ? tSeg( 9, vRest ) : tSeg( 10, vRest );
        vec2 uvTr = vec2( atan( vRest.x, vRest.z - ejeTz ) / 6.2831853 + 0.5,
          0.51 + 0.485 * clamp( ( vRest.y - uBajo ) / max( uCuello.x - uBajo, 0.01 ), 0.0, 1.0 ) );
        vec2 uvMa = vec2( atan( nR.z, nR.y * sign( vRest.x ) ) / 6.2831853 + 0.5, 0.492 - 0.112 * clamp( tMa / 0.5, 0.0, 1.0 ) ); // dentro de su zona (sin tocar las vecinas)
        vec2 uvPi = vec2( atan( nR.x * sign( vRest.x ), nR.z ) / 6.2831853 + 0.5, 0.367 - 0.36 * clamp( tPi / 0.7, 0.0, 1.0 ) );
        // Las dos perneras usan el dibujo en espejo: unas letras en el costado (u = 0,75) saldrían al revés en
        // una pierna. En esa, la franja del costado se lee girada sobre su centro (delante y detrás no cambian).
        if ( uEspejoPierna > 0.5 && vRest.x < 0.0 && abs( uvPi.x - 0.75 ) < 0.14 ) uvPi.x = 1.5 - uvPi.x;
        vec2 dTrX, dTrY, dMaX, dMaY, dPiX, dPiY;
        gradVuelta( uvTr, dTrX, dTrY );
        gradVuelta( uvMa, dMaX, dMaY );
        gradVuelta( uvPi, dPiX, dPiY );

        if ( seg <= 1 ) {
          // Tronco y cuello: maillot hasta el cuello (más bajo por delante), culotte bajo el maillot
          // Cuello: la línea sube al alejarse del eje del cuello (los trapecios quedan dentro)
          float rCuello = length( vRest.xz - vec2( 0.0, uCuello.z ) );
          float cuelloY = uCuello.x - uCuello.y * smoothstep( 0.0, 0.07, vRest.z - uCuello.z ) + 2.0 * max( 0.0, rCuello - 0.066 );
          float enCuello = 1.0;
          float ropa = 1.0 - cE( vRest.y, cuelloY, wY );
          // Paneles laterales del color del culotte (el de campeón del mundo es blanco entero)
          vec3 m = mix( uMaillot, uCulotte, lateral * 0.9 * ( 1.0 - uArcoiris ) );
          m = mix( m, uFranja, bE( vRest.y, uFranjaY.x, uFranjaY.y, wY ) );
          m = mix( m, uFranja, bE( vRest.y, uFranjaY.y + 0.012, uFranjaY.y + 0.018, wY ) );
          m = mix( m, uFranja, bE( vRest.y, uFranjaY.x - 0.018, uFranjaY.x - 0.012, wY ) );
          if ( uArcoiris > 0.5 ) {
            // Maillot de campeón del mundo: las cinco rayas por todo el pecho y la espalda
            float yA = uFranjaY.y + 0.018;
            float yB = uFranjaY.x - 0.018;
            m = mix( uMaillot, arcoiris( ( yA - vRest.y ) / ( yA - yB ) ), bE( vRest.y, yB, yA, wY ) );
          }
          m = mix( m, uMaillot, letraPecho * cE( nR.z, 0.55, 0.05 ) );
          m = mix( m, uFranja, letraEsp * ( 1.0 - cE( nR.z, -0.55, 0.05 ) ) );
          if ( uConDiseno > 0.5 ) m = textureGrad( uDiseno, uvTr, dTrX, dTrY ).rgb;
          // Bolsillos traseros: costura superior y divisiones
          float bolsillo = bE( vRest.y, uBajo + 0.086, uBajo + 0.092, wY )
            + bE( abs( abs( vRest.x ) - 0.052 ), -0.0025, 0.0025, wX ) * bE( vRest.y, uBajo, uBajo + 0.09, wY );
          m *= 1.0 - 0.4 * clamp( bolsillo, 0.0, 1.0 ) * espalda;
          // Dorsal de papel sobre los bolsillos
          vec2 uvD = vec2( 0.5 - vRest.x / 0.25, ( vRest.y - uBajo - 0.008 ) / 0.165 );
          float enDorsal = uConDorsal * step( 0.0, uvD.x ) * step( uvD.x, 1.0 ) * step( 0.0, uvD.y ) * step( uvD.y, 1.0 )
            * ( 1.0 - cE( nR.z, -0.35, 0.05 ) );
          m = mix( m, texture2D( uDorsal, clamp( uvD, 0.0, 1.0 ) ).rgb, enDorsal );
          // Cremallera
          float crem = frente * ( 1.0 - cE( abs( vRest.x ), 0.0035, wX ) ) * cE( vRest.y, uBajo + 0.01, wY );
          m = mix( m, vec3( 0.16 ), crem );
          // Cuello del maillot en el color de la franja
          m = mix( m, uFranja, bE( vRest.y, cuelloY - 0.012, cuelloY + 0.01, wY ) * enCuello );
          // Culotte con franja lateral
          vec3 c = uConDiseno > 0.5 ? uCulotte : mix( uCulotte, uFranja, franjaLateral );
          vec3 ropaC = mix( c, m, cE( vRest.y, uBajo, wY ) );
          // Costuras: paneles laterales, dobladillo del maillot (doble pespunte) y hombros
          float cost = bE( abs( nR.x ), 0.648, 0.672, wN ) * cE( vRest.y, uBajo + 0.02, wY ) * ( 1.0 - cE( vRest.y, cuelloY - 0.03, wY ) );
          cost += bE( vRest.y, uBajo + 0.014, uBajo + 0.017, wY ) + bE( vRest.y, uBajo + 0.022, uBajo + 0.025, wY );
          cost += bE( abs( vRest.x ), 0.105, 0.109, wX ) * cE( vRest.y, uFranjaY.y + 0.03, wY ) * ( 1.0 - cE( vRest.y, cuelloY - 0.01, wY ) );
          cost = clamp( cost, 0.0, 1.0 ) * ( 1.0 - enDorsal );
          ropaC *= 1.0 - 0.32 * cost * puntada( vRest.y + vRest.x );
          col = mix( pielC, ropaC * pliegue, ropa );
          zTela = ropa;
          float cintura = bE( vRest.y, uBajo - 0.06, uBajo + 0.2, 0.04 );
          zArruga = ropa * cintura * 0.00035 * ( 0.4 + 0.6 * sin( vRest.x * 23.0 + vRest.z * 17.0 ) ) * sin( vRest.y * 135.0 + sin( vRest.x * 31.0 ) * 2.5 + nR.z * 2.0 );
          // La costura se hunde un poco en la tela
          zArruga -= ropa * cost * 0.00012;
          zRug = mix( -1.0, 0.62, ropa );
          if ( crem > 0.5 ) zRug = 0.3;
        } else if ( seg == 3 || seg == 4 ) {
          // Manga con puño
          float manga = 1.0 - cE( tS, 0.5, wT );
          vec3 puno = uArcoiris > 0.5 ? arcoiris( ( tS - 0.42 ) / 0.08 ) : uFranja;
          vec3 m = mix( uMaillot, puno, bE( tS, 0.42, 0.5, wT ) );
          if ( uConDiseno > 0.5 ) m = textureGrad( uDiseno, uvMa, dMaX, dMaY ).rgb;
          float costM = bE( tS, 0.035, 0.045, wT ) + bE( tS, 0.4, 0.408, wT );
          m *= 1.0 - 0.3 * clamp( costM, 0.0, 1.0 ) * puntada( vRest.x + vRest.z );
          col = mix( pielC, m * pliegue, manga );
          zTela = manga;
          zArruga = manga * ( 1.0 - cE( tS, 0.28, 0.06 ) ) * 0.00025 * ( 0.5 + 0.5 * sin( vRest.x * 60.0 ) ) * sin( tS * 45.0 + vRest.z * 35.0 );
          zRug = mix( -1.0, 0.62, manga );
        } else if ( seg == 5 || seg == 6 ) {
          // Antebrazo: piel; el guante empieza en la muñeca
          float g = cE( tS, 0.93, wT );
          g *= uConGuantes;
          col = mix( pielC, uGuantes * pliegue, g );
          zRug = mix( -1.0, 0.75, g );
        } else if ( seg == 7 || seg == 8 ) {
          // Guante sin dedos
          float g = 1.0 - cE( tS, 0.74, wT );
          g *= uConGuantes;
          vec3 guante = mix( uGuantes, uFranja, bE( tS, 0.0, 0.06, wT ) );
          col = mix( pielC, guante * pliegue, g );
          zRug = mix( -1.0, 0.75, g );
        } else if ( seg == 9 || seg == 10 ) {
          // Muslo: culotte con banda elástica y franja lateral
          float c = 1.0 - cE( tS, 0.7, wT );
          float exterior = cE( nR.x * sign( vRest.x ), 0.3, wN );
          vec3 cul = mix( uCulotte, uFranja, exterior * franjaLateral );
          cul = mix( cul, uFranja, bE( tS, 0.645, 0.7, wT ) );
          if ( uConDiseno > 0.5 ) cul = textureGrad( uDiseno, uvPi, dPiX, dPiY ).rgb;
          float costC = bE( tS, 0.625, 0.633, wT ) + bE( nR.x * sign( vRest.x ), -0.64, -0.61, wN ) * ( 1.0 - cE( tS, 0.6, wT ) );
          cul *= 1.0 - 0.3 * clamp( costC, 0.0, 1.0 ) * puntada( vRest.y + vRest.z );
          col = mix( pielC, cul * pliegue, c );
          zTela = c;
          zArruga = c * ( 1.0 - cE( tS, 0.2, 0.06 ) ) * 0.0003 * ( 0.5 + 0.5 * sin( vRest.z * 50.0 ) ) * sin( tS * 60.0 + vRest.x * 30.0 );
          zRug = mix( -1.0, 0.62, c );
        } else if ( seg == 11 || seg == 12 ) {
          // Calcetín con una raya
          float cal = cE( tS, 0.72, wT );
          vec3 ca = mix( uCalcetin, uFranja, bE( tS, 0.75, 0.78, wT ) );
          col = mix( pielC, ca * pliegue, cal );
          zTela = cal * 0.6;
          zRug = mix( -1.0, 0.8, cal );
        } else if ( seg >= 13 ) {
          // Zapatilla con suela; lo que asoma por encima del tobillo es calcetín
          float suela = 1.0 - cE( vRest.y, 0.03, wY );
          float calcetin = cE( vRest.y, 0.08, wY );
          vec3 z = mix( uZapatillas, vec3( 0.05 ), suela );
          z = mix( z, uFranja, bE( vRest.y, 0.03, 0.037, wY ) );
          col = mix( z, uCalcetin * pliegue, calcetin );
          zRug = mix( mix( 0.28, 0.8, suela ), 0.8, calcetin );
        }
        ${GLSL_ATUENDO}
        // Dentro del casco: el acolchado interior (por las rejillas no se ve la cabeza)
        if ( uCascoActivo > 0.5 && seg >= 1 && seg <= 2 ) {
          vec3 dC = normalize( vRest - uCascoCentro );
          float azC = atan( dC.x, dC.z );
          float kC = ( 1.0 - cos( azC ) ) * 0.5;
          float bordeC = uCascoBorde.x * 2.0 * ( kC - 0.5 ) * ( kC - 1.0 ) - uCascoBorde.y * 4.0 * kC * ( kC - 1.0 ) + uCascoBorde.z * 2.0 * kC * ( kC - 0.5 );
          if ( vRest.y > uCascoCentro.y - 0.02 && acos( clamp( dC.y, -1.0, 1.0 ) ) < bordeC - 0.05 ) {
            col = vec3( 0.035, 0.037, 0.042 );
            zRug = 0.95;
          }
        }
        diffuseColor.rgb = col;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if ( zRug >= 0.0 ) roughnessFactor = zRug;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if ( uFino > 0.5 ) zArruga += zTela * 0.00007 * sin( vRest.x * 2300.0 + vRest.z * 900.0 ) * sin( vRest.y * 2300.0 );
        normal = normalize( mix( nonPerturbedNormal, normal, 1.0 - 0.8 * zTela ) );
        {
          // Relieve de las arrugas (como un mapa de relieve calculado aquí mismo)
          vec3 dpx = dFdx( -vViewPosition );
          vec3 dpy = dFdy( -vViewPosition );
          float hx = dFdx( zArruga );
          float hy = dFdy( zArruga );
          vec3 r1 = cross( dpy, normal );
          vec3 r2 = cross( normal, dpx );
          float det = dot( dpx, r1 );
          vec3 grad = sign( det ) * ( hx * r1 + hy * r2 );
          normal = normalize( abs( det ) * normal - grad );
        }`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        #ifdef USE_SHEEN
          material.sheenColor = mix( vec3( 0.05 ), diffuseColor.rgb * 0.6 + 0.25, zTela );
        #endif`,
      );
  };
  m.customProgramCacheKey = () => 'equipacion-ciclista-9';
  return m;
}

/** Material del pelo: normal del pelo y recorte bajo el casco. */
function materialPelo(
  plantilla: THREE.MeshStandardMaterial,
  color: string,
  normales: Record<string, THREE.Texture>,
  recorte: { centro: THREE.Vector3; borde: THREE.Vector3 } | null,
) {
  const mat = plantilla.clone();
  mat.color.set(color);
  mat.roughness = 0.62;
  const origen = (plantilla.map?.image as HTMLImageElement | undefined)?.src ?? '';
  mat.normalMap = origen.includes('pelo_2') ? normales.pelo_2 : normales.pelo_1;
  mat.normalScale.set(0.8, 0.8);
  const uniformes = {
    uCascoCentro: { value: recorte?.centro ?? new THREE.Vector3() },
    uCascoBorde: { value: recorte?.borde ?? new THREE.Vector3() },
    uCascoActivo: { value: recorte ? 1 : 0 },
  };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPelo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPelo = position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vPelo;\nuniform vec3 uCascoCentro, uCascoBorde;\nuniform float uCascoActivo;',
      )
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${GLSL_RECORTE_PELO}`);
  };
  mat.customProgramCacheKey = () => 'pelo-recortado';
  return mat;
}

// ---------------------------------------------------------------------------
// Cinemática inversa
// ---------------------------------------------------------------------------

const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const v3 = new THREE.Vector3();
const q1 = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const q3 = new THREE.Quaternion();
const qId = new THREE.Quaternion();

/** Aplica un giro (en coordenadas del mundo) a un hueso. */
function girarMundo(hueso: THREE.Object3D, giro: THREE.Quaternion) {
  const mundo = hueso.getWorldQuaternion(q2);
  const padre = hueso.parent!.getWorldQuaternion(q3).invert();
  hueso.quaternion.copy(padre.multiply(q1.copy(giro).multiply(mundo)));
  hueso.updateMatrixWorld(true);
}

/** Gira `hueso` para que su hijo `hacia` apunte a `objetivo` (todo en coordenadas del mundo). */
function apuntar(hueso: THREE.Bone, hacia: THREE.Object3D, objetivo: THREE.Vector3, fraccion = 1) {
  const origen = hueso.getWorldPosition(v1);
  const actual = hacia.getWorldPosition(v2).sub(origen).normalize();
  const deseada = v3.copy(objetivo).sub(origen).normalize();
  const giro = new THREE.Quaternion().setFromUnitVectors(actual, deseada);
  if (fraccion < 1) giro.slerpQuaternions(qId, giro, fraccion);
  girarMundo(hueso, giro);
}

/** Gira `hueso` para que un vector fijo a él (`local`, en sus coordenadas) apunte a `deseada`. */
function orientar(hueso: THREE.Object3D, local: THREE.Vector3, deseada: THREE.Vector3) {
  const actual = local.clone().applyQuaternion(hueso.getWorldQuaternion(new THREE.Quaternion()));
  girarMundo(hueso, new THREE.Quaternion().setFromUnitVectors(actual.normalize(), deseada.clone().normalize()));
}

/** Articulación intermedia (rodilla/codo) de una cadena de dos huesos, doblada hacia `polo`. */
function articulacion3D(o: THREE.Vector3, fin: THREE.Vector3, l1: number, l2: number, polo: THREE.Vector3) {
  const dir = fin.clone().sub(o);
  const d = Math.min(Math.max(dir.length(), 1e-4), l1 + l2 - 1e-3);
  dir.normalize();
  const cosA = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const perp = polo.clone().addScaledVector(dir, -polo.dot(dir)).normalize();
  return o.clone().addScaledVector(dir, l1 * cosA).addScaledVector(perp, l1 * Math.sqrt(1 - cosA * cosA));
}

// ---------------------------------------------------------------------------
// Jinete
// ---------------------------------------------------------------------------

export interface PosturaBici {
  cadera: THREE.Vector3; // coordenadas locales de la bici (+X delante, +Y arriba)
  /** Agarre del lado +Z: parte alta de la maneta (ruta) o muñeca en la punta del acople (cabra). */
  agarre: THREE.Vector3;
  /** Cabra: codo en el reposabrazos (lado +Z). */
  codo?: THREE.Vector3;
  cabra: boolean;
}

const ESCALA = 1.03;
/** Grosor de los brazos respecto al modelo base. */
const BRAZO = 0.84;
/** Cuánto se mueve la pelvis al ponerse de pie (coordenadas de la bici: +X delante, +Y arriba). */
const DE_PIE = new THREE.Vector3(0.23, 0.1, 0);
const HUESOS = [
  'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head',
  'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r',
  'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r',
] as const;
type NombreHueso = (typeof HUESOS)[number];
const DEDOS = ['index', 'middle', 'ring', 'pinky'] as const;

interface Mano {
  hueso: THREE.Bone;
  /** Dirección de los dedos y normal de la palma, en coordenadas del hueso de la mano. */
  dedos: THREE.Vector3;
  palma: THREE.Vector3;
  falanges: THREE.Bone[][]; // [dedo][01, 02, 03]
  pulgar: THREE.Bone[];
}

export class JineteHumano {
  readonly raiz: THREE.Object3D;
  private sexo: Sexo;
  private huesos = {} as Record<NombreHueso, THREE.Bone>;
  private reposo = new Map<THREE.Bone, THREE.Quaternion>();
  private material: THREE.MeshPhysicalMaterial;
  private equipo: EquipoCabeza;
  private matZapatillas: THREE.MeshPhysicalMaterial;
  private materiales: THREE.Material[] = [];
  private largos = { muslo: 0, gemelo: 0, brazo: 0, antebrazo: 0 };
  private manos: Record<'l' | 'r', Mano>;
  private cara = new THREE.Vector3();
  /** Inclinación del tronco (grados sobre la horizontal), calculada para llegar al manillar. */
  private anguloTronco = 30;
  /** Lo mismo de pie sobre los pedales. */
  private anguloTroncoDePie = 30;
  /** Posición de la pelvis sentado (coordenadas de la bici). */
  private posicionSentado = new THREE.Vector3();
  /** Gel o guayaba en la mano derecha mientras se lo toma (ver `posar`, `comer`). */
  private gel: THREE.Mesh;
  /** Cherk, el ogro (ver ogro.ts). */
  private ogro = false;

  constructor(
    p: Plantillas,
    avatar: Avatar,
    private postura: PosturaBici,
    padre: THREE.Object3D,
  ) {
    // Cherk (el ogro) usa el cuerpo de hombre, sin pelo, con su piel y sus rasgos
    const ogro = avatar.especie === 'ogro';
    this.ogro = ogro;
    const sexo = ogro ? 'hombre' : avatar.sexo;
    this.sexo = sexo;
    this.raiz = clonarConEsqueleto(p.cuerpos[sexo]);
    this.raiz.updateMatrixWorld(true);
    const cuerpo = mallaCuerpo(this.raiz);
    // El clonado da a cada malla (ojos, cejas…) su propia copia del mismo esqueleto: con uno basta
    // (menos cuentas y menos texturas de huesos que subir en cada imagen)
    this.raiz.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh || m === cuerpo) return;
      const a = m.skeleton, b = cuerpo.skeleton;
      const igual = a.bones.length === b.bones.length && a.bones.every((h, i) => h === b.bones[i] && a.boneInverses[i].equals(b.boneInverses[i]));
      if (igual) m.skeleton = b;
    });
    this.material = materialEquipacion(p.materialBase[sexo]);
    cuerpo.material = this.material;
    this.materiales.push(this.material);

    // Casco, gafas y correas (a medida de esta cabeza)
    this.equipo = new EquipoCabeza(p.medidas[sexo], sexo, avatar.cascoModelo, {
      casco: avatar.casco,
      acento: avatar.franja,
    });
    // Por las rejillas del casco se ve su acolchado, no la cabeza
    const uc = this.material.userData.uniformes;
    uc.uCascoCentro.value.copy(this.equipo.recorte.centro);
    uc.uCascoBorde.value.copy(this.equipo.recorte.borde);
    uc.uCascoActivo.value = avatar.corre ? 0 : 1;

    // Cejas del color del pelo
    this.raiz.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) {
        o.castShadow = true;
        o.frustumCulled = false;
        if (o !== cuerpo && /hair/i.test((o.material as THREE.Material).name)) {
          const pelo = materialPelo(o.material as THREE.MeshStandardMaterial, avatar.colorPelo, p.normalPelo, null);
          this.materiales.push(pelo);
          o.material = pelo;
        }
      }
    });

    const hueso = (n: string) => {
      const h = cuerpo.skeleton.bones.find((b) => b.name === n);
      if (!h) throw new Error(`Falta el hueso ${n}`);
      return h;
    };
    for (const n of HUESOS) {
      const h = hueso(n);
      this.huesos[n] = h;
      this.reposo.set(h, h.quaternion.clone());
    }
    const H = this.huesos;
    // Complexión de ciclista: el modelo base tiene brazos de gimnasio. Se adelgazan escalando el
    // grosor de los huesos (su eje Y va a lo largo del hueso, así que no cambia la longitud) y las
    // manos recuperan su tamaño.
    for (const lado of ['l', 'r'] as const) {
      H[`upperarm_${lado}`].scale.set(BRAZO, 1, BRAZO);
      H[`hand_${lado}`].scale.set(1 / BRAZO, 1, 1 / BRAZO);
    }
    if (ogro) {
      // Barriga y lomo de ogro: se ensancha la zona baja del tronco y el hueso de encima lo deshace
      H.spine_01.scale.set(BARRIGA.x, 1, BARRIGA.z);
      H.spine_02.scale.set(1 / BARRIGA.x, 1, 1 / BARRIGA.z);
      // Brazos más gruesos que los del ciclista normal
      for (const lado of ['l', 'r'] as const) {
        H[`upperarm_${lado}`].scale.set(1.08, 1, 1.08);
        H[`hand_${lado}`].scale.set(1 / 1.08, 1, 1 / 1.08);
      }
    }
    const d = (a: THREE.Object3D, b: THREE.Object3D) =>
      a.getWorldPosition(new THREE.Vector3()).distanceTo(b.getWorldPosition(new THREE.Vector3())) * ESCALA;
    this.largos = {
      muslo: d(H.thigh_l, H.calf_l),
      gemelo: d(H.calf_l, H.foot_l),
      brazo: d(H.upperarm_l, H.lowerarm_l),
      antebrazo: d(H.lowerarm_l, H.hand_l),
    };

    // Peinado y barba: se enganchan al esqueleto del cuerpo (el pelo bajo el casco se recorta)
    const engancharPelo = (archivo: string, recortar: boolean) => {
      const plantilla = p.pelos[archivo];
      if (!plantilla) return;
      const pelo = plantilla.clone() as THREE.SkinnedMesh;
      const mat = materialPelo(
        plantilla.material as THREE.MeshStandardMaterial,
        avatar.colorPelo,
        p.normalPelo,
        recortar && !avatar.corre ? this.equipo.recorte : null,
      );
      this.materiales.push(mat);
      pelo.material = mat;
      pelo.castShadow = true;
      pelo.frustumCulled = false;
      cuerpo.parent!.add(pelo);
      pelo.bind(cuerpo.skeleton, pelo.bindMatrix);
    };
    if (!ogro && avatar.pelo !== 'calvo') engancharPelo(ARCHIVOS_PELO[avatar.pelo][sexo], true);
    if (!ogro && avatar.barba) engancharPelo('pelo_beard', false);

    // El equipo se construye en coordenadas de reposo: se cuelga del hueso de la cabeza
    const cabeza = H.Head;
    this.equipo.grupo.applyMatrix4(cabeza.matrixWorld.clone().invert());
    this.equipo.grupo.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = true;
    });
    if (!avatar.corre) cabeza.add(this.equipo.grupo); // corriendo, sin casco
    if (ogro) {
      const rasgos = rasgosOgro(p.medidas[sexo], PIEL_OGRO);
      rasgos.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && !this.materiales.includes(m.material as THREE.Material)) this.materiales.push(m.material as THREE.Material);
      });
      rasgos.applyMatrix4(cabeza.matrixWorld.clone().invert());
      cabeza.add(rasgos);
    }

    // Zapatillas (en coordenadas de reposo, colgadas de cada pie)
    this.matZapatillas = materialCuadro('#f1f1f1', avatar.franja);
    if (avatar.corre) {
      // Tela y espuma, sin el brillo de las de ciclismo; y sin guantes
      this.matZapatillas.clearcoat = 0;
      this.matZapatillas.metalness = 0;
      this.matZapatillas.roughness = 0.9;
      this.matZapatillas.envMapIntensity = 0.5;
      uc.uConGuantes.value = 0;
    }
    this.materiales.push(this.matZapatillas);
    const zapas = avatar.corre ? prendaCorrer(atuendoDe(avatar).zapas)!.zapatilla! : undefined;
    if (avatar.corre) this.materiales.push(...vestirCorredor(cuerpo, this.material, () => materialEquipacion(p.materialBase[sexo]), p.materialBase[sexo].userData.medidas, avatar as AvatarWeb));
    for (const lado of ['l', 'r'] as const) {
      const z = new THREE.Mesh(geometriaZapatilla(cuerpo, sexo, lado, zapas?.tipo), this.matZapatillas);
      z.userData.lejos = enDetalleBajo(() => geometriaZapatilla(cuerpo, sexo, lado, zapas?.tipo));
      z.castShadow = true;
      const pie = hueso(lado === "l" ? 'foot_l' : 'foot_r');
      z.applyMatrix4(pie.matrixWorld.clone().invert());
      pie.add(z);
    }

    // Orientación: el modelo mira a +Z; la bici avanza en +X
    this.raiz.rotation.y = Math.PI / 2;
    this.raiz.scale.setScalar(ESCALA);
    padre.add(this.raiz);
    // Con toda la cadena de padres al día: la vista previa gira y un grupo recién creado
    // aún tiene su matriz sin calcular (la cabeza y las manos salían giradas)
    padre.updateWorldMatrix(true, false);
    this.raiz.updateMatrixWorld(true);

    // Vectores fijos a los huesos (en reposo: palmas hacia abajo, cara hacia delante)
    const aLocal = (h: THREE.Object3D, mundo: THREE.Vector3) =>
      mundo.clone().applyQuaternion(h.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
    const abajo = new THREE.Vector3(0, -1, 0).transformDirection(this.raiz.matrixWorld);
    const delante = new THREE.Vector3(0, 0, 1).transformDirection(this.raiz.matrixWorld);
    this.cara = aLocal(H.Head, delante);
    const mano = (lado: 'l' | 'r'): Mano => {
      const h = H[`hand_${lado}`];
      const medio = hueso(`middle_01_${lado}`).getWorldPosition(new THREE.Vector3());
      const dedos = medio.sub(h.getWorldPosition(new THREE.Vector3()));
      return {
        hueso: h,
        dedos: aLocal(h, dedos),
        palma: aLocal(h, abajo),
        falanges: DEDOS.map((n) => [1, 2, 3].map((k) => hueso(`${n}_0${k}_${lado}`))),
        pulgar: [1, 2, 3].map((k) => hueso(`thumb_0${k}_${lado}`)),
      };
    };
    this.manos = { l: mano('l'), r: mano('r') };
    for (const m of Object.values(this.manos)) for (const b of [...m.falanges.flat(), ...m.pulgar]) this.reposo.set(b, b.quaternion.clone());

    // Gel (oculto): un sobre pequeño que aparece en la mano al tomar nutrición
    const matGel = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.45, metalness: 0.1 });
    this.materiales.push(matGel);
    this.gel = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.075, 0.032), matGel);
    this.gel.visible = false;
    padre.add(this.gel);

    if (avatar.corre) {
      // De pie en reposo: cuánto queda el tobillo por encima de la suela y cómo apunta el pie
      const local = (b: THREE.Bone) => padre.worldToLocal(b.getWorldPosition(new THREE.Vector3()));
      const pie = local(H.foot_l);
      const dedo = local(H.ball_l);
      cuerpo.geometry.computeBoundingBox();
      const suelo = padre.worldToLocal(new THREE.Vector3(0, cuerpo.geometry.boundingBox!.min.y, 0).applyMatrix4(cuerpo.matrixWorld)).y;
      const tobillo = pie.y - suelo + SUELA_CORRER[zapas!.tipo] * ESCALA;
      this.pieReposo = {
        angulo: Math.atan2(dedo.y - pie.y, dedo.x - pie.x),
        tobillo,
        cadera: tobillo + this.largos.muslo + this.largos.gemelo,
      };
    }

    this.colocarCadera();
    this.posicionSentado.copy(this.raiz.position);
    this.anguloTronco = this.ajustarTronco();
    // De pie: la pelvis sube y se adelanta sobre los pedales; el tronco se recoloca para llegar a las manetas
    this.raiz.position.copy(this.posicionSentado).add(DE_PIE);
    this.anguloTroncoDePie = this.ajustarTronco();
    this.raiz.position.copy(this.posicionSentado);
  }

  /** Coloca la pelvis de forma que las caderas queden sobre el sillín. */
  private colocarCadera() {
    this.raiz.position.set(0, 0, 0);
    this.raiz.updateMatrixWorld(true);
    const padre = this.raiz.parent!;
    const mitad = this.huesos.thigh_l
      .getWorldPosition(new THREE.Vector3())
      .add(this.huesos.thigh_r.getWorldPosition(new THREE.Vector3()))
      .multiplyScalar(0.5);
    const mitadLocal = padre.worldToLocal(mitad);
    this.raiz.position.copy(this.postura.cadera).sub(mitadLocal);
    this.raiz.updateMatrixWorld(true);
  }

  private aMundo(v: THREE.Vector3) {
    return this.raiz.parent!.localToWorld(v.clone());
  }

  private dirMundo(x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).transformDirection(this.raiz.parent!.matrixWorld);
  }

  /** Espalda redondeada: la zona lumbar más levantada y la dorsal más plana. */
  private posarTronco(grados: number) {
    const H = this.huesos;
    const dir = (g: number) => {
      const a = ((grados + g) * Math.PI) / 180;
      return this.dirMundo(Math.cos(a), Math.sin(a), 0);
    };
    const hacia = (h: THREE.Bone, g: number) => apuntar(h, H.neck_01, h.getWorldPosition(new THREE.Vector3()).add(dir(g)));
    hacia(H.spine_01, 12);
    hacia(H.spine_02, -2);
    hacia(H.spine_03, -14);
  }

  /** Busca la inclinación del tronco con la que los brazos llegan cómodos al manillar. */
  private ajustarTronco() {
    const P = this.postura;
    const H = this.huesos;
    const padre = this.raiz.parent!;
    padre.updateWorldMatrix(true, true);
    let mejor = Infinity;
    let angulo = 30;
    for (let g = -5; g <= 70; g += 0.5) {
      for (const [h, q] of this.reposo) h.quaternion.copy(q);
      this.raiz.updateMatrixWorld(true);
      this.posarTronco(g);
      const hombro = padre.worldToLocal(H.upperarm_r.getWorldPosition(new THREE.Vector3()));
      let error: number;
      if (P.cabra && P.codo) {
        // Brazo casi vertical sobre el reposabrazos
        const codo = P.codo;
        error = Math.abs(hombro.distanceTo(codo) - this.largos.brazo) + 0.3 * Math.max(0, codo.x - hombro.x - 0.03);
      } else {
        const muneca = this.muneca(1).clone();
        error = Math.abs(hombro.distanceTo(muneca) - 0.9 * (this.largos.brazo + this.largos.antebrazo));
      }
      if (error < mejor) {
        mejor = error;
        angulo = g;
      }
    }
    return angulo;
  }

  /** Dedos y palma deseados para cada mano (coordenadas de la bici). */
  private agarreDeseado(s: number) {
    if (this.postura.cabra) {
      // Puños cerrados alrededor de las puntas verticales del acople, palmas enfrentadas
      const dedos = new THREE.Vector3(1, 0.08, 0).normalize();
      const palma = new THREE.Vector3(0, 0, -s);
      return { dedos, palma: palma.addScaledVector(dedos, -palma.dot(dedos)).normalize(), curva: [1.45, 1.45, 1.0], pulgar: 0.9 };
    }
    // Manos sobre las manetas: palma encima y algo hacia dentro, dedos por delante y abajo
    const dedos = new THREE.Vector3(0.93, -0.36, 0).normalize();
    const palma = new THREE.Vector3(0.1, -0.78, -0.55 * s).normalize();
    return { dedos, palma: palma.addScaledVector(dedos, -palma.dot(dedos)).normalize(), curva: [0.95, 1.05, 0.7], pulgar: 0.55 };
  }

  /** Muñeca (coordenadas de la bici) para el lado `s` (+1 = +Z). */
  private muneca(s: number) {
    const P = this.postura;
    const g = P.agarre.clone().setZ(P.agarre.z * s);
    if (P.cabra) return g;
    // La palma apoya en lo alto de la maneta: la muñeca queda detrás y por encima
    const { dedos, palma } = this.agarreDeseado(s);
    return g.addScaledVector(palma, -0.022).addScaledVector(dedos, -0.056);
  }

  /** Dorsal con el nombre (o solo el número si no hay nombre; `semilla` lo fija). */
  ponerDorsal(nombre: string | null, semilla: string) {
    const u = this.material.userData.uniformes;
    (u.uDorsal.value as THREE.Texture | null)?.dispose();
    u.uDorsal.value = texturaDorsal(nombre, semilla);
    u.uConDorsal.value = 1;
    this.nombreRopa = nombre ?? '';
    if (this.avatarRopa?.corre) this.actualizarColores(this.avatarRopa);
    this.nombreDiseno = nombre ?? '';
    if (this.avatarDiseno) this.actualizarColores(this.avatarDiseno);
  }

  /** Taller 3D: nombre que va dibujado en la equipación y último avatar aplicado. */
  private nombreDiseno = '';
  private avatarDiseno: Avatar | null = null;

  /** Nombre que va dibujado en el tritraje y último avatar aplicado. */
  private nombreRopa = '';
  private avatarRopa: Avatar | null = null;

  actualizarColores(a: Avatar) {
    this.avatarRopa = a;
    const u = this.material.userData.uniformes;
    u.uMaillot.value.set(a.maillot);
    u.uFranja.value.set(a.franja);
    u.uArcoiris.value = a.arcoiris ? 1 : 0;
    u.uCulotte.value.set(a.culotte);
    // Tono de piel relativo a la textura (que es de piel clara)
    const tono = new THREE.Color(this.ogro ? PIEL_OGRO : a.piel);
    u.uTono.value.setRGB(
      // Respecto al color medio de la textura (medido): con la referencia de la web, la piel salía
      // mucho más oscura y naranja que el tono elegido
      Math.min(2.6, (tono.r * 0.7) / PIEL_TEXTURA.r),
      Math.min(2.6, (tono.g * 0.7) / PIEL_TEXTURA.g),
      Math.min(2.6, (tono.b * 0.7) / PIEL_TEXTURA.b),
    );
    this.equipo.actualizarColores({ casco: a.casco, acento: a.franja });
    this.matZapatillas.userData.uniformes.uPintura2.value.set(a.franja);
    // Equipación dibujada (con el nombre del ciclista); el dorsal de papel sobra
    this.avatarDiseno = a;
    const e = equipacionPorId(a.equipacion);
    u.uConDiseno.value = e ? 1 : 0;
    u.uEspejoPierna.value = e?.letrasPierna ? 1 : 0;
    if (e) {
      u.uDiseno.value = texturaEquipacion(e, this.nombreDiseno);
      // Con nombre va dibujado en el maillot; sin nombre (bots), dorsal de papel con su número
      u.uConDorsal.value = this.nombreDiseno ? 0 : 1;
      u.uMaillot.value.set(e.maillot);
      u.uFranja.value.set(e.acento);
      u.uCulotte.value.set(e.culotte);
      this.equipo.actualizarColores({ casco: a.casco, acento: e.acento });
      this.matZapatillas.userData.uniformes.uPintura2.value.set(e.acento);
    }
    if (a.corre) {
      // Corriendo: su ropa y los colores de sus zapatillas
      colorearCorredor(u, a as AvatarWeb, this.nombreRopa);
      const z = prendaCorrer(atuendoDe(a).zapas)!.zapatilla!;
      this.matZapatillas.userData.uniformes.uPintura.value.set(z.suela);
      this.matZapatillas.userData.uniformes.uPintura2.value.set(z.color);
    }
  }

  /** Mano derecha hacia la cara, con los dedos cerrados sobre el gel. */
  private sujetarGel() {
    const m = this.manos.r;
    orientar(m.hueso, m.dedos, this.dirMundo(0.25, 0.85, -0.45).normalize());
    const F = this.dirMundo(0.25, 0.85, -0.45).normalize();
    const eje = new THREE.Vector3().crossVectors(F, this.dirMundo(0, 0, -1)).normalize();
    for (const dedo of m.falanges) dedo.forEach((f, i) => girarMundo(f, new THREE.Quaternion().setFromAxisAngle(eje, [0.9, 1, 0.6][i])));
    m.pulgar.forEach((f, i) => girarMundo(f, new THREE.Quaternion().setFromAxisAngle(eje, i === 0 ? 0.2 : 0.5)));
  }

  /** Orienta la mano (dedos y palma) y cierra los dedos alrededor del manillar. */
  private agarrar(lado: 'l' | 'r', s: number, deseado = this.agarreDeseado(s)) {
    const m = this.manos[lado];
    const { dedos, palma, curva, pulgar } = deseado;
    const F = this.dirMundo(dedos.x, dedos.y, dedos.z);
    const N = this.dirMundo(palma.x, palma.y, palma.z);
    // 1) dedos hacia delante  2) giro alrededor de los dedos hasta que la palma mire a la maneta
    orientar(m.hueso, m.dedos, F);
    const actual = m.palma.clone().applyQuaternion(m.hueso.getWorldQuaternion(new THREE.Quaternion()));
    const a = actual.addScaledVector(F, -actual.dot(F)).normalize();
    const angulo = Math.atan2(new THREE.Vector3().crossVectors(a, N).dot(F), a.dot(N));
    girarMundo(m.hueso, new THREE.Quaternion().setFromAxisAngle(F, angulo));
    // 3) dedos cerrados: cada falange gira hacia la palma
    const eje = new THREE.Vector3().crossVectors(F, N).normalize();
    for (const dedo of m.falanges) {
      dedo.forEach((f, i) => girarMundo(f, new THREE.Quaternion().setFromAxisAngle(eje, curva[i])));
    }
    m.pulgar.forEach((f, i) => girarMundo(f, new THREE.Quaternion().setFromAxisAngle(eje, pulgar * (i === 0 ? 0.3 : 0.6))));
  }

  /**
   * Coloca el cuerpo sobre la bici.
   * @param pedales posiciones de los pedales izquierdo y derecho (coordenadas de la bici)
   * @param anguloBiela para mover un poco los tobillos
   * @param comer 0 … 1: la mano derecha suelta el manillar y se lleva el gel a la boca
   */
  posar(
    pedales: { izq: THREE.Vector3; der: THREE.Vector3 },
    anguloBiela: number,
    dePie = 0,
    comer = 0,
    pedalesEn?: (a: number) => { izq: THREE.Vector3; der: THREE.Vector3 },
  ) {
    // Sentado y sin comer, la postura solo depende del ángulo de la biela: se saca de una tabla
    // (calcularla de cero cuesta ~1 ms por ciclista en un portátil)
    if (pedalesEn && dePie < 0.001 && comer === 0) {
      if (this.troncoListo) return this.piernasDeTabla(anguloBiela, pedalesEn);
      this.posarEntero(pedales, anguloBiela, 0, 0);
      this.troncoListo = true;
      return;
    }
    this.troncoListo = false;
    this.posarEntero(pedales, anguloBiela, dePie, comer);
  }

  private troncoListo = false;
  private tabla: THREE.Quaternion[][] | null = null;
  private static tablas = new Map<string, THREE.Quaternion[][]>();
  private static PASOS = 72;

  private piernasDeTabla(angulo: number, pedalesEn: (a: number) => { izq: THREE.Vector3; der: THREE.Vector3 }) {
    const N = JineteHumano.PASOS;
    const H = this.huesos;
    const piernas = [H.thigh_l, H.calf_l, H.foot_l, H.thigh_r, H.calf_r, H.foot_r];
    if (!this.tabla) {
      const clave = this.sexo + JSON.stringify(this.postura);
      let t = JineteHumano.tablas.get(clave);
      if (!t) {
        t = [];
        for (let i = 0; i < N; i++) {
          const a = (i / N) * Math.PI * 2;
          this.posarEntero(pedalesEn(a), a, 0, 0);
          t.push(piernas.map((h) => h.quaternion.clone()));
        }
        JineteHumano.tablas.set(clave, t);
      }
      this.tabla = t;
    }
    const x = ((angulo / (Math.PI * 2)) % 1 + 1) % 1 * N;
    const i = Math.floor(x) % N;
    const A = this.tabla[i], B = this.tabla[(i + 1) % N], k = x - Math.floor(x);
    for (let j = 0; j < 6; j++) piernas[j].quaternion.slerpQuaternions(A[j], B[j], k);
  }

  private posarEntero(pedales: { izq: THREE.Vector3; der: THREE.Vector3 }, anguloBiela: number, dePie: number, comer: number) {
    const H = this.huesos;
    const P = this.postura;
    const padre = this.raiz.parent!;
    // De pie (0 sentado … 1 de pie): pelvis arriba y adelante, con un vaivén lateral al pedalear
    const pie = P.cabra ? 0 : dePie;
    this.raiz.position.copy(this.posicionSentado).addScaledVector(DE_PIE, pie);
    this.raiz.position.z += pie * 0.035 * Math.sin(anguloBiela);
    padre.updateWorldMatrix(true, true);
    for (const [h, q] of this.reposo) h.quaternion.copy(q);
    this.raiz.updateMatrixWorld(true);

    // Tronco inclinado hacia el manillar, cuello y mirada al frente
    this.posarTronco(this.anguloTronco + (this.anguloTroncoDePie - this.anguloTronco) * pie);
    const pCuello = H.neck_01.getWorldPosition(new THREE.Vector3());
    apuntar(H.neck_01, H.Head, pCuello.add(this.dirMundo(P.cabra ? 0.72 : 0.5, P.cabra ? 0.69 : 0.86, 0)));
    orientar(H.Head, this.cara, this.dirMundo(1, P.cabra ? -0.1 : -0.16, 0));

    // Brazos (izquierdo del modelo = lado -Z de la bici)
    for (const [lado, s] of [['l', -1], ['r', 1]] as const) {
      const hombro = H[`upperarm_${lado}`].getWorldPosition(new THREE.Vector3());
      const k = lado === 'r' ? comer : 0;
      const mano = this.aMundo(this.muneca(s));
      let codo = P.codo
        ? this.aMundo(new THREE.Vector3(P.codo.x, P.codo.y, P.codo.z * s))
        : articulacion3D(hombro, mano, this.largos.brazo, this.largos.antebrazo, this.dirMundo(-0.25, -1, 0.75 * s));
      if (k > 0) {
        // Muñeca bajo la barbilla, algo por delante y hacia el lado; el codo baja y se abre
        // (dirMundo da direcciones de 1 m: se escala a la distancia de verdad)
        const boca = H.Head.getWorldPosition(new THREE.Vector3()).add(this.dirMundo(0.13, -0.05, 0.06).multiplyScalar(0.152));
        mano.lerp(boca, k);
        codo = codo.lerp(
          articulacion3D(hombro, mano, this.largos.brazo, this.largos.antebrazo, this.dirMundo(-0.2, -1, 0.9)),
          k,
        );
      }
      apuntar(H[`upperarm_${lado}`], H[`lowerarm_${lado}`], codo);
      apuntar(H[`lowerarm_${lado}`], H[`hand_${lado}`], mano);
      if (k < 0.5) this.agarrar(lado, s);
      else this.sujetarGel();
    }
    if (comer > 0.5) {
      // El gel, en la mano: un poco por delante de la palma, apuntando a la boca
      const m = this.manos.r;
      const dedos = m.dedos.clone().applyQuaternion(m.hueso.getWorldQuaternion(new THREE.Quaternion()));
      const pos = m.hueso.getWorldPosition(new THREE.Vector3()).addScaledVector(dedos, 0.06);
      this.gel.position.copy(padre.worldToLocal(pos));
      this.gel.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        dedos.transformDirection(padre.matrixWorld.clone().invert()),
      );
      this.gel.visible = true;
    } else {
      this.gel.visible = false;
    }

    // Piernas siguiendo a los pedales, con las rodillas hacia delante
    for (const [lado, pedal, fase] of [['l', pedales.izq, Math.PI], ['r', pedales.der, 0]] as const) {
      const cadera = H[`thigh_${lado}`].getWorldPosition(new THREE.Vector3());
      const pie = this.aMundo(pedal.clone().add(new THREE.Vector3(-0.03, 0.062, -Math.sign(pedal.z) * 0.012)));
      const rodilla = articulacion3D(cadera, pie, this.largos.muslo, this.largos.gemelo, this.dirMundo(1, 0.3, 0));
      apuntar(H[`thigh_${lado}`], H[`calf_${lado}`], rodilla);
      apuntar(H[`calf_${lado}`], H[`foot_${lado}`], pie);
      // Punta del pie: algo hacia abajo, más en la parte baja del pedaleo
      const a = anguloBiela + fase;
      const inclinacion = -0.3 + 0.2 * Math.sin(a);
      const punta = H[`foot_${lado}`]
        .getWorldPosition(new THREE.Vector3())
        .add(this.dirMundo(Math.cos(inclinacion), Math.sin(inclinacion), 0).multiplyScalar(0.15));
      apuntar(H[`foot_${lado}`], H[`ball_${lado}`], punta);
    }
  }

  // ---- Corriendo (sin bici) ----

  /** Ángulo del empeine con el pie plano, altura del tobillo sobre el suelo y de la cadera de pie. */
  private pieReposo: { angulo: number; tobillo: number; cadera: number } | null = null;

  /**
   * Postura de carrera.
   * @param fase 0 … 1: un ciclo completo (dos pasos); la derecha apoya en 0 y la izquierda en 0,5
   * @param v velocidad (m/s): cambia la zancada, el braceo y la inclinación; por debajo de ~7 km/h, anda
   * @param cuesta tangente de la pendiente del suelo
   */
  correr(fase: number, v: number, periodo: number, cuesta: number) {
    const H = this.huesos;
    const padre = this.raiz.parent!;
    const r = this.pieReposo!;
    const k = THREE.MathUtils.smoothstep(v, 1.7, 2.3); // 0 andando … 1 corriendo
    const brio = Math.min(1, v / 4.5); // amplitud de los gestos
    const quieto = v < 0.2;
    // Apoyo: lo que el suelo recorre bajo el cuerpo con el pie puesto (si no, parecería que patina)
    const apoyo = quieto ? 1 : Math.min(0.62 - 0.22 * k, 0.8 / (v * periodo));
    const largo = quieto ? 0 : v * periodo * apoyo;
    const delante = largo * (0.5 - 0.08 * k);
    const medio = apoyo / 2;
    const bote = quieto ? 0 : -(0.012 + 0.022 * k) * Math.cos(4 * Math.PI * (fase - medio)) * (2 * k - 1);
    const alto = r.cadera * (0.985 - 0.035 * k) + bote;
    this.raiz.position.copy(this.posicionSentado).sub(this.postura.cadera);
    this.raiz.position.y += alto;
    padre.updateWorldMatrix(true, true);
    for (const [h, q] of this.reposo) h.quaternion.copy(q);
    this.raiz.updateMatrixWorld(true);

    // Tronco casi vertical (algo más inclinado cuanto más deprisa y cuesta arriba), mirada al frente
    const giroTronco = 0.1 * brio * Math.cos(2 * Math.PI * (fase - 0.05));
    const inc = quieto ? 0.01 : 0.03 + 0.07 * k * brio + Math.max(0, cuesta) * 0.5;
    for (const [h, f] of [[H.spine_01, 0.8], [H.spine_02, 1], [H.spine_03, 1.2]] as const)
      apuntar(h, H.neck_01, h.getWorldPosition(new THREE.Vector3()).add(this.dirMundo(inc * f, 1, 0)));
    girarMundo(H.spine_02, new THREE.Quaternion().setFromAxisAngle(this.dirMundo(0, 1, 0), giroTronco));
    apuntar(H.neck_01, H.Head, H.neck_01.getWorldPosition(new THREE.Vector3()).add(this.dirMundo(0.16, 1, 0)));
    orientar(H.Head, this.cara, this.dirMundo(1, -0.06, 0));

    // Brazos: codo doblado y balanceo contrario a la pierna de su lado
    for (const [lado, s, f0] of [['l', -1, 0.5], ['r', 1, 0]] as const) {
      const vaiven = quieto ? 0 : Math.cos(2 * Math.PI * (fase - f0 - 0.05));
      // Con la pierna de su lado delante, el brazo va atrás
      const a = -0.18 * k - vaiven * (0.3 + 0.4 * k * brio);
      const doblez = 0.25 + 1.3 * k + (vaiven < 0 ? 0.25 : -0.1) * Math.abs(vaiven) * k;
      const hombro = H[`upperarm_${lado}`].getWorldPosition(new THREE.Vector3());
      const codo = hombro.clone().addScaledVector(this.dirMundo(Math.sin(a), -Math.cos(a), 0.16 * s), this.largos.brazo);
      apuntar(H[`upperarm_${lado}`], H[`lowerarm_${lado}`], codo);
      const b = a + doblez;
      const ante = this.dirMundo(Math.sin(b), -Math.cos(b), -0.3 * s * k * (vaiven < 0 ? 1 : 0.4));
      apuntar(H[`lowerarm_${lado}`], H[`hand_${lado}`], codo.clone().addScaledVector(ante, this.largos.antebrazo));
      // Puño suelto, con la palma hacia dentro
      const dedos = new THREE.Vector3(Math.sin(b), -Math.cos(b), -0.25 * s * k).normalize();
      const palma = new THREE.Vector3(0, 0, -s);
      this.agarrar(lado, s, { dedos, palma: palma.addScaledVector(dedos, -palma.dot(dedos)).normalize(), curva: [0.75, 0.95, 0.6], pulgar: 0.6 });
    }

    // Piernas: el pie sigue su recorrido (apoyo hacia atrás a la velocidad del suelo, y vuelta por el aire)
    const suave = (x: number) => x * x * (3 - 2 * x);
    const talon = 0.16 + 0.3 * k * brio; // lo que sube el pie por detrás
    for (const [lado, s, f0] of [['l', -1, 0.5], ['r', 1, 0]] as const) {
      const f = (((fase - f0) % 1) + 1) % 1;
      let x = 0;
      let y = 0;
      let punta = 0; // giro del pie respecto al suelo (positivo: puntera arriba)
      if (!quieto) {
        if (f < apoyo) {
          const u = f / apoyo;
          x = delante - largo * u;
          // Llega de talón (andando, más) y al final se levanta el talón
          const sube = u > 0.55 ? suave((u - 0.55) / 0.45) : 0;
          punta = (0.22 - 0.1 * k) * Math.max(0, 1 - u / 0.15) - 0.75 * sube;
          y = 0.085 * sube;
        } else {
          const u = (f - apoyo) / (1 - apoyo);
          x = delante - largo * (1 - suave(u)) - 0.1 * k * Math.sin(Math.PI * Math.min(1, u * 1.6));
          y = 0.085 * (1 - u) * (1 - u) + talon * Math.sin(Math.PI * Math.pow(u, 0.75));
          punta = THREE.MathUtils.lerp(-0.75 - 0.45 * k * Math.sin(Math.PI * Math.min(1, u * 1.5)), 0.22 - 0.1 * k, suave(u));
        }
      }
      const cadera = H[`thigh_${lado}`].getWorldPosition(new THREE.Vector3());
      const pie = this.aMundo(new THREE.Vector3(x, r.tobillo + y + x * cuesta, (0.085 - 0.03 * k) * s));
      const rodilla = articulacion3D(cadera, pie, this.largos.muslo, this.largos.gemelo, this.dirMundo(1, 0.2, 0));
      apuntar(H[`thigh_${lado}`], H[`calf_${lado}`], rodilla);
      apuntar(H[`calf_${lado}`], H[`foot_${lado}`], pie);
      const a = r.angulo + punta + Math.atan(cuesta);
      const p = H[`foot_${lado}`].getWorldPosition(new THREE.Vector3()).add(this.dirMundo(Math.cos(a), Math.sin(a), 0.1 * s).multiplyScalar(0.15));
      apuntar(H[`foot_${lado}`], H[`ball_${lado}`], p);
    }
  }

  destruir() {
    this.gel.geometry.dispose();
    this.gel.removeFromParent();
    (this.material.userData.uniformes.uDorsal.value as THREE.Texture | null)?.dispose();
    this.materiales.forEach((m) => m.dispose());
    this.equipo.destruir();
    // Las zapatillas (normal y ligera) se crean para cada ciclista
    this.raiz.traverse((o) => {
      if ((o as THREE.Mesh).material !== this.matZapatillas) return;
      (o as THREE.Mesh).geometry.dispose();
      (o.userData.lejos as THREE.BufferGeometry | undefined)?.dispose();
      (o.userData.cerca as THREE.BufferGeometry | undefined)?.dispose();
    });
    // La textura de los huesos es de cada ciclista: sin esto se quedaba en la memoria gráfica
    this.raiz.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && (o as THREE.SkinnedMesh).skeleton.dispose());
    this.raiz.removeFromParent();
  }
}
