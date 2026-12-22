/**
 * Ciclista 3D: la bici (bici.ts) y el ciclista humano (ciclistaHumano.ts) montados juntos.
 * Ejes locales: +X hacia delante, +Y arriba, Z a los lados. Unidades en metros.
 *
 * - 4 modelos de bici (ruta, aero, escaladora, cabra de triatlón) y 4 tipos de rueda.
 * - Las piernas siguen a los pedales con cinemática inversa; las manos agarran las manetas
 *   (o las puntas del acople, con los codos en los reposabrazos en la cabra).
 * - Al cambiar de bici o ruedas se reconstruye; al cambiar colores solo se repintan.
 * - Mientras se cargan los modelos humanos se muestra un ciclista sencillo hecho con primitivas.
 */
import { cambiaAtuendo } from '../../recorrido/ropaCorrer';
import { JineteBeluga } from './beluga';
import * as THREE from 'three';
import type { Avatar } from './avatar';
import { letrasLegibles,
  BIELA,
  EJE,
  RADIO_RUEDA,
  Z_PEDAL,
  crearMaterialesBici,
  geometriaBici,
  logo,
  montarBici,
  type GeometriaBici,
  type MaterialesBici,
  type PiezasBici,
} from './bici';
import { mallasListas, precargarMallas } from './cacheMallas';
import { fusionarEstaticas } from './fusionar';
import { JineteHumano, cargarPlantillasHumanas, plantillasHumanas } from './ciclistaHumano';

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const EJE_Y = V(0, 1, 0);
const tmpA = new THREE.Vector3();

const MUSLO = 0.46;
const TIBIA = 0.45;
const BRAZO = 0.3;
const ANTEBRAZO = 0.29;

/** Pieza alargada (cápsula de altura 1) que se estira entre dos puntos. */
class Tubo {
  readonly malla: THREE.Mesh;
  constructor(geometria: THREE.BufferGeometry, material: THREE.Material, padre: THREE.Object3D) {
    this.malla = new THREE.Mesh(geometria, material);
    this.malla.castShadow = true;
    padre.add(this.malla);
  }
  entre(a: THREE.Vector3, b: THREE.Vector3) {
    tmpA.subVectors(b, a);
    const largo = tmpA.length();
    this.malla.position.copy(a).addScaledVector(tmpA, 0.5);
    this.malla.scale.set(1, largo, 1);
    this.malla.quaternion.setFromUnitVectors(EJE_Y, tmpA.divideScalar(largo || 1));
    return this;
  }
}

function etiquetaNombre(texto: string) {
  const lienzo = document.createElement('canvas');
  lienzo.width = 256;
  lienzo.height = 64;
  const ctx = lienzo.getContext('2d')!;
  ctx.fillStyle = 'rgba(15,17,21,0.75)';
  ctx.beginPath();
  // roundRect no existe en iOS antiguos
  if (typeof ctx.roundRect === 'function') ctx.roundRect(4, 8, 248, 48, 24);
  else ctx.rect(4, 8, 248, 48);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(texto.slice(0, 16), 128, 33);
  const tex = new THREE.CanvasTexture(lienzo);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      depthTest: false,
      transparent: true,
      sizeAttenuation: false, // mismo tamaño en pantalla esté cerca o lejos
    }),
  );
  sprite.scale.set(0.14, 0.035, 1);
  sprite.position.set(0.1, 2.0, 0);
  sprite.renderOrder = 10;
  return sprite;
}

/**
 * Cartel en la espalda (p. ej. la distancia a la que lo llevas en el entreno de triatlón). Se ve
 * del tamaño de una placa: se hace más pequeño al alejarse, como un objeto de verdad.
 */
function cartelTrasero(texto: string, color: string) {
  const lienzo = document.createElement('canvas');
  lienzo.width = 256;
  lienzo.height = 112;
  const ctx = lienzo.getContext('2d')!;
  ctx.fillStyle = 'rgba(11,18,32,0.9)';
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(6, 6, 244, 100, 18);
  else ctx.rect(6, 6, 244, 100);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(texto.slice(0, 8), 128, 60);
  const tex = new THREE.CanvasTexture(lienzo);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set(0.9, 0.39, 1);
  sprite.position.set(-0.75, 1.45, 0);
  sprite.renderOrder = 9;
  return sprite;
}

/** Emoji grande sobre el ciclista (por encima del nombre). */
function globoEmoji(emoji: string) {
  const lienzo = document.createElement('canvas');
  lienzo.width = 128;
  lienzo.height = 128;
  const ctx = lienzo.getContext('2d')!;
  ctx.font = '96px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 64, 70);
  const tex = new THREE.CanvasTexture(lienzo);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }),
  );
  sprite.scale.set(0.07, 0.07, 1);
  sprite.position.set(0.1, 2.45, 0);
  sprite.renderOrder = 11;
  return sprite;
}

/** Articulación intermedia (rodilla o codo) de una cadena de dos huesos en el plano XY. */
function articulacion(
  origen: THREE.Vector3,
  fin: THREE.Vector3,
  l1: number,
  l2: number,
  haciaDelante: boolean,
  salida: THREE.Vector3,
) {
  const dx = fin.x - origen.x;
  const dy = fin.y - origen.y;
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.001);
  const base = Math.atan2(dy, dx);
  const a = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const ang = haciaDelante ? base + a : base - a;
  return salida.set(origen.x + l1 * Math.cos(ang), origen.y + l1 * Math.sin(ang), origen.z);
}

interface MaterialesCiclista {
  maillot: THREE.MeshStandardMaterial;
  culotte: THREE.MeshStandardMaterial;
  casco: THREE.MeshStandardMaterial;
  piel: THREE.MeshStandardMaterial;
  negro: THREE.MeshStandardMaterial;
  blanco: THREE.MeshStandardMaterial;
}

/** Posición de los dos pedales (coordenadas de la bici) para un ángulo de la biela derecha. */
const pedalesEn = (a: number) => {
  const p = (b: number, lado: number) => new THREE.Vector3(EJE.x + BIELA * Math.cos(b), EJE.y + BIELA * Math.sin(b), lado * (Z_PEDAL + 0.028));
  return { izq: p(a + Math.PI, -1), der: p(a, 1) };
};

export class Ciclista3D {
  /** Grupo exterior: posición y rumbo. */
  readonly raiz = new THREE.Group();
  /** Grupo interior: inclinación según la pendiente. */
  private inclinacion = new THREE.Group();
  private cuerpo: THREE.Group | null = null;
  private avatar: Avatar;
  private geo!: GeometriaBici;
  private bici: PiezasBici | null = null;
  private matBici: MaterialesBici;
  private matCiclista: MaterialesCiclista;
  private piernas: { muslo: Tubo; tibia: Tubo; pie: THREE.Mesh; lado: number }[] = [];
  private anguloBiela = Math.random() * Math.PI * 2;
  /** 0 sentado … 1 de pie (cambia suave) y lo que se quiere ahora. */
  private dePie = 0;
  private quiereDePie = false;
  /** Nombre del dorsal (null: solo número). */
  private dorsal: string | null = null;
  private semillaDorsal = Math.random().toString(36);

  /** Dorsal en la espalda: el nombre si es de una persona; los bots, solo número. */
  ponerDorsal(nombre: string | null) {
    this.dorsal = nombre && /^\p{L}/u.test(nombre) ? nombre : null;
    this.humano?.ponerDorsal(this.dorsal, this.semillaDorsal);
  }

  /** Segundos desde que empezó a tomarse un gel (null: no está comiendo). */
  private tComer: number | null = null;

  /** Se lleva un gel a la boca (unos 3 s) con la mano derecha. */
  comer() {
    this.tComer = 0;
  }

  /** De pie sobre los pedales (rampas duras, sprints) o sentado. */
  ponerDePie(si: boolean) {
    this.quiereDePie = si;
  }
  private avanceCadena = 0;
  private etiqueta: THREE.Sprite | null = null;
  private globo: THREE.Sprite | null = null;
  private emojiActual: string | null = null;
  private trasero: THREE.Sprite | null = null;
  private textoTrasero = '';
  private humano: JineteHumano | JineteBeluga | null = null;
  private destruido = false;
  private pedalIzq = new THREE.Vector3();
  private pedalDer = new THREE.Vector3();
  private caderaTmp = new THREE.Vector3();
  private rodillaTmp = new THREE.Vector3();
  private pieTmp = new THREE.Vector3();

  /** El avatar que lleva puesto ahora. */
  get avatarActual() {
    return this.avatar;
  }

  /** Creado sin montar (ver `montar`): bici y cuerpo aún no existen. */
  private sinMontar = false;
  get montado() {
    return !this.sinMontar;
  }
  /** Monta bici y cuerpo de un ciclista creado con `diferido` (para no montarlos todos de golpe al cargar). */
  montar() {
    if (!this.sinMontar) return;
    this.sinMontar = false;
    this.construir();
  }

  constructor(avatar: Avatar, nombre?: string, diferido = false) {
    this.avatar = avatar;
    this.matBici = crearMaterialesBici(avatar.bici, avatar.bici2, avatar.modelo, avatar.marca);
    const m = (color: string, roughness: number) => new THREE.MeshStandardMaterial({ color, roughness });
    this.matCiclista = {
      maillot: m(avatar.maillot, 0.55),
      culotte: m(avatar.culotte, 0.6),
      casco: m(avatar.casco, 0.3),
      piel: m(avatar.piel, 0.65),
      negro: m('#18181a', 0.45),
      blanco: m('#f2f2f2', 0.6),
    };
    this.raiz.add(this.inclinacion);
    if (diferido) this.sinMontar = true;
    else this.construir();
    if (nombre) this.ponerNombre(nombre);
  }

  private liberarCuerpo() {
    this.humano?.destruir();
    this.humano = null;
    if (this.bici) {
      this.bici.propias.forEach((g) => g.dispose());
      this.bici.cadena.destruir();
      this.bici = null;
    }
    if (this.cuerpo) {
      // Solo las geometrías del ciclista sencillo (las de la bici se liberan arriba)
      for (const p of this.piernas) {
        p.muslo.malla.geometry.dispose();
        p.tibia.malla.geometry.dispose();
        p.pie.geometry.dispose();
      }
      this.cuerpo.children.forEach((o) => {
        if (o instanceof THREE.Mesh && o.userData.sencillo) o.geometry.dispose();
      });
      this.inclinacion.remove(this.cuerpo);
    }
  }

  private construir() {
    if (this.sinMontar) return;
    this.liberarCuerpo();
    // Las mallas del cuadro y el casco pueden estar guardadas en el navegador: se leen antes
    if (!mallasListas()) {
      void precargarMallas().then(() => {
        if (!this.destruido) this.construir();
      });
      return;
    }
    const c = new THREE.Group();
    this.cuerpo = c;
    this.inclinacion.add(c);
    this.piernas = [];
    const G = geometriaBici(this.avatar.modelo);
    this.geo = G;

    if (!this.avatar.corre) this.bici = montarBici(this.avatar.modelo, this.avatar.ruedas, this.matBici);
    if (this.bici) {
      // Taller 3D: piezas fijas unidas por material (muchos menos dibujos por bici)
      const b = this.bici;
      const moviles = [...b.ruedas, b.platos, b.bielaIzq, ...b.pedales, b.cadena.grupo];
      fusionarEstaticas(b.grupo, moviles, b.propias);
      for (const r of b.ruedas) fusionarEstaticas(r, [], b.propias);
      fusionarEstaticas(b.platos, [], b.propias);
      fusionarEstaticas(b.bielaIzq, [], b.propias);
    }
    if (this.bici) c.add(this.bici.grupo);

    // ---- Ciclista ----
    // Con los modelos humanos cargados se usa el ciclista realista; si no, el hecho por código
    const plantillas = plantillasHumanas();
    if (plantillas) {
      try {
        const postura = { cadera: G.cadera, agarre: G.agarre, codo: G.codo, cabra: G.cabra };
        this.humano = this.avatar.especie === 'beluga' && !this.avatar.corre ? new JineteBeluga(this.avatar, postura, c) : new JineteHumano(
          plantillas,
          this.avatar,
          postura,
          c,
        );
        this.humano.actualizarColores(this.avatar);
        this.humano.ponerDorsal(this.dorsal, this.semillaDorsal);
        this.pedalear(0, 0, 0);
        this.correr(0, 0);
        return;
      } catch (e) {
        console.warn('No se pudo montar el ciclista humano; se usa el sencillo', e);
        this.humano = null;
      }
    } else {
      void cargarPlantillasHumanas()
        .then(() => {
          if (!this.destruido && !this.humano) this.construir();
        })
        .catch((e) => console.warn('No se pudieron cargar los modelos del ciclista', e));
    }
    if (this.avatar.corre) return; // corriendo no hay figura sencilla: aparece al cargar los modelos
    this.ciclistaSencillo(c, G);
    this.pedalear(0, 0, 0);
  }

  /** Ciclista hecho con cápsulas (mientras cargan los modelos o si fallan). */
  private ciclistaSencillo(c: THREE.Group, G: GeometriaBici) {
    const m = this.matCiclista;
    const pieza = (g: THREE.BufferGeometry, mat: THREE.Material) => {
      const o = new THREE.Mesh(g, mat);
      o.castShadow = true;
      o.userData.sencillo = true;
      c.add(o);
      return o;
    };
    const esfera = (p: THREE.Vector3, r: number, mat: THREE.Material, escala: [number, number, number] = [1, 1, 1]) => {
      const e = pieza(new THREE.SphereGeometry(r, 16, 12), mat);
      e.position.copy(p);
      e.scale.set(...escala);
      return e;
    };
    const capsula = (a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) => {
      const dir = b.clone().sub(a);
      const o = pieza(new THREE.CapsuleGeometry(r, Math.max(0.001, dir.length() - 2 * r), 4, 12), mat);
      o.position.copy(a).addScaledVector(dir, 0.5);
      o.quaternion.setFromUnitVectors(EJE_Y, dir.normalize());
      return o;
    };
    esfera(G.cadera, 0.15, m.culotte, [1.15, 0.85, 1.25]);
    capsula(G.cadera, G.hombro, 0.13, m.maillot).scale.set(0.85, 1, 1.3);
    esfera(G.hombro, 0.12, m.maillot, [0.9, 0.85, 1.75]);
    capsula(G.hombro, G.cabeza, 0.048, m.piel);
    esfera(G.cabeza, 0.098, m.piel, [1.08, 1, 0.92]);
    esfera(G.cabeza.clone().add(V(-0.01, 0.02)), 0.118, m.casco, [1.25, 0.85, 1.02]);
    for (const lado of [-1, 1]) {
      const hombro = G.hombro.clone().setZ(0.19 * lado);
      const mano = G.agarre.clone().setZ(G.zMano * lado);
      const codo = G.codo
        ? G.codo.clone().setZ(G.codo.z * lado)
        : articulacion(hombro, mano, BRAZO, ANTEBRAZO, false, new THREE.Vector3());
      capsula(hombro, codo, 0.05, m.maillot);
      capsula(codo, mano, 0.04, m.piel);
      esfera(mano, 0.042, m.negro, [1.2, 0.9, 1]);
    }
    for (const lado of [-1, 1]) {
      const muslo = new Tubo(new THREE.CapsuleGeometry(0.078, 0.85, 4, 12), m.culotte, c);
      const tibia = new Tubo(new THREE.CapsuleGeometry(0.052, 0.85, 4, 12), m.piel, c);
      const pie = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.16, 4, 10), m.blanco);
      pie.castShadow = true;
      c.add(pie);
      this.piernas.push({ muslo, tibia, pie, lado });
    }
  }

  /** Muestra (o quita, con null) un emoji sobre el ciclista. */
  ponerEmoji(emoji: string | null) {
    if (emoji === this.emojiActual) return;
    this.emojiActual = emoji;
    if (this.globo) {
      this.globo.material.map?.dispose();
      this.globo.material.dispose();
      this.raiz.remove(this.globo);
      this.globo = null;
    }
    if (emoji) {
      this.globo = globoEmoji(emoji);
      this.raiz.add(this.globo);
    }
  }

  private cerca = true;
  private repasoDetalle = 0;
  /**
   * Detalle según la distancia: de lejos, cuadro, cockpit, casco y zapatillas pasan a su versión
   * ligera (unas 9 veces menos triángulos). Se repasa de vez en cuando por si el cuerpo se ha
   * montado después (carga en segundo plano o cambio de avatar).
   */
  ponerDetalle(cerca: boolean) {
    if (cerca === this.cerca && ++this.repasoDetalle % 90 !== 0) return;
    this.cerca = cerca;
    this.raiz.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.userData.lejos) return;
      if (!o.userData.cerca) o.userData.cerca = o.geometry;
      o.geometry = cerca ? o.userData.cerca : o.userData.lejos;
    });
  }

  /** Pone (o quita, con null) el cartel de la espalda; solo se redibuja si cambia el texto o el color. */
  ponerCartelTrasero(texto: string | null, color = '#ffffff') {
    const clave = texto === null ? '' : `${texto}|${color}`;
    if (clave === this.textoTrasero) return;
    this.textoTrasero = clave;
    if (this.trasero) {
      this.trasero.material.map?.dispose();
      this.trasero.material.dispose();
      this.raiz.remove(this.trasero);
      this.trasero = null;
    }
    if (texto !== null) {
      this.trasero = cartelTrasero(texto, color);
      this.raiz.add(this.trasero);
    }
  }

  /** Enseña u oculta el cartel con el nombre (p. ej. los bots lejanos). */
  mostrarNombre(si: boolean) {
    if (this.etiqueta) this.etiqueta.visible = si;
  }

  /** `etiqueta`: el texto del cartel (p. ej. con el nivel); el dorsal lleva solo el nombre. */
  ponerNombre(nombre: string, etiqueta = nombre) {
    if (this.etiqueta) {
      this.etiqueta.material.map?.dispose();
      this.etiqueta.material.dispose();
      this.raiz.remove(this.etiqueta);
      this.etiqueta = null;
    }
    // Sin nombre (los de la grupeta que no son el líder) no hay cartel: uno vacío taparía el del líder
    if (etiqueta) {
      this.etiqueta = etiquetaNombre(etiqueta);
      this.raiz.add(this.etiqueta);
    }
    this.ponerDorsal(nombre);
  }

  cambiarAvatar(avatar: Avatar) {
    const a = this.avatar;
    const cambiaBici = avatar.modelo !== a.modelo;
    const reconstruir =
      cambiaBici ||
      avatar.ruedas !== a.ruedas ||
      avatar.especie !== a.especie ||
      avatar.corre !== a.corre ||
      (!!avatar.corre && cambiaAtuendo(avatar, a)) ||
      avatar.sexo !== a.sexo ||
      avatar.pelo !== a.pelo ||
      avatar.barba !== a.barba ||
      avatar.cascoModelo !== a.cascoModelo ||
      avatar.colorPelo !== a.colorPelo;
    this.avatar = avatar;
    if (cambiaBici) {
      // El material del cuadro lleva la posición del tubo diagonal (rotulación)
      Object.values(this.matBici).forEach((m) => m.dispose());
      this.matBici = crearMaterialesBici(avatar.bici, avatar.bici2, avatar.modelo, avatar.marca);
    } else {
      const u = this.matBici.cuadro.userData.uniformes;
      u.uPintura.value.set(avatar.bici);
      u.uLogo.value = logo(avatar.marca);
      u.uPintura2.value.set(avatar.bici2);
      letrasLegibles(u);
      this.matBici.bici2.color.set(avatar.bici2);
    }
    this.matCiclista.maillot.color.set(avatar.maillot);
    this.matCiclista.culotte.color.set(avatar.culotte);
    this.matCiclista.casco.color.set(avatar.casco);
    this.matCiclista.piel.color.set(avatar.piel);
    if (reconstruir) this.construir();
    else this.humano?.actualizarColores(avatar);
  }

  private faseCarrera = Math.random();
  private vCarrera = 0;
  private cuesta = 0;
  /** Corriendo: la cadencia sube con la velocidad (unos 110 pasos/min andando, 165-185 corriendo). */
  private correr(velocidadMs: number, dt: number) {
    if (!this.avatar.corre || !(this.humano instanceof JineteHumano)) return;
    // Al arrancar y al parar, la zancada cambia poco a poco
    this.vCarrera += (velocidadMs - this.vCarrera) * Math.min(1, dt * 4);
    const v = this.vCarrera;
    const corriendo = THREE.MathUtils.smoothstep(v, 1.7, 2.3);
    const pasos = THREE.MathUtils.lerp(70 + 30 * v, 148 + 6.5 * v, corriendo);
    const periodo = 120 / pasos;
    if (v > 0.2) this.faseCarrera = (this.faseCarrera + dt / periodo) % 1;
    this.humano.correr(this.faseCarrera, v, periodo, this.cuesta);
  }

  /**
   * Avanza la animación.
   * @param velocidadMs velocidad en m/s (gira las ruedas)
   * @param cadenciaRpm cadencia (gira las bielas y mueve las piernas)
   */
  pedalear(velocidadMs: number, cadenciaRpm: number, dt: number) {
    if (this.avatar.corre) return this.correr(velocidadMs, dt);
    const b = this.bici;
    if (!b) return;
    for (const r of b.ruedas) r.rotation.z -= (velocidadMs / RADIO_RUEDA) * dt;
    const giro = (cadenciaRpm / 60) * Math.PI * 2 * dt;
    this.anguloBiela -= giro;
    this.avanceCadena += giro * b.radioPlato;
    b.platos.rotation.z = this.anguloBiela;
    b.bielaIzq.rotation.z = this.anguloBiela + Math.PI;
    if ((giro !== 0 || dt === 0) && b.cadena.visible) b.cadena.colocar(this.avanceCadena);

    for (const [i, lado] of [[0, -1], [1, 1]] as const) {
      const a = this.anguloBiela + (lado > 0 ? 0 : Math.PI);
      const p = (lado < 0 ? this.pedalIzq : this.pedalDer).set(
        EJE.x + BIELA * Math.cos(a),
        EJE.y + BIELA * Math.sin(a),
        lado * (Z_PEDAL + 0.028),
      );
      const pedal = b.pedales[i];
      pedal.position.copy(p);
      // El pedal acompaña a la zapatilla (punta algo abajo, más en la parte baja)
      pedal.rotation.z = -0.3 + 0.2 * Math.sin(a);
    }

    // De pie, la bici se balancea a cada pedalada (hacia el lado de la pierna que empuja)
    this.dePie += ((this.quiereDePie ? 1 : 0) - this.dePie) * Math.min(1, dt * 3);
    if (this.dePie > 0.01) this.inclinacion.rotation.x += this.dePie * 0.09 * Math.sin(this.anguloBiela);

    if (this.humano) {
      // Tomar el gel: sube la mano (0,7 s), lo sujeta en la boca (1,6 s) y vuelve al manillar (0,7 s)
      let comer = 0;
      if (this.tComer !== null) {
        this.tComer += dt;
        const t = this.tComer;
        const suave = (x: number) => x * x * (3 - 2 * x);
        comer = t < 0.7 ? suave(t / 0.7) : t < 2.3 ? 1 : t < 3 ? suave(1 - (t - 2.3) / 0.7) : 0;
        if (t >= 3) this.tComer = null;
      }
      this.humano.posar({ izq: this.pedalIzq, der: this.pedalDer }, this.anguloBiela, this.dePie, comer, pedalesEn);
      return;
    }

    const G = this.geo;
    for (const p of this.piernas) {
      const z = 0.1 * p.lado;
      this.caderaTmp.copy(G.cadera).setZ(z);
      this.pieTmp.copy(p.lado < 0 ? this.pedalIzq : this.pedalDer).add(V(0, 0.045)).setZ(z);
      articulacion(this.caderaTmp, this.pieTmp, MUSLO, TIBIA, true, this.rodillaTmp);
      p.muslo.entre(this.caderaTmp, this.rodillaTmp);
      p.tibia.entre(this.rodillaTmp, this.pieTmp);
      p.pie.position.copy(this.pieTmp).add(V(0.03, -0.02));
      p.pie.rotation.z = Math.PI / 2;
    }
  }

  /** Coloca el ciclista: posición, rumbo (vector de dirección en XZ) y pendiente en %. */
  /** Ciclista transparente (el fantasma de tu mejor vuelta). */
  private fantasma = false;
  private ultimoRepaso = 0;

  volverFantasma() {
    this.fantasma = true;
    this.repasarFantasma();
  }

  /**
   * Pasa a semitransparente todo lo que tenga el ciclista (el cuerpo se carga después, por eso
   * se repasa de vez en cuando). Cada malla recibe su propia copia del material para no volver
   * transparentes a los demás ciclistas que lo compartan.
   */
  private repasarFantasma() {
    this.raiz.traverse((o) => {
      const malla = o as THREE.Mesh;
      if (!malla.isMesh || malla.userData.fantasma) return;
      const convertir = (m: THREE.Material) => {
        const c = m.clone();
        c.transparent = true;
        c.opacity = 0.35;
        c.depthWrite = false;
        return c;
      };
      malla.material = Array.isArray(malla.material) ? malla.material.map(convertir) : convertir(malla.material);
      malla.castShadow = false;
      malla.userData.fantasma = true;
    });
  }

  /** @param inclinacionLateral radianes hacia la izquierda (positivo) o la derecha, en las curvas */
  colocar(posicion: THREE.Vector3, direccionX: number, direccionZ: number, pendientePct: number, inclinacionLateral = 0) {
    if (this.fantasma) {
      const ahora = performance.now();
      if (ahora - this.ultimoRepaso > 1000) {
        this.ultimoRepaso = ahora;
        this.repasarFantasma();
      }
    }
    this.raiz.position.copy(posicion);
    this.raiz.rotation.y = Math.atan2(-direccionZ, direccionX);
    // Corriendo, el cuerpo sigue vertical en las cuestas: solo se adaptan los pies
    this.cuesta = pendientePct / 100;
    this.inclinacion.rotation.z = this.avatar.corre ? 0 : Math.atan(this.cuesta);
    this.inclinacion.rotation.x = this.avatar.corre ? inclinacionLateral * 0.4 : inclinacionLateral;
  }

  destruir() {
    this.destruido = true;
    this.liberarCuerpo();
    this.ponerCartelTrasero(null);
    if (this.etiqueta) {
      this.etiqueta.material.map?.dispose();
      this.etiqueta.material.dispose();
    }
    Object.values(this.matBici).forEach((m) => m.dispose());
    Object.values(this.matCiclista).forEach((m) => m.dispose());
    this.raiz.removeFromParent();
  }
}
