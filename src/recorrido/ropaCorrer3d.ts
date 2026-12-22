/**
 * Ropa de correr en 3D, común a los gráficos clásicos y a los nuevos.
 *
 * - Lo ajustado (mallas, tritrajes) se pinta sobre el cuerpo en su sombreador (GLSL_ATUENDO).
 * - Lo holgado (camiseta, tirantes, pantalones) es además una malla aparte: un trozo del cuerpo separado de la
 *   piel, con el mismo esqueleto. Los bordes los recorta el sombreador, así salen limpios.
 */
import * as THREE from 'three';
import type { Avatar } from './avatar';
import { atuendoDe, prendaCorrer } from './ropaCorrer';

/** Hasta dónde baja cada pantalón (parte del muslo; las largas siguen por la pierna). */
const BAJO_PIERNA: Record<string, number> = { pantalon: 0.66, atletismo: 0.36, mallasCortas: 0.6, mallasLargas: 9 };
const CORTE_MANGA = 0.56;

export function uniformesAtuendo() {
  return {
    uAtuendo: { value: 0 },
    /** 0 camiseta, 1 tirantes, 2 tritraje. */
    uRArriba: { value: 0 },
    /** Final de la pernera (parte del muslo) y 1 si es holgado. */
    uRPierna: { value: new THREE.Vector2(0.66, 1) },
    uRColor: { value: new THREE.Color() },
    uRColor2: { value: new THREE.Color() },
    /** Color de los detalles de cada pieza (claro u oscuro, para que se vea). */
    uRDetalle: { value: new THREE.Color() },
    uRDetalle2: { value: new THREE.Color() },
    /** Color de la zapatilla: el del pie, por si asoma. */
    uRZapa: { value: new THREE.Color() },
    uRDiseno: { value: null as THREE.Texture | null },
    uRConDiseno: { value: 0 },
    uREspejo: { value: 0 },
  };
}

/** Declaraciones (tras los uniformes del cuerpo). */
export const GLSL_ATUENDO_COMUN = `
        uniform float uAtuendo, uRArriba, uRConDiseno, uREspejo;
        uniform vec2 uRPierna;
        uniform vec3 uRColor, uRColor2, uRDetalle, uRDetalle2, uRZapa;
        uniform sampler2D uRDiseno;
        vec3 disenoR( vec2 uv, vec2 dx, vec2 dy ) {
          float k = min( 1.0, 0.012 / max( length( dx ) + length( dy ), 1e-6 ) );
          return textureGrad( uRDiseno, uv, dx * k, dy * k ).rgb;
        }
        float tSegR( int i, vec3 p ) { vec3 ab = uSegB[ i ] - uSegA[ i ]; return clamp( dot( p - uSegA[ i ], ab ) / dot( ab, ab ), 0.0, 1.0 ); }
`;

/** Va justo antes de «Dentro del casco»: cambia color, tela, arrugas y rugosidad de lo que tape la ropa. */
export const GLSL_ATUENDO = `
        if ( uAtuendo > 0.5 ) {
          #ifdef CAPA
            float mg = 0.0;
          #else
            float mg = 1.0; // el cuerpo, bajo lo holgado, se pinta hasta un poco antes del borde
          #endif
          bool tri = uRArriba > 1.5;
          float signoX = sign( vRest.x );
          float fuera = nR.x * signoX;
          float alt = vRest.y - uBajo;
          bool muslo = seg == 9 || seg == 10;
          bool gemelo = seg == 11 || seg == 12;
          // Dibujo de los tritrajes (misma disposición que las equipaciones de ciclismo)
          float ejeTz = uSegA[ 0 ].z + ( uSegB[ 0 ].z - uSegA[ 0 ].z ) * tSegR( 0, vRest );
          bool izqR = vRest.x * uSegA[ 3 ].x > 0.0;
          float tMaR = izqR ? tSegR( 3, vRest ) : tSegR( 4, vRest );
          float tPiR = vRest.x * uSegA[ 9 ].x > 0.0 ? tSegR( 9, vRest ) : tSegR( 10, vRest );
          vec2 rTr = vec2( atan( vRest.x, vRest.z - ejeTz ) / 6.2831853 + 0.5, 0.51 + 0.485 * clamp( alt / max( uCuello.x - uBajo, 0.01 ), 0.0, 1.0 ) );
          vec2 rMa = vec2( atan( nR.z, nR.y * signoX ) / 6.2831853 + 0.5, 0.492 - 0.112 * clamp( tMaR / 0.5, 0.0, 1.0 ) );
          vec2 rPi = vec2( atan( fuera, nR.z ) / 6.2831853 + 0.5, 0.367 - 0.36 * clamp( tPiR / 0.56, 0.0, 1.0 ) );
          if ( uREspejo > 0.5 && vRest.x < 0.0 && abs( rPi.x - 0.75 ) < 0.14 ) rPi.x = 1.5 - rPi.x;
          // (en la costura de la vuelta las derivadas saltan: se toma la de la posición)
          vec2 gTx = vec2( min( abs( dFdx( rTr.x ) ), 0.004 ), dFdx( rTr.y ) ), gTy = vec2( min( abs( dFdy( rTr.x ) ), 0.004 ), dFdy( rTr.y ) );
          vec2 gMx = vec2( min( abs( dFdx( rMa.x ) ), 0.004 ), dFdx( rMa.y ) ), gMy = vec2( min( abs( dFdy( rMa.x ) ), 0.004 ), dFdy( rMa.y ) );
          vec2 gPx = vec2( min( abs( dFdx( rPi.x ) ), 0.004 ), dFdx( rPi.y ) ), gPy = vec2( min( abs( dFdy( rPi.x ) ), 0.004 ), dFdy( rPi.y ) );

          col = pielC; zTela = 0.0; zRug = -1.0; zArruga = 0.0;
          // --- Abajo ---
          float mAb = 0.0;
          vec3 cAb = uRColor2;
          float corte = tri ? 0.56 : uRPierna.x;
          float holgado = tri ? 0.0 : uRPierna.y;
          // El de atletismo lleva una abertura en el costado
          if ( holgado > 0.5 && corte < 0.45 ) corte -= 0.16 * smoothstep( 0.72, 0.96, fuera );
          if ( seg == 0 ) mAb = 1.0 - cE( alt, tri ? 0.0 : 0.045, wY );
          else if ( muslo ) mAb = 1.0 - cE( tS, corte - holgado * mg * 0.07, wT );
          else if ( gemelo && corte > 1.0 ) mAb = 1.0 - cE( tS, 0.84, wT );
          if ( tri ) {
            if ( uRConDiseno > 0.5 && muslo ) cAb = disenoR( rPi, gPx, gPy );
          } else {
            // Ribete del bajo y franja fina en el costado
            float ribete = holgado > 0.5 ? bE( tS, corte - 0.03, corte - 0.012, wT ) : 0.0;
            float costado = cE( fuera, 0.35, wN ) * ( 1.0 - cE( abs( vRest.z - ejeSeg.z ), 0.009, wZ ) );
            if ( muslo ) cAb = mix( cAb, uRDetalle2, max( ribete, costado * ( corte > 1.0 ? 0.0 : 1.0 ) ) );
            cAb *= 1.0 - 0.25 * bE( alt, 0.012, 0.015, wY ) * step( 0.5, holgado );
          }
          // --- Arriba ---
          float mAr = 0.0;
          vec3 cAr = uRColor;
          float rCu = length( vRest.xz - vec2( 0.0, uCuello.z ) );
          float escote = tri ? 0.0 : uRArriba > 0.5 ? 0.062 : 0.034;
          float delante = smoothstep( -0.01, 0.07, vRest.z - uCuello.z );
          float yCu = uCuello.x - escote * 0.55 - ( uCuello.y + escote * 0.9 ) * delante + 2.0 * max( 0.0, rCu - ( tri ? 0.066 : 0.074 ) );
          float dSisa = length( ( vec3( abs( vRest.x ), vRest.yz ) - vec3( abs( uSegA[ 3 ].x ) + 0.012, uSegA[ 3 ].yz ) ) * vec3( 1.0, 0.72, 0.8 ) );
          if ( seg <= 1 ) {
            mAr = cE( alt, tri ? 0.0 : -0.035 + mg * 0.03, wY ) * ( 1.0 - cE( vRest.y, yCu, wY ) );
            if ( ! tri && uRArriba > 0.5 ) mAr *= cE( dSisa, 0.082 + mg * 0.01, wY );
          } else if ( ( seg == 3 || seg == 4 ) && ( tri || uRArriba < 0.5 ) ) mAr = 1.0 - cE( tS, tri ? 0.46 : ${CORTE_MANGA} - mg * 0.08, wT );
          else if ( muslo && alt > -0.035 + mg * 0.03 && ! tri ) mAr = 1.0;
          if ( tri ) {
            if ( uRConDiseno > 0.5 ) cAr = seg >= 3 && seg <= 4 ? disenoR( rMa, gMx, gMy ) : disenoR( rTr, gTx, gTy );
            float cremR = seg <= 1 ? frente * ( 1.0 - cE( abs( vRest.x ), 0.0028, wX ) ) * cE( vRest.y, uBajo + 0.2, wY ) : 0.0;
            cAr = mix( cAr, vec3( 0.12 ), cremR );
          } else if ( seg <= 1 || muslo ) {
            // Costados de red, algo más oscuros; ribete del cuello y de las sisas
            cAr *= 1.0 - 0.18 * cE( abs( nR.x ), 0.78, wN );
            cAr = mix( cAr, uRDetalle, 1.0 - cE( yCu - vRest.y, 0.009, wY ) );
            if ( uRArriba > 0.5 ) {
              cAr = mix( cAr, uRDetalle, 1.0 - cE( dSisa, 0.091, wY ) );
              // Banda cruzada, como las de club de atletismo
              float diag = vRest.y - ( uBajo + 0.27 ) - vRest.x * 0.55;
              cAr = mix( cAr, uRDetalle, bE( diag, -0.022, 0.022, wY ) );
            } else cAr = mix( cAr, uRDetalle, bE( vRest.y, uBajo + 0.325, uBajo + 0.333, wY ) * frente );
            cAr *= 1.0 - 0.25 * bE( alt, -0.022, -0.019, wY );
          } else {
            cAr = mix( cAr, uRDetalle, bE( tS, ${CORTE_MANGA - 0.07}, ${CORTE_MANGA - 0.035}, wT ) );
          }
          // Dorsal de papel: en la tripa y en la espalda
          if ( seg == 0 && uConDorsal > 0.5 && ! tri ) {
            float cara = nR.z > 0.0 ? 1.0 : -1.0;
            vec2 uvR = vec2( 0.5 + cara * vRest.x / 0.21, ( alt - ( cara > 0.0 ? 0.07 : 0.14 ) ) / 0.14 );
            float enR = step( 0.0, uvR.x ) * step( uvR.x, 1.0 ) * step( 0.0, uvR.y ) * step( uvR.y, 1.0 ) * cE( abs( nR.z ), 0.3, 0.05 );
            cAr = mix( cAr, texture2D( uDorsal, clamp( uvR, 0.0, 1.0 ) ).rgb, enR );
          }
          #ifdef CAPA
            #if CAPA == 1
              if ( mAr < 0.5 ) discard;
              mAb = 0.0; mAr = 1.0;
            #else
              if ( mAb < 0.5 ) discard;
              mAr = 0.0; mAb = 1.0;
            #endif
            zArruga = 0.0007 * sin( vRest.y * 70.0 + sin( vRest.x * 26.0 ) * 2.0 + vRest.z * 22.0 ) * ( 0.5 + 0.5 * sin( vRest.x * 19.0 - vRest.y * 11.0 ) );
          #endif
          // --- Calcetín bajo y pie ---
          if ( gemelo ) {
            float cal = cE( tS, corte > 1.0 ? 0.84 : 0.8, wT );
            col = mix( pielC, uCalcetin * pliegue, cal );
            zTela = cal * 0.6;
            zRug = mix( -1.0, 0.8, cal );
          } else if ( seg >= 13 ) { col = mix( uRZapa, uCalcetin * pliegue, cE( vRest.y, 0.085, wY ) ); zRug = 0.85; }
          col = mix( col, cAb * pliegue, mAb );
          col = mix( col, cAr * pliegue, mAr );
          float ropaR = max( mAb, mAr );
          zTela = max( zTela, ropaR );
          if ( ropaR > 0.5 ) zRug = 0.72;
        }
`;

interface Medidas {
  segA: THREE.Vector3[];
  segB: THREE.Vector3[];
  bajo: number;
  cuello: THREE.Vector3;
}

/** Último dibujo pedido por cada cuerpo (por si cambia de ropa mientras se descarga). */
const pedidos = new WeakMap<object, string>();

const capas = new WeakMap<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();

/**
 * Trozo del cuerpo separado de la piel para una prenda holgada (1: arriba, 2: abajo). Guarda en `aReposo` la
 * posición original, que es con la que el sombreador decide colores y bordes.
 */
function geometriaCapa(g: THREE.BufferGeometry, md: Medidas, capa: 1 | 2, tipo: string) {
  let por = capas.get(g);
  if (!por) capas.set(g, (por = new Map()));
  const clave = `${capa}|${tipo}`;
  const ya = por.get(clave);
  if (ya) return ya;
  const P = g.getAttribute('position');
  const N = g.getAttribute('normal');
  const n = P.count;
  // Normal media de los vértices que están en el mismo sitio (en las costuras no se abre)
  const juntos = new Map<string, THREE.Vector3>();
  const llave = (i: number) => `${Math.round(P.getX(i) * 1e4)},${Math.round(P.getY(i) * 1e4)},${Math.round(P.getZ(i) * 1e4)}`;
  for (let i = 0; i < n; i++) {
    const k = llave(i);
    const v = juntos.get(k) ?? juntos.set(k, new THREE.Vector3()).get(k)!;
    v.x += N.getX(i);
    v.y += N.getY(i);
    v.z += N.getZ(i);
  }
  for (const v of juntos.values()) v.normalize();
  const corte = BAJO_PIERNA[tipo] ?? 0.66;
  const vuelo = tipo === 'atletismo' ? 0.026 : 0.024;
  const pos = new Float32Array(n * 3);
  const rep = new Float32Array(n * 3);
  const dentro = new Uint8Array(n);
  const p = new THREE.Vector3(), ab = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.set(P.getX(i), P.getY(i), P.getZ(i));
    let mejor = 1e9, seg = 0, t = 0;
    for (let s = 0; s < 15; s++) {
      ab.subVectors(md.segB[s], md.segA[s]);
      const u = q.subVectors(p, md.segA[s]).dot(ab) / ab.lengthSq();
      let d = q.copy(md.segA[s]).addScaledVector(ab, Math.min(1, Math.max(0, u))).distanceTo(p);
      if (s === 0) d *= 0.7;
      if (d < mejor) (mejor = d), (seg = s), (t = u);
    }
    const nn = juntos.get(llave(i))!;
    const alt = p.y - md.bajo;
    const muslo = seg === 9 || seg === 10;
    let sep = 0;
    if (capa === 1) {
      const brazo = seg === 3 || seg === 4;
      dentro[i] = (brazo ? tipo === 'camiseta' && t < CORTE_MANGA + 0.16 : seg <= 1 ? alt > -0.1 : muslo && alt > -0.1) ? 1 : 0;
      // Pegada en los hombros; se suelta hacia la cintura y hacia el puño de la manga
      const baja = THREE.MathUtils.smoothstep(0.34 - alt, 0, 0.36);
      sep = brazo ? THREE.MathUtils.lerp(0.006, 0.017, THREE.MathUtils.clamp(t / CORTE_MANGA, 0, 1)) : 0.006 + 0.016 * baja;
    } else {
      dentro[i] = (seg === 0 ? alt < 0.11 : muslo && t < corte + 0.16) ? 1 : 0;
      const k = THREE.MathUtils.clamp((muslo ? t : 0) / corte, 0, 1);
      const fuera = nn.x * Math.sign(p.x);
      sep = 0.005 + vuelo * k * (fuera < 0 ? 1 - 0.6 * Math.min(1, -fuera) : 1);
    }
    rep.set([p.x, p.y, p.z], i * 3);
    pos.set([p.x + nn.x * sep, p.y + nn.y * sep * (capa === 1 ? 0.6 : 0.2), p.z + nn.z * sep], i * 3);
  }
  // La tela suelta cae recta por detrás: en el hueco entre los glúteos se tensa de lado a lado
  const atras = new Map<number, number>();
  const fila = (i: number) => Math.round(rep[i * 3 + 1] / 0.012);
  const enGluteos = (i: number) => dentro[i] && Math.abs(rep[i * 3]) < 0.11 && rep[i * 3 + 1] - md.bajo < 0.16 && rep[i * 3 + 1] - md.bajo > -0.1;
  for (let i = 0; i < n; i++) if (enGluteos(i)) atras.set(fila(i), Math.min(atras.get(fila(i)) ?? 0, pos[i * 3 + 2]));
  for (let i = 0; i < n; i++) {
    if (!enGluteos(i) || (capa === 2 && juntos.get(llave(i))!.z > 0.15) || rep[i * 3 + 2] > md.segA[0].z) continue;
    const y = rep[i * 3 + 1], f = y / 0.012, f0 = Math.floor(f);
    const z0 = atras.get(f0) ?? pos[i * 3 + 2], z1 = atras.get(f0 + 1) ?? z0;
    const tope = z0 + (z1 - z0) * (f - f0);
    const x = Math.abs(rep[i * 3]);
    // (redondeado hacia los costados y fundido arriba; los pantalones, por debajo de la ingle, siguen a cada pierna)
    const alt = y - md.bajo;
    const k = (1 - THREE.MathUtils.smoothstep(x, 0.06, 0.11)) * (1 - THREE.MathUtils.smoothstep(alt, 0.08, 0.16)) * (capa === 2 ? THREE.MathUtils.smoothstep(alt, -0.07, -0.02) : 1);
    pos[i * 3 + 2] += (Math.min(pos[i * 3 + 2], tope + 0.006) - pos[i * 3 + 2]) * k;
  }
  const idx = g.index!;
  const sal: number[] = [];
  for (let k = 0; k < idx.count; k += 3) {
    const a = idx.getX(k), b = idx.getX(k + 1), c = idx.getX(k + 2);
    if (dentro[a] && dentro[b] && dentro[c]) sal.push(a, b, c);
  }
  // Solo los vértices que se usan
  const nuevo = new Int32Array(n).fill(-1);
  const usados: number[] = [];
  const ind = sal.map((i) => (nuevo[i] < 0 ? ((nuevo[i] = usados.length), usados.push(i), nuevo[i]) : nuevo[i]));
  const r = new THREE.BufferGeometry();
  const copiar = (nombre: string, a: { itemSize: number; getComponent(i: number, c: number): number }, tipoA: Float32ArrayConstructor | Uint16ArrayConstructor) => {
    const d = new tipoA(usados.length * a.itemSize);
    usados.forEach((i, j) => {
      for (let c = 0; c < a.itemSize; c++) d[j * a.itemSize + c] = a.getComponent(i, c);
    });
    r.setAttribute(nombre, new THREE.BufferAttribute(d, a.itemSize));
  };
  for (const [nombre, a] of Object.entries(g.attributes)) {
    if (nombre === 'position') copiar(nombre, new THREE.BufferAttribute(pos, 3), Float32Array);
    else copiar(nombre, a as THREE.BufferAttribute, nombre === 'skinIndex' ? Uint16Array : Float32Array);
  }
  copiar('aReposo', new THREE.BufferAttribute(rep, 3), Float32Array);
  r.setIndex(ind);
  // La luz, según la forma de la tela y no la del cuerpo (sumando entre los vértices que están juntos)
  const suma = new Map<string, THREE.Vector3>();
  const llaves = usados.map(llave);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const PN = r.getAttribute('position') as THREE.BufferAttribute;
  for (let k = 0; k < ind.length; k += 3) {
    A.fromBufferAttribute(PN, ind[k]);
    B.fromBufferAttribute(PN, ind[k + 1]).sub(A);
    C.fromBufferAttribute(PN, ind[k + 2]).sub(A);
    B.cross(C);
    for (let j = 0; j < 3; j++) (suma.get(llaves[ind[k + j]]) ?? suma.set(llaves[ind[k + j]], new THREE.Vector3()).get(llaves[ind[k + j]])!).add(B);
  }
  const NN = r.getAttribute('normal') as THREE.BufferAttribute;
  llaves.forEach((l, i) => {
    const v = suma.get(l);
    if (v && v.lengthSq() > 0) A.copy(v).normalize(), NN.setXYZ(i, A.x, A.y, A.z);
  });
  por.set(clave, r);
  return r;
}

/** Detalles claros sobre ropa oscura y oscuros sobre ropa clara. */
function detalle(c: THREE.Color, otro: THREE.Color) {
  const lum = (x: THREE.Color) => 0.2126 * x.r + 0.7152 * x.g + 0.0722 * x.b;
  if (Math.abs(lum(c) - lum(otro)) > 0.12) return otro.clone();
  return new THREE.Color(lum(c) > 0.3 ? '#16181c' : '#f4f4f4');
}

/**
 * Viste el cuerpo de un corredor: añade las prendas holgadas y devuelve sus materiales.
 * `crear` hace otro material del cuerpo como el suyo (comparte sus uniformes, así los colores cambian a la vez).
 */
export function vestirCorredor(cuerpo: THREE.SkinnedMesh, material: THREE.Material, crear: () => THREE.MeshPhysicalMaterial, md: Medidas, avatar: Avatar) {
  const at = atuendoDe(avatar);
  const hechos: THREE.Material[] = [];
  const poner = (capa: 1 | 2, tipo: string) => {
    const m = crear();
    Object.assign(m.userData.uniformes, material.userData.uniformes);
    const conDefines = m as THREE.MeshPhysicalMaterial & { defines: Record<string, unknown> };
    conDefines.defines = { ...conDefines.defines, CAPA: capa };
    m.side = THREE.DoubleSide;
    const clave = m.customProgramCacheKey();
    m.customProgramCacheKey = () => `${clave}-capa${capa}`;
    hechos.push(m);
    const malla = new THREE.SkinnedMesh(geometriaCapa(cuerpo.geometry, md, capa, tipo), m);
    malla.name = 'ropa-correr';
    malla.userData.ropaCorrer = true;
    malla.castShadow = true;
    malla.receiveShadow = cuerpo.receiveShadow;
    malla.frustumCulled = false;
    cuerpo.parent!.add(malla);
    malla.position.copy(cuerpo.position);
    malla.quaternion.copy(cuerpo.quaternion);
    malla.scale.copy(cuerpo.scale);
    malla.bind(cuerpo.skeleton, cuerpo.bindMatrix);
  };
  if (!prendaCorrer(at.arriba)?.diseno) {
    poner(1, at.arriba);
    if (at.abajo === 'pantalon' || at.abajo === 'atletismo') poner(2, at.abajo);
  }
  return hechos;
}

/** Colores y prendas en los uniformes del cuerpo (los comparten las prendas holgadas). */
export function colorearCorredor(u: Record<string, { value: unknown }>, avatar: Avatar, nombre: string) {
  const at = atuendoDe(avatar);
  const arriba = prendaCorrer(at.arriba)!;
  const v = u as ReturnType<typeof uniformesAtuendo>;
  v.uAtuendo.value = 1;
  v.uRArriba.value = arriba.diseno ? 2 : at.arriba === 'tirantes' ? 1 : 0;
  v.uRPierna.value.set(BAJO_PIERNA[at.abajo] ?? 0.66, at.abajo === 'pantalon' || at.abajo === 'atletismo' ? 1 : 0);
  v.uRColor.value.set(arriba.colores?.[0] ?? at.color);
  v.uRColor2.value.set(arriba.colores?.[1] ?? at.color2);
  v.uRZapa.value.set(prendaCorrer(at.zapas)!.zapatilla!.color);
  v.uRDetalle.value.copy(detalle(v.uRColor.value, v.uRColor2.value));
  v.uRDetalle2.value.copy(detalle(v.uRColor2.value, v.uRColor.value));
  const id = arriba.diseno;
  pedidos.set(u, id ? `${id}|${nombre}` : '');
  if (!id) {
    v.uRConDiseno.value = 0;
    return;
  }
  // El dibujo (logos incluidos) se descarga solo si alguien lleva un tritraje
  void import('../mundo3d/ciclista/equipaciones')
    .then(async (m) => {
      await m.cargarLogos();
      const e = m.equipacionPorId(id);
      if (!e || pedidos.get(u) !== `${id}|${nombre}`) return; // ya lleva otra cosa
      v.uRDiseno.value = m.texturaEquipacion(e, nombre);
      v.uREspejo.value = e.letrasPierna ? 1 : 0;
      v.uRColor2.value.set(e.culotte);
      v.uRConDiseno.value = 1;
    })
    .catch(() => undefined); // sin el dibujo, se queda con sus colores
}
