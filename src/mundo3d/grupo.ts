/**
 * Grupeta de prueba: 4 ciclistas en fila por el carril derecho, dándose relevos.
 * Cada 25 s el de cabeza se abre hacia el centro de la carretera, se deja caer hasta la cola
 * y los demás suben un puesto.
 */
import * as THREE from 'three';
import { Ciclista3D } from './ciclista/ciclista3d';
import { cargarPlantillasHumanas } from './ciclista/ciclistaHumano';
import { precargarMallas } from './ciclista/cacheMallas';
import { EQUIPACIONES_DIBUJADAS, cargarLogos } from './ciclista/equipaciones';
import { AJUSTES } from './ajustes';
import type { Avatar } from './ciclista/avatar';
import { biciLejana, simplificada, unirAccesorios } from './ciclista/lejano';
import { LONGITUD, alturaRamal, direccionEn, esVelodromo, puntoEn } from './mundo';
import { altitud } from '../recorrido/perfil';
import { atuendoDe } from '../recorrido/ropaCorrer';

const HUECO = 2.05; // de rueda a rueda (m)
// En carretera, por el carril derecho; en el velódromo, por abajo (justo encima de la línea roja)
// y el que se deja caer sube hacia la parte alta de la pista
const lateral = () => (esVelodromo ? -2.3 : 1.55);
const lateralRelevo = () => (esVelodromo ? -0.9 : 0.7);
const CADA = 25; // s entre relevos

interface Miembro {
  c: Ciclista3D;
  ds: number; // metros por delante (+) o por detrás (-) de la referencia del grupo
  lat: number;
  puesto: number;
  /** Velocidad en el suelo (para las ruedas). */
  v: number;
  /** Piezas pequeñas (se esconden de lejos). */
  piezas: THREE.Mesh[];
  niveles?: Niveles;
  /** Inclinación lateral suavizada en las curvas. */
  lean?: number;
}

const tri = (o: THREE.Object3D) => (o as THREE.Mesh).geometry.index?.count ?? 0;

/**
 * Detalle de un ciclista según la distancia a la cámara:
 *  0 (< 7 m) entero · 1 (< 16 m) bici en una sola malla (~8 mil tri) y cuerpo al 50 % ·
 *  2 (< 35 m) bici de ~2,6 mil y cuerpo al 35 % · 3 (más lejos) cuerpo al 14 %, sin sombra.
 */
export class Niveles {
  private cuerpo: { m: THREE.Mesh; g: THREE.BufferGeometry }[] = [];
  /** Piezas sueltas colgadas de los huesos (casco, gafas, zapatillas…) y su versión en una sola malla. */
  private sueltas: { m: THREE.Mesh; g: THREE.BufferGeometry; casco: boolean }[] = [];
  private unidas: (THREE.SkinnedMesh | null)[] = [null, null]; // sin la carcasa del casco (nivel 1) · con todo (2 y 3)
  private rigidas: THREE.Mesh[] = [];
  private bici: THREE.Mesh | null = null; // de lejos
  private biciMedia: THREE.Mesh | null = null;
  private radios: THREE.Object3D[] = []; // piezas instanciadas (giran con la rueda)
  private finos: THREE.Object3D[] = []; // pelo, cejas, ojos
  private menudos: THREE.Object3D[] = [];
  private nivel = -1;
  private corre = false;
  private static bicis = new Map<string, THREE.Mesh>();

  constructor(c: Ciclista3D, private piezas: THREE.Mesh[], a: Avatar) {
    this.corre = !!a.corre;
    c.raiz.updateMatrixWorld(true);
    const enHueso = (o: THREE.Object3D) => {
      for (let p = o.parent; p; p = p.parent) if ((p as THREE.Bone).isBone) return true;
      return false;
    };
    c.raiz.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible || m.name === 'bici-lejana') return; // (el gel y lo escondido, ni tocarlo)
      if (m.userData.jinete || m.userData.ropaCorrer) this.cuerpo.push({ m, g: m.geometry }); // beluga y ropa de correr
      else if ((m as THREE.SkinnedMesh).isSkinnedMesh) {
        if (m.geometry.index && m.geometry.index.count > 12000) this.cuerpo.push({ m, g: m.geometry });
        else this.finos.push(m);
      } else if (enHueso(m)) {
        let deCabeza = false;
        for (let p = m.parent; p; p = p.parent) if (p.name === 'Head') deCabeza = true;
        const pintada = !!(m.material as THREE.Material).userData?.uniformes?.uPintura;
        this.sueltas.push({ m, g: m.geometry, casco: deCabeza && pintada });
      }
      else if (!(m as THREE.InstancedMesh).isInstancedMesh) this.rigidas.push(m);
      else this.radios.push(m);
    });
    const padre = c.raiz.children.find((o) => (o as THREE.Group).isGroup);
    if (!padre) return;
    // Corriendo no hay bici (sin esto, saldría la de un ciclista con la misma, que ya está guardada)
    if (!a.corre) {
      this.bici = this.unir(a, padre, 0.045);
      this.biciMedia = this.unir(a, padre, 0.13);
    }
    const cuerpo = this.cuerpo.map((x) => x.m as THREE.SkinnedMesh).find((m) => m.isSkinnedMesh && !m.userData.ropaCorrer);
    if (cuerpo && this.sueltas.length) {
      const color = (m: THREE.Mesh) => {
        const mat = m.material as THREE.MeshStandardMaterial;
        return (mat.userData?.uniformes?.uPintura?.value as THREE.Color | undefined) ?? mat.color;
      };
      const clave = [a.especie === 'ogro' ? 'ogro' : a.sexo, a.corre ? `corre${atuendoDe(a).zapas}` : a.cascoModelo, a.casco, a.franja].join('|');
      const lista = [this.sueltas.filter((x) => !x.casco), this.sueltas];
      this.unidas = lista.map((l, i) => {
        const u = unirAccesorios(clave + i, l.map((x) => x.m), cuerpo, i ? 0.3 : 0.5, color);
        if (u) cuerpo.parent!.add(u);
        return u;
      });
      // El pelo se queda hasta 16 m; ojos y cejas, tras las gafas y a más de 7 m, no se ven
      const grande = this.finos.reduce<THREE.Object3D | null>((x, o) => (!x || tri(o) > tri(x) ? o : x), null);
      this.menudos = this.finos.filter((o) => o !== grande);
    }
  }

  private unir(a: Avatar, padre: THREE.Object3D, parte: number) {
    const clave = [a.modelo, a.ruedas, a.bici, a.bici2, parte].join('|');
    let b = Niveles.bicis.get(clave);
    if (!b) {
      const pintura = new THREE.Color(a.bici);
      const nueva = biciLejana(this.rigidas, padre, parte, (m) => {
        const mat = m.material as THREE.MeshStandardMaterial;
        return mat.userData?.uniformes?.uPintura ? pintura : mat.color;
      }, pintura, new THREE.Color(a.bici2));
      if (!nueva) return null;
      Niveles.bicis.set(clave, (b = nueva));
    }
    const m = new THREE.Mesh(b.geometry, b.material);
    m.name = 'bici-lejana';
    m.visible = false;
    padre.add(m);
    return m;
  }

  preparar() {
    const antes = this.nivel;
    for (const d of [10, 25, 500, 1]) this.poner(d * Math.max(1, AJUSTES.ciclistas));
    if (antes < 0) this.nivel = -1;
  }

  poner(d: number) {
    const k = AJUSTES.ciclistas;
    const n = d < 7 * Math.max(1, k) ? 0 : d < 16 * k ? 1 : d < 35 * k ? 2 : 3;
    if (n === this.nivel) return;
    this.nivel = n;
    const parte = [1, 0.5, 0.35, 0.14][n];
    for (const { m, g } of this.cuerpo) {
      m.geometry = n ? simplificada(g, parte) : g;
      if ((m as THREE.SkinnedMesh).isSkinnedMesh) m.castShadow = n < 3;
    }
    const [media, entera] = this.unidas;
    for (const x of this.sueltas) {
      const junta = n >= 2 ? !!entera : n === 1 && !!media && !x.casco;
      x.m.visible = !junta && (n === 0 || !this.piezas.includes(x.m));
      if (x.m.visible) x.m.geometry = n ? simplificada(x.g, parte) : x.g;
    }
    if (media) media.visible = n === 1;
    if (entera) {
      entera.visible = n >= 2;
      entera.castShadow = n === 2;
    }
    const unida = n >= 1 && !!this.bici;
    for (const m of this.rigidas) m.visible = !unida;
    if (this.bici) {
      this.bici.visible = n >= 2;
      this.bici.castShadow = n === 2;
    }
    if (this.biciMedia) {
      this.biciMedia.visible = n === 1;
      this.biciMedia.castShadow = true;
    }
    for (const m of this.piezas) if (!this.rigidas.includes(m) && !this.sueltas.some((x) => x.m === m)) m.visible = n === 0;
    if (!unida) for (const m of this.piezas) m.visible = n === 0;
    // Corriendo no hay casco que tape la cabeza: el pelo se ve a cualquier distancia
    for (const o of this.finos) o.visible = n === 0 || ((n === 1 || this.corre) && !this.menudos.includes(o));
    for (const o of this.radios) o.visible = !unida;
  }
}

const base = (o: Partial<Avatar>): Avatar => ({
  maillot: '#f2f2f2', franja: '#d62828', culotte: '#111111', casco: '#ffffff', bici: '#1a1a1a', bici2: '#d62828',
  piel: '#e0ac85', modelo: 'aero', ruedas: 'alto', sexo: 'hombre', pelo: 'corto', colorPelo: '#3b2a1e', barba: false,
  cascoModelo: 'ruta', marca: 'amigos', ...o,
});

/** Avatares de prueba (las equipaciones dibujadas llegarán después). */
export const AVATARES_PRUEBA: Avatar[] = [
  base({ cascoModelo: 'aeroRuta', equipacion: 'tetuan', casco: '#f4f4f2', bici: '#141414', bici2: '#e0262b' }),
  base({ maillot: '#1e5bd8', franja: '#ffffff', culotte: '#0b1a33', casco: '#1e5bd8', bici: '#c0c6cf', bici2: '#1e5bd8', modelo: 'escaladora', ruedas: 'medio', equipacion: 'ridecrew', sexo: 'mujer', pelo: 'largo', piel: '#f3d2b3', colorPelo: '#a0703f' }),
  base({ maillot: '#ff4fa3', franja: '#3a0ca3', culotte: '#3a0ca3', casco: '#ffffff', bici: '#ff4fa3', bici2: '#3a0ca3', modelo: 'ruta', ruedas: 'bajo', equipacion: 'arcoiris', barba: true, piel: '#c68642', cascoModelo: 'ruta' }),
  base({ maillot: '#2fa84f', franja: '#f5d90a', culotte: '#111111', casco: '#2fa84f', bici: '#f5d90a', bici2: '#111111', modelo: 'cabra', ruedas: 'lenticular', equipacion: 'lima', cascoModelo: 'aero', pelo: 'rapado', piel: '#8d5524' }),
];

/**
 * Estrellas invitadas (como en la web, bots.ts): Pogačar y Sanders salen por detrás y adelantan
 * al grupo como una bala. En la web pasan cada 10 minutos; aquí, cada minuto (para verlas), una y
 * otra por turnos. Botón «Estrella» para llamar a la siguiente ya.
 */
const ESTRELLAS: { nombre: string; avatar: Avatar }[] = [
  {
    nombre: 'Pogačar',
    avatar: base({
      maillot: '#f4f5f7', franja: '#16171b', culotte: '#16171b', casco: '#f2d40c', bici: '#f2f2f2', bici2: '#1a1a1a',
      piel: '#ecc8ac', modelo: 'aero', ruedas: 'alto', pelo: 'corto', colorPelo: '#5a3a22', cascoModelo: 'ruta', equipacion: 'campeonMundo',
    }),
  },
  {
    nombre: 'Sanders',
    avatar: base({
      maillot: '#33a83a', franja: '#111214', culotte: '#2a9131', casco: '#f4f4f4', bici: '#17181a', bici2: '#b8f53a',
      piel: '#eec5a4', modelo: 'cabra', ruedas: 'lenticular', pelo: 'corto', colorPelo: '#6b4a2c', barba: true, cascoModelo: 'aero', equipacion: 'triVerde',
    }),
  },
];
const ESTRELLA_CADA = 60; // s
const ESTRELLA_DETRAS = 120; // m
const ESTRELLA_MAS_RAPIDA = 3.2; // m/s más que el grupo (unos 400 W)
const lateralEstrella = () => (esVelodromo ? -0.4 : -0.6); // adelanta por fuera del grupo

/** Nombres de prueba (en la web, cada uno pone el suyo). */
export const NOMBRES_PRUEBA = ['TU NOMBRE', 'ANA', 'PABLO', 'MARTA'];

/** Inclinación en las curvas (como la web): atan(v²·curvatura/g), positiva hacia la derecha. */
const dA = new THREE.Vector3(), dB = new THREE.Vector3();
export function inclinacionEn(s: number, v: number) {
  direccionEn(s - 6, dA);
  direccionEn(s + 6, dB);
  const k = ((dB.x - dA.x) * -dA.z + (dB.z - dA.z) * dA.x) / 12;
  return Math.max(-0.38, Math.min(0.38, Math.atan((v * v * k) / 9.81)));
}

export class Grupo {
  readonly miembros: Miembro[] = [];
  private reloj = 0;
  /** `rel`: metros por delante del grupo (no la posición: al dar la vuelta, `s` vuelve a 0). */
  private estrellas: { c: Ciclista3D; rel: number; activa: boolean; niveles: Niveles }[] = [];
  private relojEstrella = ESTRELLA_CADA - 15; // la primera, a los 15 s
  private turnoEstrella = 0;
  /** Cada 20 s uno del grupo, por turnos, se toma un gel (el gesto de la web). */
  private relojGel = 8;
  private turnoGel = 1;
  private tmp = new THREE.Vector3();
  private dir = new THREE.Vector3();

  /** Carga los modelos (cuerpos y mallas guardadas) y monta los ciclistas. */
  async cargar(escena: THREE.Scene, avatares = AVATARES_PRUEBA) {
    await Promise.all([precargarMallas(), cargarPlantillasHumanas(), cargarLogos()]);
    this.escena = escena;
    this.avatares = [...avatares];
    avatares.forEach((a, i) => {
      const c = new Ciclista3D(a);
      c.ponerNombre(NOMBRES_PRUEBA[i] ?? '', '');
      escena.add(c.raiz);
      this.miembros.push({ c, ds: -HUECO * i, lat: lateral(), puesto: i, v: 0, piezas: [] });
      this.clasificar(this.miembros[i], a);
    });
    for (const e of ESTRELLAS) {
      const c = new Ciclista3D(e.avatar);
      c.ponerNombre(e.nombre.toUpperCase(), e.nombre);
      c.raiz.visible = false;
      escena.add(c.raiz);
      const m: Miembro = { c, ds: 0, lat: lateralEstrella(), puesto: 0, v: 0, piezas: [] };
      this.clasificar(m, e.avatar);
      this.estrellas.push({ c, rel: 0, activa: false, niveles: m.niveles! });
    }
  }

  /**
   * Piezas pequeñas (cadena, discos, piñones, tornillería…): no dan sombra que se note y, de
   * lejos, ni se ven. Así cada ciclista lejano cuesta muchos menos dibujos (clave en el iPad).
   */
  private clasificar(m: Miembro, avatar: Avatar) {
    m.piezas = [];
    m.c.raiz.traverse((o) => {
      const malla = o as THREE.Mesh;
      // (lo que está escondido a propósito, como el gel, no se toca)
      if (!malla.isMesh || !malla.visible || (malla as THREE.SkinnedMesh).isSkinnedMesh || malla.userData.jinete) return;
      const g = malla.geometry;
      const tri = ((g.index ? g.index.count : g.getAttribute('position').count) / 3) * ((malla as THREE.InstancedMesh).count ?? 1);
      // Sombra solo de lo grande (cuadro, cuerpo, cubiertas, casco): la del resto no se distingue
      if (tri < 6000) malla.castShadow = false;
      if (tri < 2500) m.piezas.push(malla);
    });
    m.niveles = new Niveles(m.c, m.piezas, avatar);
  }

  /**
   * Calcula ya las versiones ligeras de todos (si no, la primera vez que uno se alejaba daba un tirón de hasta
   * 1 s). Uno por vuelta, dejando respirar a la página.
   */
  async prepararNiveles() {
    for (const m of [...this.miembros, ...this.estrellas, ...this.bots]) {
      m.niveles?.preparar();
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  /** Esconde las piezas pequeñas de los ciclistas a más de 9 m de la cámara. */
  detalle(camara: THREE.Vector3) {
    for (const e of this.estrellas) {
      if (!e.activa) continue;
      e.niveles.poner(e.c.raiz.position.distanceTo(camara));
    }
    for (const b of this.bots) {
      const d = b.c.raiz.position.distanceTo(camara);
      b.dCam = d;
      b.niveles?.poner(d);
      // El que queda entre la cámara y tu ciclista tapa media pantalla (y es el más caro): se esconde
      const enMedio = d < 7 && d < this.yoPos.distanceTo(camara) - 0.8;
      b.c.raiz.visible = d > 1.8 && d < 350 && !enMedio;
    }
    for (const m of this.miembros) {
      const d2 = m.c.raiz.position.distanceToSquared(camara);
      m.niveles?.poner(Math.sqrt(d2));
      // Otro ciclista que se cruza pegado a la cámara (en los relevos) se esconde: si no, la
      // cámara se le mete dentro. El tuyo nunca.
      // También el que queda entre la cámara y tu ciclista a menos de 4,5 m: taparía media
      // pantalla (pasa en los relevos con la cámara de detrás).
      if (m !== this.miembros[0]) {
        this.tmp.copy(m.c.raiz.position);
        this.tmp.y += 1.0;
        const d2 = this.tmp.distanceToSquared(camara);
        const yo = this.miembros[0].c.raiz.position;
        const enMedio = d2 < 4.5 * 4.5 && d2 < yo.distanceToSquared(camara) - 1;
        m.c.raiz.visible = d2 > 1.6 * 1.6 && !enMedio;
      }
    }
  }

  /** Cambia la equipación de tu ciclista a la siguiente de la lista (para verlas todas). */
  siguienteEquipacion() {
    const c = this.miembros[0]?.c;
    if (!c) return '';
    const a = this.avatares[0];
    const i = EQUIPACIONES_DIBUJADAS.findIndex((e) => e.id === a.equipacion);
    const e = EQUIPACIONES_DIBUJADAS[(i + 1) % EQUIPACIONES_DIBUJADAS.length];
    this.avatares[0] = { ...a, equipacion: e.id };
    c.cambiarAvatar(this.avatares[0]);
    return e.nombre;
  }

  get miAvatar() {
    return this.avatares[0];
  }
  /** Cambia tu ciclista entero (desde el vestuario). */
  ponerMiAvatar(a: Avatar) {
    const m = this.miembros[0];
    m.niveles?.poner(0);
    this.avatares[0] = a;
    m.c.cambiarAvatar(a);
    // Las piezas pueden ser otras: se vuelven a preparar sus niveles de detalle
    const viejas: THREE.Object3D[] = [];
    m.c.raiz.traverse((o) => o.name === 'bici-lejana' && viejas.push(o));
    for (const o of viejas) o.removeFromParent();
    this.clasificar(m, a);
  }

  /** Pruebas: pone una equipación concreta a tu ciclista. */
  ponerEquipacion(id: string) {
    this.avatares[0] = { ...this.avatares[0], equipacion: id };
    this.miembros[0]?.c.cambiarAvatar(this.avatares[0]);
  }

  private avatares: Avatar[] = [];

  /** El ciclista "tuyo" (el primero de la lista), al que sigue la cámara. */
  get yo() {
    return this.miembros[0];
  }

  /**
   * @param s referencia del grupo (m del circuito) @param v velocidad (m/s)
   */
  actualizar(s: number, v: number, dt: number) {
    if (!this.miembros.length) return;
    this.moverEstrellas(s, v, dt);
    if (v > 0) {
      this.relojGel += dt;
      if (this.relojGel > 20) {
        this.relojGel = 0;
        this.miembros[this.turnoGel++ % this.miembros.length].c.comer();
      }
    }
    const n = this.miembros.length;
    if (v > 0) this.reloj += dt;
    if (this.reloj > CADA) {
      this.reloj = 0;
      for (const m of this.miembros) m.puesto = (m.puesto + n - 1) % n;
    }
    const i0 = (m: Miembro) => m === this.miembros[0];
    this.moverBots(s, v, dt);
    for (const m of this.miembros) {
      const objetivo = -HUECO * m.puesto;
      const falta = objetivo - m.ds;
      // Se deja caer a ~1,3 m/s; los demás cierran el hueco a ~0,6 m/s (con frenada suave)
      const vMax = falta < 0 ? 1.3 : 0.6;
      const paso = Math.sign(falta) * Math.min(Math.abs(falta), vMax * dt * Math.min(1, Math.abs(falta) / 0.8 + 0.15));
      m.ds += v > 0 ? paso : 0;
      m.v = v + (v > 0 ? paso / Math.max(dt, 1e-4) : 0);
      // Mientras se deja caer va por fuera de la fila
      const fuera = i0(m) && this.arcen ? this.arcen * 3.4 : falta < -0.4 ? lateralRelevo() : lateral();
      m.lat += (fuera - m.lat) * Math.min(1, dt * 1.2);

      const sm = s + m.ds;
      puntoEn(sm, m.lat, this.tmp);
      if (!esVelodromo) this.tmp.y += 0.06 * (1 - (m.lat / 4) ** 2); // bombeo de la carretera
      direccionEn(sm, this.dir);
      const pendiente = ((altitud(sm + 1.5) - altitud(sm - 1.5)) / 3) * 100;
      m.lean = (m.lean ?? 0) + (inclinacionEn(sm, m.v) - (m.lean ?? 0)) * Math.min(1, dt * 4);
      const girando = i0(m) && this.posGiro(sm, this.tmp, this.dir);
      if (i0(m)) {
        this.yoPos.copy(this.tmp);
        this.yoDir.copy(this.dir);
        this.girando = !!girando;
      }
      m.c.colocar(this.tmp, this.dir.x, this.dir.z, girando ? 0 : pendiente, m.lean);
      // Cadencia según velocidad y pendiente (más baja subiendo)
      const rpm = v > 0 ? THREE.MathUtils.clamp(70 + m.v * 2.2 - Math.max(0, pendiente) * 2, 55, 100) : 0;
      m.c.pedalear(m.v, rpm, dt);
    }
  }

  /** Al cambiar de circuito: cada uno a su carril de allí y sin maniobras a medias. */
  alCambiarCircuito() {
    this.giro = null;
    this.girando = false;
    this.arcen = null;
    for (const m of this.miembros) m.lat = lateral();
    for (const e of this.estrellas) {
      e.activa = false;
      e.c.raiz.visible = false;
    }
  }

  // --- Arcén, giro en los cruces, emoji y grupo grande (como en la web) ---

  /** Al arcén de ese lado (1 derecha, −1 izquierda) o de vuelta a su carril (null). */
  arcen: 1 | -1 | null = null;
  /** Posición y rumbo de tu ciclista (para la cámara cuando gira en un cruce). */
  readonly yoPos = new THREE.Vector3();
  readonly yoDir = new THREE.Vector3();
  girando = false;
  private giro: { s: number; lado: 1 | -1; carril: number } | null = null;

  /** Empieza a girar en el cruce que está en `s` hacia ese lado. */
  girarEnCruce(s: number | null, lado: 1 | -1 = 1) {
    this.giro = s === null ? null : { s, lado, carril: this.yo.lat };
  }

  /**
   * Giro en el cruce (igual que en la web): un cuarto de círculo de 9 m de radio que empieza 9 m
   * antes del cruce y acaba en el ramal; luego, recto por él.
   */
  private posGiro(sYo: number, pos: THREE.Vector3, dir: THREE.Vector3) {
    const g = this.giro;
    if (!g) return false;
    const R = 9;
    let d = sYo - (g.s - R);
    if (d < -LONGITUD / 2) d += LONGITUD;
    if (d <= 0) return false;
    puntoEn(g.s - R, g.carril, pos);
    direccionEn(g.s - R, dir);
    const [fx, fz] = [dir.x, dir.z];
    const [rx, rz] = [-fz * g.lado, fx * g.lado];
    const arco = (Math.PI / 2) * R;
    const t = Math.min(d, arco) / R;
    const lateral = R * (1 - Math.cos(t)) + Math.max(0, d - arco);
    const avance = R * Math.sin(t);
    pos.x += fx * avance + rx * lateral;
    pos.z += fz * avance + rz * lateral;
    pos.y = alturaRamal(g.s, g.carril * g.lado + lateral, pos.x, pos.z, g.lado);
    dir.set(fx * Math.cos(t) + rx * Math.sin(t), 0, fz * Math.cos(t) + rz * Math.sin(t));
    return true;
  }

  private readonly emojis = ['👍', '🔥', '😂', '💪'];
  private quitarEmoji = 0;
  private iEmoji = 0;
  /** Siguiente emoji sobre tu ciclista (o ninguno). */
  siguienteEmoji() {
    const e = this.emojis[this.iEmoji++ % this.emojis.length];
    this.yo.c.ponerEmoji(e);
    clearTimeout(this.quitarEmoji);
    this.quitarEmoji = window.setTimeout(() => this.yo.c.ponerEmoji(null), 4000);
    return e;
  }

  /** Ciclistas de relleno (bots) que ruedan con vosotros, en dos filas por delante y por detrás. */
  private bots: (Miembro & { base: number; dCam: number; lado: number })[] = [];
  private escena: THREE.Scene | null = null;
  /** Deja el grupo en `total` ciclistas (tus 4 más los bots). Crea uno por imagen para no dar tirones. */
  async ponerTotal(total: number) {
    const quiero = Math.max(0, total - this.miembros.length);
    while (this.bots.length > quiero) this.bots.pop()!.c.destruir();
    while (this.bots.length < quiero) {
      const i = this.bots.length;
      const e = EQUIPACIONES_DIBUJADAS[(i * 4 + 2) % EQUIPACIONES_DIBUJADAS.length];
      const a = base({
        ...AVATARES_PRUEBA[i % 4], equipacion: e.id, maillot: e.maillot, culotte: e.culotte, franja: e.acento,
        piel: ['#e0ac85', '#f3d2b3', '#c68642', '#8d5524'][(i * 3) % 4],
      });
      const c = new Ciclista3D(a);
      c.ponerNombre('', '');
      this.escena!.add(c.raiz);
      // Filas de dos: la mitad por delante del grupo y la mitad por detrás
      const fila = Math.floor(i / 2);
      const ds = fila % 2 === 0 ? 4 + Math.floor(fila / 2) * 2.6 : -(this.miembros.length * HUECO + 1.5 + Math.floor(fila / 2) * 2.6);
      const m: Miembro & { base: number; dCam: number; lado: number } = { c, ds, base: ds, dCam: 0, lado: i % 2, lat: lateral() + (i % 2) * (esVelodromo ? 1.35 : -1.35), puesto: 0, v: 0, piezas: [] };
      this.bots.push(m);
      this.clasificar(m, a);
      await new Promise((r) => setTimeout(r, 30));
    }
  }
  get total() {
    return this.miembros.length + this.bots.length;
  }

  private cuadroBots = 0;
  private moverBots(s: number, v: number, dt: number) {
    this.cuadroBots++;
    this.bots.forEach((b, i) => {
      // Pequeño vaivén para que no vayan clavados
      const t = performance.now() / 1000;
      b.ds = b.base + Math.sin(t * 0.23 + i * 1.7) * 0.35;
      const sm = s + b.ds;
      const lat = lateral() + b.lado * (esVelodromo ? 1.35 : -1.35) + Math.sin(t * 0.31 + i * 2.3) * 0.1;
      puntoEn(sm, lat, this.tmp);
      if (!esVelodromo) this.tmp.y += 0.06 * (1 - (lat / 4) ** 2);
      direccionEn(sm, this.dir);
      const pend = ((altitud(sm + 1.5) - altitud(sm - 1.5)) / 3) * 100;
      b.c.colocar(this.tmp, this.dir.x, this.dir.z, pend, inclinacionEn(sm, v));
      // La postura (piernas y brazos) cuesta procesador: los lejanos, una imagen de cada tres
      const cada = b.dCam > 30 ? 4 : b.dCam > 12 ? 2 : 1;
      if ((this.cuadroBots + i) % cada === 0) b.c.pedalear(v, v > 0 ? 82 + (i % 5) * 3 : 0, dt * cada);
    });
  }

  /** Saca ya a la siguiente estrella invitada (150 m detrás). Devuelve su nombre. */
  llamarEstrella() {
    const e = this.estrellas[this.turnoEstrella % this.estrellas.length];
    if (!e) return '';
    this.turnoEstrella++;
    this.relojEstrella = 0;
    e.rel = -ESTRELLA_DETRAS;
    e.activa = true;
    e.c.raiz.visible = true;
    return ESTRELLAS[this.estrellas.indexOf(e)].nombre;
  }

  /** Mueve la estrella que está pasando (y la quita cuando ya va 250 m por delante). */
  private moverEstrellas(s: number, v: number, dt: number) {
    if (v > 0) this.relojEstrella += dt;
    if (this.relojEstrella > ESTRELLA_CADA) this.llamarEstrella();
    for (const e of this.estrellas) {
      if (!e.activa) continue;
      const ve = v > 0 ? v + ESTRELLA_MAS_RAPIDA : 0;
      if (v > 0) e.rel += ESTRELLA_MAS_RAPIDA * dt;
      const es = s + e.rel;
      if (e.rel > 250) {
        e.activa = false;
        e.c.raiz.visible = false;
        continue;
      }
      puntoEn(es, lateralEstrella(), this.tmp);
      if (!esVelodromo) this.tmp.y += 0.06 * (1 - (lateralEstrella() / 4) ** 2);
      direccionEn(es, this.dir);
      const pendiente = ((altitud(es + 1.5) - altitud(es - 1.5)) / 3) * 100;
      e.c.colocar(this.tmp, this.dir.x, this.dir.z, pendiente);
      e.c.pedalear(ve, ve > 0 ? 96 : 0, dt);
    }
  }

  /** Posición de un ciclista (para las cámaras). */
  posicion(i: number, s: number, out: THREE.Vector3) {
    const m = this.miembros[i];
    return puntoEn(s + m.ds, m.lat, out);
  }

  /** Raíces de los ciclistas que se ven (para su sombra en la vía ligera). */
  visibles(): THREE.Object3D[] {
    return [...this.miembros, ...this.bots, ...this.estrellas].map((m) => m.c.raiz).filter((r) => r.visible);
  }
  /** Ningún ciclista entra en el mapa de sombras (vía ligera: su sombra va aparte). */
  sinMapaDeSombras() {
    for (const m of [...this.miembros, ...this.bots, ...this.estrellas]) m.c.raiz.traverse((o) => (o.castShadow = false));
  }

  /** Centro del grupo en s (para las cámaras). */
  centro() {
    let a = 0;
    for (const m of this.miembros) a += m.ds;
    return a / Math.max(1, this.miembros.length);
  }
}
