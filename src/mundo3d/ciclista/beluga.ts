/**
 * Jinete beluga (Taller 3D, 1-12): personaje propio hecho por código (campos de distancia), con el estilo
 * rechoncho de las pegatinas del club. Va montada como el ciclista humano (misma interfaz que JineteHumano),
 * pedalea, mueve la cola y solo se le cambia la equipación (piel, pelo y casco no existen aquí).
 *
 * Piezas rígidas: cuerpo con cabeza y brazos (según la postura de cada bici), cola, y por cada lado muslo,
 * pantorrilla y pie. Las juntas son redondas, así que al doblarse no se abren.
 */
import * as THREE from 'three';
import type { Avatar } from './avatar';
import { mallaGuardada } from './cacheMallas';
import { equipacionPorId, texturaEquipacion } from './equipaciones';
import type { PosturaBici } from './ciclistaHumano';
import { factorDetalleAhora, libre, mallaSdf, smax, smin, tubo, tuboCurvo, type Primitiva, type Vec } from './sdf';

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const aVec = (v: THREE.Vector3): Vec => [v.x, v.y, v.z];

/** Elipsoide girado `ang` en el plano de la bici. */
function elipsoide(c: THREE.Vector3, r: Vec, ang: number, k: number, id: number, resta = false): Primitiva {
  const co = Math.cos(ang), se = Math.sin(ang);
  const m = Math.min(...r);
  const R = Math.max(r[0], r[1]) + k;
  return libre(
    (x, y, z) => {
      const dx = x - c.x, dy = y - c.y;
      const u = (dx * co + dy * se) / r[0], v = (dy * co - dx * se) / r[1], w = (z - c.z) / r[2];
      const e = Math.hypot(u, v, w);
      // Distancia aproximada, mejor que (e-1)*radio menor lejos de la superficie
      const g = Math.hypot(u / r[0], v / r[1], w / r[2]);
      return e < 1e-4 ? -m : (e * (e - 1)) / Math.max(g, 1e-4);
    },
    [c.x - R, c.y - R, c.z - r[2] - k],
    [c.x + R, c.y + R, c.z + r[2] + k],
    { k, id, resta },
  );
}

/** Pieza redonda que cuelga de su junta hacia -Y, con el radio que diga `R` a lo largo. */
function huso(L: number, R: (t: number) => number, curva = 0): Primitiva {
  const m = 0.16;
  return libre(
    (x, y, z) => {
      const t = Math.min(1, Math.max(0, -y / L));
      return Math.hypot(x - curva * Math.sin(t * Math.PI), y + t * L, z) - R(t);
    },
    [-m, -L - m, -m], [m, m, m], { id: 1 },
  );
}

const ID = { tronco: 1, cabeza: 2, brazo: 3, antebrazo: 4 };

interface Piezas {
  cuerpo: THREE.BufferGeometry;
  cola: THREE.BufferGeometry;
  muslo: THREE.BufferGeometry;
  gemelo: THREE.BufferGeometry;
  pie: THREE.BufferGeometry;
  ojos: THREE.BufferGeometry;
  eje0: THREE.Vector3;
  eje1: THREE.Vector3;
  cabeza: THREE.Vector3;
  baseCola: THREE.Vector3;
  /** Centro de la cabeza (x, y) y giro de la cara (z). */
  cara: THREE.Vector3;
  largo: number;
}
const cache = new Map<string, Piezas>();

/** Medidas comunes: cadera de cada pierna y largo de cada hueso (para llegar justo al pedal más lejano). */
const Z_CADERA = 0.108;
const LARGO = 0.445;

function piezas(p: PosturaBici, modelo: string): Piezas {
  const clave = `${modelo}|${factorDetalleAhora()}`;
  let r = cache.get(clave);
  if (r) return r;
  const H = p.cadera.clone().setZ(0);
  // Todo se define con la espalda de ruta y se inclina entero en la cabra
  const inc = p.cabra ? -0.24 : -0.02;
  const pt = (x: number, y: number, z = 0) => V(H.x + x * Math.cos(inc) - y * Math.sin(inc), H.y + x * Math.sin(inc) + y * Math.cos(inc), z);
  const eje0 = pt(-0.03, -0.03);
  const eje1 = pt(0.33, 0.4);

  // --- Cuerpo, cabeza y brazos ---
  const cab = pt(0.4, 0.44);
  const mira = p.cabra ? -0.02 : -0.1; // hacia dónde apunta la cara
  const cc = (x: number, y: number, z = 0) => V(cab.x + x * Math.cos(mira) - y * Math.sin(mira), cab.y + x * Math.sin(mira) + y * Math.cos(mira), z);
  const prims: Primitiva[] = [
    elipsoide(pt(0.0, 0.02), [0.2, 0.175, 0.205], 0.4 + inc, 0, ID.tronco),
    elipsoide(pt(0.1, 0.16), [0.245, 0.225, 0.245], 0.75 + inc, 0.14, ID.tronco),
    elipsoide(pt(0.21, 0.3), [0.23, 0.222, 0.232], 0.8 + inc, 0.14, ID.tronco),
    elipsoide(pt(0.31, 0.38), [0.205, 0.21, 0.212], 0.6 + inc, 0.12, ID.cabeza),
    elipsoide(cc(0.03, 0.02), [0.192, 0.182, 0.188], mira, 0.12, ID.cabeza),
    // Melón: la frente redonda de la beluga, adelantada
    elipsoide(cc(0.14, 0.062), [0.135, 0.13, 0.142], mira - 0.15, 0.07, ID.cabeza),
    // Morro: labio de arriba y labio de abajo
    elipsoide(cc(0.152, -0.062), [0.13, 0.058, 0.118], mira - 0.1, 0.06, ID.cabeza),
    elipsoide(cc(0.138, -0.128), [0.116, 0.046, 0.102], mira - 0.02, 0.05, ID.cabeza),
    elipsoide(cc(0.05, -0.12), [0.13, 0.08, 0.14], mira, 0.08, ID.cabeza),
  ];
  for (const s of [-1, 1]) {
    const hombro = pt(0.235, 0.27, s * 0.18);
    const mano = p.agarre.clone().setZ(p.agarre.z * s).add(V(-0.035, 0.035, 0));
    const dir = mano.clone().sub(hombro);
    const codo = p.codo
      ? p.codo.clone().setZ(p.codo.z * s).add(V(0, 0.03, 0))
      : hombro.clone().addScaledVector(dir, 0.52).add(V(-0.05, -0.075, s * 0.05));
    prims.push(
      tubo(aVec(hombro), aVec(codo), 0.1, 0.098, 0.074, 0.072, { k: 0.07, id: ID.brazo }),
      tubo(aVec(codo), aVec(mano), 0.07, 0.07, 0.05, 0.052, { k: 0.02, id: ID.antebrazo }),
      // Mano: manopla con el pulgar por debajo, agarrando la maneta
      elipsoide(mano.clone().add(V(0.028, -0.004, 0)), [0.066, 0.048, 0.052], p.cabra ? 0.2 : -0.45, 0.03, ID.antebrazo),
      tubo(aVec(mano.clone().add(V(0.0, -0.012, -s * 0.03))), aVec(mano.clone().add(V(0.05, -0.05, -s * 0.034))), 0.019, 0.019, 0.015, 0.015, { k: 0.02, id: ID.antebrazo }),
    );
  }
  // Espiráculo (el agujero de respirar)
  prims.push(elipsoide(cc(-0.03, 0.2), [0.014, 0.02, 0.02], mira, 0.012, 0, true));
  const campo = (q: THREE.Vector3) => prims.reduce((d, x) => {
    if (q.x < x.min[0] || q.y < x.min[1] || q.z < x.min[2] || q.x > x.max[0] || q.y > x.max[1] || q.z > x.max[2]) return d;
    const v = x.d(q.x, q.y, q.z);
    return x.resta ? smax(d, -v, x.k ?? 0) : smin(d, v, x.k ?? 0);
  }, 1);

  const cuerpo = mallaGuardada(`beluga4|${modelo}`, () => mallaSdf(prims, {
    paso: 0.0125,
    atributo: (x, y, z) => {
      // Peso de brazo por distancias (borde liso, sin dientes) y cuánto se ha avanzado por él
      const s = z < 0 ? -1 : 1;
      const hombro = pt(0.235, 0.27, s * 0.18);
      const mano = p.agarre.clone().setZ(p.agarre.z * s).add(V(-0.035, 0.035, 0));
      const codo = p.codo ? p.codo.clone().setZ(p.codo.z * s).add(V(0, 0.03, 0)) : hombro.clone().addScaledVector(mano.clone().sub(hombro), 0.52).add(V(-0.05, -0.075, s * 0.05));
      const a = codo.clone().sub(hombro);
      const t = V(x, y, z).sub(hombro).dot(a) / a.lengthSq();
      let dB = 0.2, dO = 0.2, ante = 0.2;
      for (const q of prims) {
        if (q.resta || q.id === undefined) continue;
        const d = q.d(x, y, z);
        if (q.id === ID.antebrazo) ante = Math.min(ante, d);
        if (q.id === ID.brazo || q.id === ID.antebrazo) dB = Math.min(dB, d);
        else dO = Math.min(dO, d);
      }
      return [THREE.MathUtils.clamp((dO - dB) / 0.05 + 0.5, 0, 1), ante < dB + 0.002 ? Math.max(0.9, t) : t, 0, 0];
    },
  }));

  // --- Cola: sale de detrás, baja un poco y acaba en la aleta, hacia arriba (coordenadas de su base) ---
  const baseCola = pt(-0.1, -0.005);
  const cola = mallaGuardada('beluga4|cola', () => {
    const cp: Vec[] = [[0.06, 0, 0], [-0.12, -0.015, 0], [-0.27, -0.045, 0], [-0.4, -0.02, 0]];
    const q = tuboCurvo(cp, (t) => 0.126 - 0.1 * t ** 0.9, (t) => 0.126 - 0.088 * t ** 0.9, { k: 0.03, divisiones: 22, id: 1 });
    for (const x of q) x.k = 0.05; // (sin anillos entre tramos)
    for (const x of q) for (let i = 0; i < 3; i++) (x.min[i] -= 0.05), (x.max[i] += 0.05);
    for (const s of [-1, 1]) {
      q.push(
        tubo([-0.385, -0.02, s * 0.015], [-0.5, 0.075, s * 0.19], 0.02, 0.05, 0.009, 0.028, { k: 0.05, id: 1, lateral: [1, 0.2, 0] }),
        tubo([-0.4, -0.015, s * 0.02], [-0.56, 0.1, s * 0.13], 0.016, 0.045, 0.007, 0.02, { k: 0.05, id: 1, lateral: [1, 0.2, 0] }),
      );
    }
    return mallaSdf(q, { paso: 0.011, atributo: (x) => [0, -x, 3, 0] });
  });

  // --- Piernas (cada pieza cuelga hacia -Y desde su junta) ---
  const muslo = mallaGuardada('beluga4|muslo', () => mallaSdf(
    [huso(LARGO, (t) => 0.112 - 0.034 * t + 0.008 * Math.exp(-(((t - 0.35) / 0.25) ** 2)))],
    { paso: 0.0125, atributo: (_x, y) => [0, -y / LARGO, 1, 0] },
  ));
  const gemelo = mallaGuardada('beluga4|gemelo', () => mallaSdf(
    [huso(LARGO, (t) => 0.07 - 0.02 * t + 0.014 * Math.exp(-(((t - 0.36) / 0.22) ** 2)), -0.012)],
    { paso: 0.0125, atributo: (_x, y) => [0, -y / LARGO, 2, 0] },
  ));
  // Pie descalzo y grande, con cuatro dedos (apunta a +X; el tobillo es el origen)
  const pie = mallaGuardada('beluga4|pie', () => {
    const q: Primitiva[] = [
      elipsoide(V(0, -0.012), [0.056, 0.05, 0.05], 0, 0, 1),
      elipsoide(V(0.06, -0.045), [0.105, 0.036, 0.055], -0.08, 0.05, 1),
      elipsoide(V(-0.022, -0.05), [0.045, 0.032, 0.042], 0, 0.04, 1),
    ];
    for (const [i, z] of [-0.04, -0.014, 0.013, 0.037].entries()) q.push(elipsoide(V(0.152 - Math.abs(i - 1.2) * 0.011, -0.052, z), [0.027, 0.02, 0.0155], 0, 0.008, 1));
    return mallaSdf(q, { paso: 0.008, atributo: () => [0, 0, 2, 0] });
  });

  // --- Ojos: pequeños y oscuros, con párpado y brillo, pegados a la superficie ---
  const ojos = (() => {
    const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
    const bola = (c: THREE.Vector3, rad: number, color: THREE.Color, esc = V(1, 1, 1)) => {
      const g = new THREE.SphereGeometry(rad, 16, 12);
      const b = pos.length / 3;
      const P = g.getAttribute('position'), N = g.getAttribute('normal');
      for (let i = 0; i < P.count; i++) {
        pos.push(c.x + P.getX(i) * esc.x, c.y + P.getY(i) * esc.y, c.z + P.getZ(i) * esc.z);
        nor.push(N.getX(i), N.getY(i), N.getZ(i));
        col.push(color.r, color.g, color.b);
      }
      for (const i of g.index!.array) idx.push(b + i);
      g.dispose();
    };
    for (const s of [-1, 1]) {
      const d = V(Math.cos(mira) * 0.46 - Math.sin(mira) * 0.06, Math.sin(mira) * 0.46 + Math.cos(mira) * 0.06, s * 0.88).normalize();
      const o = cc(0.06, -0.005);
      const q = o.clone();
      for (let i = 0; i < 120 && campo(q) < 0; i++) q.addScaledVector(d, 0.003);
      bola(q.clone().addScaledVector(d, -0.014), 0.028, new THREE.Color(0x9fb4bf), V(1.12, 0.95, 0.8)); // párpado
      bola(q.clone().addScaledVector(d, -0.004), 0.0215, new THREE.Color(0x0b0d10));
      bola(q.clone().addScaledVector(d, 0.013).add(V(0.006, 0.0075, 0)), 0.0055, new THREE.Color(0xffffff));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  })();

  r = { cuerpo, cola, muslo, gemelo, pie, ojos, eje0, eje1, cabeza: cc(0.1, 0.0), baseCola, cara: V(cab.x, cab.y, mira), largo: LARGO };
  cache.set(clave, r);
  return r;
}

function materialBeluga(p: Piezas) {
  const uniformes = {
    uMaillot: { value: new THREE.Color() },
    uFranja: { value: new THREE.Color() },
    uCulotte: { value: new THREE.Color() },
    uDiseno: { value: null as THREE.Texture | null },
    uConDiseno: { value: 0 },
    uFino: { value: 0 },
    uEje0: { value: p.eje0 },
    uEje1: { value: p.eje1 },
    /** Cara: centro de la cabeza y hacia dónde mira (para pintar la sonrisa). */
    uCara: { value: p.cara },
  };
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.45 });
  m.userData.uniformes = uniformes;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 zona;\nvarying vec4 vZona;\nvarying vec3 vRest;\nvarying vec3 vRestN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZona = zona; vRest = position; vRestN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec4 vZona; varying vec3 vRest; varying vec3 vRestN;
        uniform vec3 uMaillot, uFranja, uCulotte, uEje0, uEje1, uCara;
        uniform sampler2D uDiseno; uniform float uConDiseno, uFino;
        float bandaB( float x, float a, float b, float w ) { return smoothstep( a - w, a + w, x ) * ( 1.0 - smoothstep( b - w, b + w, x ) ); }
        // Equipación (mismo lienzo que el ciclista humano); x da la vuelta: derivadas sin salto en la costura
        vec3 telaB( vec2 uv ) {
          vec2 dx = dFdx( uv ), dy = dFdy( uv );
          vec2 u2 = vec2( fract( uv.x + 0.5 ), uv.y );
          vec2 dx2 = dFdx( u2 ), dy2 = dFdy( u2 );
          if ( abs( dx2.x ) + abs( dy2.x ) < abs( dx.x ) + abs( dy.x ) ) { dx = dx2; dy = dy2; }
          float k = min( 1.0, 0.012 / max( length( dx ) + length( dy ), 1e-6 ) );
          return textureGrad( uDiseno, vec2( uv.x, 1.0 - uv.y ), vec2( dx.x, -dx.y ) * k, vec2( dy.x, -dy.y ) * k ).rgb;
        }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        vec3 nR = normalize( vRestN );
        // Piel: gris azulado por arriba, casi blanca por debajo, con manchas muy suaves
        float manchas = sin( vRest.x * 23.0 + 1.7 * sin( vRest.y * 17.0 ) ) * sin( vRest.y * 21.0 + vRest.z * 19.0 );
        vec3 piel = mix( vec3( 0.68, 0.76, 0.79 ), vec3( 0.36, 0.495, 0.575 ), smoothstep( -0.55, 0.75, nR.y ) );
        piel *= 1.0 + 0.035 * manchas;
        vec3 col = piel;
        float tela = 0.0;
        float w = max( fwidth( vZona.y ), 1e-4 );
        vec3 ejeB = uEje1 - uEje0;
        float largoB = length( ejeB );
        vec3 dB = ejeB / largoB;
        if ( vZona.z > 2.5 ) {
          // Cola: el culotte llega hasta donde empieza
          tela = 1.0 - smoothstep( 0.035 - w, 0.035 + w, vZona.y );
          col = mix( piel, mix( uCulotte, uFranja, bandaB( vZona.y, 0.02, 0.035, w ) ), tela );
        } else if ( vZona.z > 1.5 ) {
          col = piel;
        } else if ( vZona.z > 0.5 ) {
          // Muslo con culotte corto
          tela = 1.0 - smoothstep( 0.7 - w, 0.7 + w, vZona.y );
          vec3 c = mix( uCulotte, uFranja, bandaB( vZona.y, 0.65, 0.7, w ) );
          if ( uConDiseno > 0.5 ) c = telaB( vec2( 0.5 + atan( nR.z, nR.x ) / 6.28318, ( 652.0 + 366.0 * clamp( vZona.y / 0.7, 0.0, 1.0 ) ) / 1024.0 ) );
          col = mix( piel, c, tela );
        } else if ( vZona.x > 0.5 ) {
          // Brazo con manga corta
          float s = vZona.y / 0.62;
          tela = 1.0 - smoothstep( 1.0 - w, 1.0 + w, s );
          vec3 c = mix( uMaillot, uFranja, bandaB( s, 0.9, 1.0, w ) );
          if ( uConDiseno > 0.5 ) c = telaB( vec2( 0.5 + atan( nR.z, nR.x ) / 6.28318, ( 522.0 + 110.0 * clamp( s, 0.0, 1.0 ) ) / 1024.0 ) );
          col = mix( piel, c, tela );
        } else {
          // Tronco: a lo largo de la espalda y alrededor
          vec3 q = vRest - uEje0;
          float t = dot( q, dB ) / largoB;
          vec3 arribaB = vec3( -dB.y, dB.x, 0.0 ); // hacia la espalda
          float u = 0.5 - atan( q.z, -dot( q, arribaB ) ) / 6.28318;
          float wt = max( fwidth( t ), 1e-4 );
          float cuello = 0.83 + 0.07 * cos( ( u - 0.5 ) * 6.28318 ) * -1.0;
          tela = 1.0 - smoothstep( cuello - wt, cuello + wt, t );
          float v = clamp( ( cuello - t ) / ( cuello - 0.12 ), 0.0, 1.0 );
          vec3 c = uMaillot;
          if ( uConDiseno > 0.5 ) c = telaB( vec2( u, 0.008 + v * 0.484 ) );
          c = mix( c, uFranja, bandaB( t, cuello - 0.035, cuello, wt ) );
          c = mix( uCulotte, c, smoothstep( 0.12 - wt, 0.12 + wt, t ) );
          c *= 1.0 - 0.28 * ( bandaB( t, 0.12, 0.128, wt ) + bandaB( t, 0.15, 0.156, wt ) );
          col = mix( piel, c, tela );
          // Sonrisa: raya fina que sube hacia los mofletes, con el labio de abajo algo más claro
          vec2 cf = vRest.xy - uCara.xy;
          cf = vec2( cf.x * cos( uCara.z ) + cf.y * sin( uCara.z ), cf.y * cos( uCara.z ) - cf.x * sin( uCara.z ) );
          float sube = clamp( ( 0.2 - cf.x ) / 0.16, 0.0, 1.0 );
          float bocaY = -0.103 + 0.062 * sube * sube;
          float wb = max( fwidth( cf.y ), 0.0006 );
          float largoBoca = smoothstep( 0.036, 0.05, cf.x );
          float gr = 0.0042 * ( 0.45 + 0.55 * smoothstep( 0.03, 0.12, cf.x ) );
          float boca = ( 1.0 - smoothstep( gr - wb, gr + wb, abs( cf.y - bocaY ) ) ) * largoBoca * ( 1.0 - tela );
          float labio = smoothstep( 0.0, 0.012, bocaY - cf.y ) * ( 1.0 - smoothstep( 0.02, 0.06, bocaY - cf.y ) ) * largoBoca * ( 1.0 - tela );
          col = mix( col, col * 1.07, labio );
          col = mix( col, vec3( 0.07, 0.085, 0.1 ), boca * 0.9 );
        }
        diffuseColor.rgb = col;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.66, tela );')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if ( uFino > 0.5 ) {
          float zT = tela * 0.00007 * sin( vRest.x * 2300.0 + vRest.z * 900.0 ) * sin( vRest.y * 2300.0 );
          vec3 dpx = dFdx( -vViewPosition ), dpy = dFdy( -vViewPosition );
          vec3 r1 = cross( dpy, normal ), r2 = cross( normal, dpx );
          float det = dot( dpx, r1 );
          normal = normalize( abs( det ) * normal - sign( det ) * ( dFdx( zT ) * r1 + dFdy( zT ) * r2 ) );
        }`,
      )
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - tela;\n#endif');
  };
  m.customProgramCacheKey = () => 'beluga-4';
  return m;
}

const matOjos = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
const ABAJO = new THREE.Vector3(0, -1, 0);

export class JineteBeluga {
  readonly raiz = new THREE.Group();
  readonly material: THREE.MeshPhysicalMaterial;
  /** Para la cámara del vestuario (como el esqueleto del humano). */
  readonly huesos = { Head: new THREE.Object3D() };
  private cola: THREE.Group;
  private piernas: { lado: number; muslo: THREE.Mesh; gemelo: THREE.Mesh; pie: THREE.Mesh }[] = [];
  private nombre = '';
  private avatar: Avatar;
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private c = new THREE.Vector3();

  constructor(avatar: Avatar, private postura: PosturaBici, padre: THREE.Object3D) {
    this.avatar = avatar;
    const p = piezas(postura, avatar.modelo);
    this.material = materialBeluga(p);
    const malla = (g: THREE.BufferGeometry, m: THREE.Material, en: THREE.Object3D) => {
      const o = new THREE.Mesh(g, m);
      o.castShadow = o.receiveShadow = true;
      o.userData.jinete = true; // (grupo.ts: no es parte de la bici)
      en.add(o);
      return o;
    };
    malla(p.cuerpo, this.material, this.raiz).name = 'beluga';
    malla(p.ojos, matOjos, this.raiz);
    this.cola = new THREE.Group();
    this.cola.position.copy(p.baseCola);
    malla(p.cola, this.material, this.cola);
    this.raiz.add(this.cola);
    for (const lado of [-1, 1])
      this.piernas.push({ lado, muslo: malla(p.muslo, this.material, padre), gemelo: malla(p.gemelo, this.material, padre), pie: malla(p.pie, this.material, padre) });
    this.huesos.Head.position.copy(p.cabeza);
    this.raiz.add(this.huesos.Head);
    padre.add(this.raiz);
    // Las piernas cuelgan de la raíz para esconderse con ella, pero sin su balanceo
    for (const x of this.piernas) for (const m of [x.muslo, x.gemelo, x.pie]) this.raiz.add(m);
  }

  posar(pedales: { izq: THREE.Vector3; der: THREE.Vector3 }, angulo: number) {
    // Balanceo suave del cuerpo alrededor de las manos (que no se sueltan) y coletazo
    const bal = 0.008 * Math.sin(angulo * 2);
    this.cola.rotation.set(0, 0.16 * Math.sin(angulo), 0.1 * Math.sin(angulo * 2 + 0.6) + 0.04);
    for (const x of this.piernas) {
      const pedal = x.lado < 0 ? pedales.izq : pedales.der;
      const a = angulo + (x.lado < 0 ? Math.PI : 0);
      const incl = -0.16 + 0.2 * Math.sin(a);
      const cadera = this.a.set(this.postura.cadera.x + 0.005, this.postura.cadera.y - 0.01 + bal, x.lado * Z_CADERA);
      // Tobillo: la planta (parte delantera del pie) apoya en el pedal
      const tob = this.b.set(pedal.x - 0.085 * Math.cos(incl), pedal.y + 0.096 - 0.085 * Math.sin(incl), x.lado * 0.135);
      let d = cadera.distanceTo(tob);
      const L = LARGO;
      if (d > 2 * L * 0.998) {
        // Muy estirada: el talón cede un poco
        tob.sub(cadera).multiplyScalar((2 * L * 0.998) / d).add(cadera);
        d = 2 * L * 0.998;
      }
      const alto = Math.sqrt(Math.max(0, L * L - (d * d) / 4));
      // Rodilla: hacia delante y arriba, perpendicular a cadera-tobillo, y algo abierta
      const dir = this.c.copy(tob).sub(cadera).divideScalar(d);
      const rodilla = new THREE.Vector3().addVectors(cadera, tob).multiplyScalar(0.5);
      const polo = new THREE.Vector3(1, 0.3, x.lado * 0.22);
      polo.addScaledVector(dir, -polo.dot(dir)).normalize();
      rodilla.addScaledVector(polo, alto);
      x.muslo.position.copy(cadera);
      x.muslo.quaternion.setFromUnitVectors(ABAJO, rodilla.clone().sub(cadera).normalize());
      x.gemelo.position.copy(rodilla);
      x.gemelo.quaternion.setFromUnitVectors(ABAJO, tob.clone().sub(rodilla).normalize());
      x.pie.position.copy(tob);
      x.pie.rotation.set(0, -x.lado * 0.06, incl);
    }
  }

  actualizarColores(a: Avatar) {
    this.avatar = a;
    const u = this.material.userData.uniformes;
    u.uMaillot.value.set(a.maillot);
    u.uFranja.value.set(a.franja);
    u.uCulotte.value.set(a.culotte);
    const e = equipacionPorId(a.equipacion);
    u.uConDiseno.value = e ? 1 : 0;
    if (e) {
      u.uDiseno.value = texturaEquipacion(e, this.nombre);
      u.uMaillot.value.set(e.maillot);
      u.uFranja.value.set(e.acento);
      u.uCulotte.value.set(e.culotte);
    }
  }

  ponerDorsal(nombre: string | null, _semilla: string) {
    this.nombre = nombre ?? '';
    this.actualizarColores(this.avatar);
  }

  destruir() {
    this.material.dispose();
    this.raiz.removeFromParent();
  }
}
