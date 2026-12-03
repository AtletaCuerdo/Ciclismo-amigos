/**
 * Escena del recorrido con los GRÁFICOS NUEVOS (Taller 3D). Responde a las mismas órdenes que la clásica
 * (recorrido/escena.ts: EscenaRecorrido), así que el resto de la web (rodillo, grupo, bots, cruces, paradas,
 * chat, radio…) no cambia: VistaRecorrido usa una u otra según el interruptor de Ajustes.
 *
 * Lo que hace la clásica y aquí se hace igual: mi ciclista con la distancia de la grabación (predicción suave),
 * a rueda detrás del de delante, al arcén en las paradas, giro por el ramal en los cruces, de pie en rampas y
 * sprints, inclinación en curvas; los demás con su carril, nombre y nivel, emoji, fantasma, cartel de distancia
 * y nombre de los bots solo de cerca; cámaras trasera, lateral y cenital; el cielo según la hora (o el de Ajustes);
 * aviso si el sistema corta el 3D; el motor gráfico se reutiliza al cambiar de circuito.
 *
 * Los módulos del mundo (mundo.ts, vegetacion.ts…) guardan su estado en el propio módulo: solo puede haber una
 * EscenaNueva a la vez (VistaRecorrido destruye la anterior antes de crear otra).
 */
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import type { DatosYo, OtroCiclista, VistaCamara } from '../recorrido/escena';
import type { Avatar as AvatarWeb, Calidad as CalidadWeb } from '../recorrido/avatar';
import { LONGITUD_VUELTA_M, altitud, pendiente } from '../recorrido/perfil';
import { cieloActual } from '../recorrido/cielos';
import { conNivel } from '../entrenamiento/nivelPublico';
import { binario, imagen, prepararImagenes, prepararTexturas } from './archivos';
import { LONGITUD, PARADAS_AQUI, alturaRamal, alturaTerreno, direccionEn, esVelodromo, prepararMundo, puntoEn, taludEnPunto } from './mundo';
import { U } from './sombreado';
import { AJUSTES } from './ajustes';
import { crearCielo, curvaDeColor, girarCielo, soltarManchas } from './aspecto';
import { SombrasCiclistas, abaratar, girarCieloBarato, resumirCielo, sombrasBaratas } from './barato';
import { NIVELES, medirEquipo, memoria, nivelPara, type Nivel } from './rendimiento';
import { actualizarSuelo, adelantarSuelo, crearSuelo } from './suelo';
import { adelantarVegetacion, Vegetacion, type Calidad } from './vegetacion';
import { Niveles, inclinacionEn } from './grupo';
import { Ciclista3D } from './ciclista/ciclista3d';
import { cargarPlantillasHumanas } from './ciclista/ciclistaHumano';
import { precargarMallas } from './ciclista/cacheMallas';
import { cargarLogos } from './ciclista/equipaciones';
import { deLaWeb } from './ciclista/avatar';
import { actualizarDecorado, crearDecorado } from './decorado';
import { actualizarCortijos, crearCortijos } from './cortijos';
import { crearPajaros } from './pajaros';
import { actualizarVelodromo, crearVelodromo } from './velodromo';
import { actualizarParadas, crearParadas } from './paradas';
import { actualizarPaisaje, crearPaisaje } from './paisaje';

const esIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

type CalidadTaller = Calidad & { ratio: number; sombras: number; publico: number; ciclistas: number };
const CALIDADES: Record<Nivel, CalidadTaller> = {
  ultra: { nombre: 'ultra', lod0: 85, lod1: 230, lejos: 3300, hierba: 1.3, radioHierba: 68, matorral: 1.2, ratio: 2, sombras: 4096, publico: 1.35, ciclistas: 1.8 },
  alta: { nombre: 'alta', lod0: 50, lod1: 140, lejos: 2600, hierba: 1, radioHierba: 50, matorral: 1, ratio: 2, sombras: 2048, publico: 1, ciclistas: 1.3 },
  media: { nombre: 'media', lod0: 44, lod1: 125, lejos: 2400, hierba: 0.75, radioHierba: 43, matorral: 0.9, ratio: 1.35, sombras: 2048, publico: 1, ciclistas: 1 },
  baja: { nombre: 'baja', lod0: 24, lod1: 80, lejos: 1600, hierba: 0.35, radioHierba: 28, matorral: 0.5, ratio: 1, sombras: 1024, publico: 0.7, ciclistas: 0.7 },
  minima: { nombre: 'minima', lod0: 12, lod1: 45, lejos: 1000, hierba: 0.14, radioHierba: 18, matorral: 0.25, ratio: 0.85, sombras: 512, publico: 0.4, ciclistas: 0.45 },
};

// Como en la clásica: dónde va cada uno en la carretera (m al centro; + a la derecha)
const CARRILES = [-2.6, -1.2, 0.2, 2.8, -3.2];
const MI_CARRIL = 1.5;
const ZONA_REBUFO_M = 12;
const RADIO_GIRO = 9;
/** En el velódromo, por abajo de la pista (como en el Taller) y los demás algo más arriba. */
const enPista = (carril: number) => (esVelodromo ? -2.3 + (carril - MI_CARRIL) * 0.55 : carril);

function hash(texto: string) {
  let h = 0;
  for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** De pie en rampas duras a ratos (cada uno a su ritmo) y siempre en un sprint (igual que la clásica). */
function tocaDePie(grado: number, sprint: boolean, velocidadMs: number, t: number, semilla: number) {
  if (velocidadMs < 1) return false;
  if (sprint) return true;
  if (grado < 7) return false;
  const [ciclo, dePie] = grado >= 10 ? [30, 14] : [40, 10];
  return (t / 1000 + semilla * 13.7) % ciclo < dePie;
}

/** Diferencia de posición en la vuelta, entre -media vuelta y +media vuelta. */
function hueco(a: number, b: number) {
  let h = (a - b) % LONGITUD_VUELTA_M;
  if (h > LONGITUD_VUELTA_M / 2) h -= LONGITUD_VUELTA_M;
  if (h < -LONGITUD_VUELTA_M / 2) h += LONGITUD_VUELTA_M;
  return h;
}

// --- Motor gráfico reutilizado entre circuitos (como en la clásica) ---
let motorLibre: { renderer: THREE.WebGLRenderer; temporizador: ReturnType<typeof setTimeout> } | null = null;
function liberarMotor(r: THREE.WebGLRenderer) {
  r.dispose();
  r.forceContextLoss();
}
function tomarMotor(antialias: boolean) {
  const m = motorLibre;
  motorLibre = null;
  if (m) {
    clearTimeout(m.temporizador);
    if (!m.renderer.getContext().isContextLost()) return m.renderer;
    liberarMotor(m.renderer);
  }
  return new THREE.WebGLRenderer({ antialias, powerPreference: 'high-performance' });
}
function dejarMotor(r: THREE.WebGLRenderer) {
  if (motorLibre) {
    clearTimeout(motorLibre.temporizador);
    liberarMotor(motorLibre.renderer);
  }
  if (r.getContext().isContextLost()) {
    r.dispose();
    motorLibre = null;
    return;
  }
  const temporizador = setTimeout(() => {
    if (motorLibre?.renderer !== r) return;
    motorLibre = null;
    liberarMotor(r);
  }, 8000);
  motorLibre = { renderer: r, temporizador };
}

// Cosas que se preparan una sola vez por página (cambian trozos de los sombreadores de three)
let barato: boolean | null = null;
let preparado = false;
function prepararUnaVez(nota: number) {
  if (preparado) return;
  preparado = true;
  curvaDeColor();
  // Gráfica floja (portátiles con gráfica integrada): luz más barata. En iPhone/iPad no hace falta.
  barato = !esIos() && nota < 2.2;
  if (barato) {
    sombrasBaratas();
    Object.assign(CALIDADES.baja, { lod0: 26, lod1: 85, lejos: 1800, hierba: 0.45, radioHierba: 32, matorral: 0.6, publico: 0.8, ciclistas: 0.8 });
  }
}

interface Otro {
  c: Ciclista3D;
  niveles: Niveles | null;
  nombre: string;
  sBase: number;
  recibido: number;
  vObjetivo: number;
  v: number;
  cadencia: number;
  vatios?: number;
  sRender: number;
  carril: number;
  fantasma: boolean;
  cartelDistancia: boolean;
  pegado: boolean;
  avatar: string;
}

export class EscenaNueva {
  /** Desde dónde se ve a mi ciclista: por detrás, de lado o desde arriba. */
  vistaCamara: VistaCamara = 'trasera';
  /** Se llama si el sistema corta el 3D por falta de memoria (quien usa la escena la recrea). */
  onContextoPerdido: (() => void) | null = null;
  /** Se llama si los gráficos nuevos no se pueden preparar (quien usa la escena pasa a la clásica). */
  onFallo: (() => void) | null = null;

  private renderer: THREE.WebGLRenderer;
  private escena = new THREE.Scene();
  private camara = new THREE.PerspectiveCamera(55, 1, 0.3, 10000);
  private sol = new THREE.DirectionalLight(0xfff0dc, 3.35);
  private dirSolFoto = new THREE.Vector3(0.4, 0.6, 0.3).normalize();
  private dirSol = new THREE.Vector3();
  private giroCielo = 2.2;
  private mundo = new THREE.Group();
  private vegetacion = new Vegetacion();
  private calidad: CalidadTaller;
  private nivel: Nivel;
  private nota = 1;
  private sombrasGrupo: SombrasCiclistas | null = null;
  private focoSombra = new THREE.Vector3(1e9, 0, 0);
  private aviso: HTMLDivElement;
  private observador: ResizeObserver;
  private destruida = false;
  private lista = false;

  // Yo
  private yo: Ciclista3D;
  private nivelesYo: Niveles | null = null;
  private avatarYo: string;
  private sYo = 0;
  private vYo = 0;
  private ultimaDist = 0;
  private tUltimaDist = 0;
  private carrilYo = MI_CARRIL;
  private inclinacionYo = 0;
  private sprintYo = false;
  private arcen: 1 | -1 | null = null;
  private giro: { s: number; lado: 1 | -1; carril: number } | null = null;
  private girando = false;
  private posYo = new THREE.Vector3();
  private dirYo = new THREE.Vector3();
  private otros = new Map<string, Otro>();

  // Cámara
  private posCam = new THREE.Vector3();
  private mira = new THREE.Vector3();
  private camaraLista = false;
  private readonly FOV_BASE = 55;

  // Bucle y ritmo (ver Taller 3D: resolución adaptable y ritmo estable)
  private corriendo = false;
  private idCuadro = 0;
  private idEspera = 0;
  private ultimo = 0;
  private tiempo = 0;
  private cuadro = 0;
  private objetivo = 60;
  private ahorro: boolean;
  private ratioMax = 1;
  private ratioMin = 0.75;
  private ratioActual = 1;
  private ratioPendiente: number | null = null;
  private fotos = 0;
  private tAcum = 0;
  private medidas = 0;
  private lentas = 0;
  private holgado = 0;
  private esperaCambio = 0;
  private tmp = new THREE.Vector3();
  private tmp2 = new THREE.Vector3();

  constructor(
    private contenedor: HTMLElement,
    avatar: AvatarWeb,
    private leerYo: () => DatosYo,
    calidadWeb: CalidadWeb = 'alta',
  ) {
    const ios = esIos();
    this.renderer = tomarMotor(!ios);
    const r = this.renderer;
    r.setRenderTarget(null);
    r.info.reset();
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.CustomToneMapping;
    r.toneMappingExposure = 0.84;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.shadowMap.autoUpdate = true;
    r.setClearColor(0x8fb4d4);
    r.domElement.addEventListener('webglcontextlost', this.alPerderContexto);
    contenedor.appendChild(r.domElement);
    this.aviso = document.createElement('div');
    Object.assign(this.aviso.style, {
      position: 'absolute', left: '0', right: '0', top: '62%', textAlign: 'center', color: '#fff', font: '600 17px system-ui, sans-serif',
      textShadow: '0 1px 3px rgba(0,0,0,.5)', pointerEvents: 'none',
    });
    this.aviso.textContent = 'Preparando los gráficos nuevos…';
    contenedor.appendChild(this.aviso);

    // Nota del equipo (medida una vez y guardada) y nivel de calidad
    const guardada = Number(memoria.leer('nota4'));
    this.nota = guardada > 0 ? guardada : medirEquipo(r);
    memoria.guardar('nota4', this.nota.toFixed(3));
    prepararUnaVez(this.nota);
    this.marca(guardada > 0 ? 'motor' : 'motor y medir equipo');
    const mp = (innerWidth * innerHeight * Math.min(devicePixelRatio, 1.35) ** 2) / 1e6;
    let nivel = nivelPara(this.nota, mp, ios);
    // Si en Ajustes se ha elegido calidad media (o la web la ha bajado tras un corte), como mucho media
    if (calidadWeb === 'media' && NIVELES.indexOf(nivel) > NIVELES.indexOf('media')) nivel = 'media';
    this.nivel = nivel;
    if (import.meta.env.DEV) console.info(`Gráficos nuevos: nota ${this.nota.toFixed(2)}, calidad ${this.nivel}`);
    this.calidad = CALIDADES[nivel];
    this.ahorro = ios;
    this.objetivo = ios || (barato && this.nota < 1.3) ? 30 : 60;
    this.ponerCalidad();

    this.sol.castShadow = nivel !== 'minima';
    Object.assign(this.sol.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 500 });
    this.sol.shadow.bias = -0.0004;
    this.sol.shadow.normalBias = 0.04;
    this.escena.add(this.sol, this.sol.target);
    if (barato) {
      this.sombrasGrupo = new SombrasCiclistas(32);
      this.escena.add(this.sombrasGrupo.malla);
      r.shadowMap.autoUpdate = false;
    }

    // El circuito ya está puesto (lo pone la web con usarCircuito): se recalcula el mundo
    prepararMundo();
    this.marca('calcular mundo');
    this.yo = new Ciclista3D(deLaWeb(avatar));
    this.avatarYo = JSON.stringify(avatar);
    this.escena.add(this.yo.raiz);
    this.marca('mi ciclista');
    this.sYo = leerYo().distancia;
    this.ultimaDist = this.sYo;
    this.tUltimaDist = performance.now();

    this.observador = new ResizeObserver(() => this.ajustarTamano());
    this.observador.observe(contenedor);
    this.ajustarTamano();
    this.vigilarCarga();
    void this.iniciar().catch((e) => {
      console.error('Gráficos nuevos: no se pudieron preparar', e);
      this.aviso.textContent = 'No se han podido cargar los gráficos nuevos. Pasando a los clásicos…';
      if (!this.destruida) this.onFallo?.();
    });
    if (import.meta.env.DEV) Object.assign(window, { __escena: this });
  }

  private alPerderContexto = (e: Event) => {
    e.preventDefault();
    if (!this.destruida) this.onContextoPerdido?.();
  };

  private ponerCalidad() {
    const c = this.calidad;
    U.uRadioHierba.value = c.radioHierba;
    AJUSTES.publico = c.publico;
    AJUSTES.ciclistas = c.ciclistas;
    this.ratioMax = Math.min(devicePixelRatio, this.ahorro ? Math.min(1.1, c.ratio) : c.ratio);
    this.ratioMin = Math.min(this.ratioMax, Math.max(0.75, this.ratioMax * 0.72));
    this.ratioActual = this.ratioMax;
    this.renderer.setPixelRatio(this.ratioMax);
    const ns = this.ahorro ? Math.min(1024, c.sombras) : c.sombras;
    this.sol.shadow.mapSize.set(ns, ns);
  }

  /** Tiempos de la carga (se ven en la consola: «Gráficos nuevos listos en…»). */
  private tiempos: string[] = [];
  private t0 = performance.now();
  private tAnterior = performance.now();
  private marca(que: string) {
    const t = performance.now();
    this.tiempos.push(`${que} ${Math.round(t - this.tAnterior)}`);
    this.tAnterior = t;
    // En el aviso, el último paso terminado: si alguna vez se atasca, una foto dice dónde
    if (!this.lista && this.aviso) this.aviso.textContent = `Preparando los gráficos nuevos… (${que.replace(/\(.*$/, '')}, ${Math.round((t - this.t0) / 1000)} s)`;
  }

  /**
   * Si tras 60 s (con la página a la vista) los gráficos nuevos no están listos, se pasa a los clásicos
   * para no dejar a nadie sin entrenar. La próxima vez se vuelven a intentar.
   */
  private vigilarCarga() {
    let visto = 0;
    const id = window.setInterval(() => {
      if (this.lista || this.destruida) return clearInterval(id);
      if (document.visibilityState === 'visible') visto++;
      if (visto < 60) return;
      clearInterval(id);
      console.error(`Gráficos nuevos: más de 60 s sin terminar de cargar (${this.tiempos.join(' · ')}); se pasa a los clásicos`);
      this.aviso.textContent = 'Los gráficos nuevos tardan demasiado. Pasando a los clásicos…';
      if (!this.destruida) this.onFallo?.();
    }, 1000);
  }

  private async iniciar() {
    this.marca('preparar');
    prepararTexturas(this.renderer);
    await prepararImagenes();
    this.marca('imágenes');
    // Lo del suelo y la vegetación se va bajando a la vez (antes esperaba a que terminara lo anterior)
    if (!esVelodromo) {
      adelantarSuelo();
      adelantarVegetacion();
    }
    const espera = (n: string, p: Promise<unknown>) => p.then(() => this.tiempos.push(`(${n} a los ${Math.round(performance.now() - this.t0)})`));
    await Promise.all([espera('cielo', this.cargarCielo()), espera('mallas', precargarMallas()), espera('cuerpos', cargarPlantillasHumanas()), espera('logos', cargarLogos())]);
    this.marca('descargas');
    if (this.destruida) return;
    // Con los modelos ya cargados, mi ciclista se rehace con el cuerpo de verdad
    this.yo.cambiarAvatar(this.yo.avatarActual);
    this.nivelesYo = this.prepararNiveles(this.yo);
    // Las versiones de lejos de los demás se preparan al cargar solo para los 2 más cercanos (así quedan
    // compilados sus materiales); el resto, de uno en uno ya rodando (colocarOtros). Antes: ~5 s con 15 bots.
    const cerca = [...this.otros.values()]
      .filter((e) => !e.fantasma)
      .sort((a, b) => Math.abs(a.sBase - this.sYo) - Math.abs(b.sBase - this.sYo));
    cerca.forEach((e, i) => {
      if (i >= 2) return;
      e.c.montar();
      e.c.cambiarAvatar(e.c.avatarActual);
      e.niveles = this.prepararNiveles(e.c);
    });
    this.marca(`ciclistas(${this.otros.size + 1})`);
    const m = this.mundo;
    m.name = 'mundo';
    if (esVelodromo) await crearVelodromo(m);
    else {
      await crearSuelo(m);
      this.marca('suelo');
      await this.vegetacion.cargar(this.calidad);
      this.marca('vegetación');
      await crearDecorado(m);
      this.marca('decorado');
      crearCortijos(m);
      crearParadas(m);
      crearPaisaje(m, (this.escena.fog as THREE.Fog).color);
      crearPajaros(m);
      this.marca('resto');
      m.add(this.vegetacion.grupo);
    }
    if (this.destruida) return;
    if (barato) abaratar(m);
    this.escena.add(m);
    // Todo compilado antes de empezar (evita tirones al aparecer cosas lejanas)
    this.colocarYo(0, performance.now());
    this.colocarCamara(0, true);
    if (esVelodromo) actualizarVelodromo(this.camara.position);
    else this.vegetacion.actualizar(this.camara, this.sYo, this.calidad);
    const escondidos: THREE.Object3D[] = [];
    this.escena.traverse((o) => {
      if (!o.visible) escondidos.push(o);
      o.visible = true;
    });
    this.marca('colocar');
    await this.renderer.compileAsync(this.escena, this.camara);
    for (const o of escondidos) o.visible = false;
    this.marca('compilar');
    if (this.destruida) return;
    this.actualizarMundo();
    this.aviso.remove();
    this.lista = true;
    const informe = `Gráficos nuevos listos en ${Math.round(performance.now() - this.t0)} ms · ${this.tiempos.join(' · ')}`;
    console.info(informe);
    if (import.meta.env.DEV) Object.assign(window, { __carga: informe });
    this.ultimo = performance.now();
    this.correr(true);
  }

  /** El cielo de la hora (o el elegido en Ajustes): foto ligera de fondo y luz de su versión HDR pequeña. */
  private async cargarCielo() {
    const def = cieloActual();
    const ruta = `optimizado/cielos/${def.archivo}`;
    const datos = new HDRLoader().setDataType(THREE.FloatType).parse(await binario(`${ruta}_luz.hdr`));
    const completos = datos.data as Float32Array;
    const medios = new Uint16Array(completos.length);
    for (let i = 0; i < completos.length; i++) medios[i] = THREE.DataUtils.toHalfFloat(Math.min(completos[i], 65000));
    const hdr = new THREE.DataTexture(medios, datos.width, datos.height, THREE.RGBAFormat, THREE.HalfFloatType);
    hdr.colorSpace = THREE.LinearSRGBColorSpace;
    hdr.minFilter = hdr.magFilter = THREE.LinearFilter;
    hdr.generateMipmaps = false;
    hdr.flipY = true;
    hdr.needsUpdate = true;
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const { width: w, height: h } = datos;
    // Sol = el píxel más brillante; horizonte = media justo encima del horizonte
    let max = 0;
    let im = 0;
    for (let i = 0; i < w * h; i++) {
      const l = completos[i * 4] * 0.2126 + completos[i * 4 + 1] * 0.7152 + completos[i * 4 + 2] * 0.0722;
      if (l > max) (max = l), (im = i);
    }
    const u = ((im % w) + 0.5) / w;
    const v = 1 - (Math.floor(im / w) + 0.5) / h;
    const fi = (u - 0.5) * Math.PI * 2;
    const te = (v - 0.5) * Math.PI;
    this.dirSolFoto.set(Math.cos(te) * Math.cos(fi), Math.sin(te), Math.cos(te) * Math.sin(fi)).normalize();
    if (this.dirSolFoto.y < def.solMinimo) this.dirSolFoto.setY(def.solMinimo).normalize();
    const horizonte = new THREE.Color(0, 0, 0);
    let n = 0;
    for (let fila = Math.floor(h * 0.44); fila < Math.floor(h * 0.48); fila++)
      for (let x = 0; x < w; x += 4) {
        const k = (fila * w + x) * 4;
        horizonte.r += completos[k];
        horizonte.g += completos[k + 1];
        horizonte.b += completos[k + 2];
        n++;
      }
    horizonte.multiplyScalar(1 / n);
    if (this.destruida) return hdr.dispose();
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.escena.environment = pm.fromEquirectangular(hdr).texture;
    this.escena.environmentIntensity = 0.86;
    resumirCielo(completos, w, h, 0.86);
    hdr.dispose();
    pm.dispose();
    this.escena.add(crearCielo(await imagen(`${ruta}.webp`)));
    this.escena.fog = new THREE.Fog(horizonte, 180, 3200);
    // Luz del momento del día (los valores de la clásica, a la escala de los gráficos nuevos)
    this.sol.color.set(def.sol);
    this.sol.intensity = def.intensidad * 1.047;
    this.renderer.toneMappingExposure = 0.84 * (def.exposicion / 0.62);
    girarCieloBarato(this.giroCielo);
    girarCielo(this.giroCielo);
    this.escena.environmentRotation.set(0, this.giroCielo, 0);
    this.dirSol.copy(this.dirSolFoto).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.giroCielo);
  }

  /** Niveles de detalle de un ciclista (versiones ligeras de lejos). */
  private prepararNiveles(c: Ciclista3D) {
    const piezas: THREE.Mesh[] = [];
    c.raiz.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible || (m as THREE.SkinnedMesh).isSkinnedMesh || m.userData.jinete) return;
      const g = m.geometry;
      const tri = ((g.index ? g.index.count : g.getAttribute('position').count) / 3) * ((m as THREE.InstancedMesh).count ?? 1);
      if (tri < 6000) m.castShadow = false;
      if (tri < 2500) piezas.push(m);
    });
    const n = new Niveles(c, piezas, c.avatarActual);
    n.preparar();
    return n;
  }

  // =========================================================================
  // Órdenes (las mismas que la escena clásica)
  // =========================================================================

  girarEnCruce(s: number | null, lado: 1 | -1 = 1) {
    this.giro = s === null ? null : { s, lado, carril: this.carrilYo };
  }

  irAlArcen(km: number | null) {
    this.arcen = km === null ? null : (PARADAS_AQUI.find((p) => Math.abs(p.s - km * 1000) < 1)?.lado ?? 1);
  }

  actualizarOtros(lista: OtroCiclista[]) {
    const ahora = performance.now();
    const vistos = new Set<string>();
    for (const o of lista) {
      vistos.add(o.uid);
      let e = this.otros.get(o.uid);
      const clave = JSON.stringify(o.avatar);
      if (!e) {
        // Sin montar: se montan de uno en uno (colocarOtros), los 2 más cercanos ya al cargar
        const c = new Ciclista3D(deLaWeb(o.avatar), undefined, !o.fantasma);
        c.ponerNombre(o.nombre, conNivel(o.nombre, o.nivel));
        this.escena.add(c.raiz);
        e = {
          c,
          niveles: null,
          nombre: conNivel(o.nombre, o.nivel),
          sBase: o.distancia,
          recibido: ahora,
          vObjetivo: o.velocidad / 3.6,
          v: o.velocidad / 3.6,
          cadencia: o.cadencia,
          sRender: o.distancia,
          carril: o.fantasma ? MI_CARRIL : (o.carril ?? CARRILES[hash(o.uid) % CARRILES.length]),
          fantasma: !!o.fantasma,
          cartelDistancia: !!o.cartelDistancia,
          pegado: !!o.pegado,
          avatar: clave,
        };
        if (o.fantasma) c.volverFantasma();
        this.otros.set(o.uid, e);
      }
      if (conNivel(o.nombre, o.nivel) !== e.nombre) {
        e.nombre = conNivel(o.nombre, o.nivel);
        e.c.ponerNombre(o.nombre, e.nombre);
      }
      if (!e.fantasma && clave !== e.avatar) {
        e.avatar = clave;
        e.niveles?.poner(0);
        e.c.cambiarAvatar(deLaWeb(o.avatar));
        this.quitarLejanas(e.c);
        e.niveles = null; // se prepara en colocarOtros
      }
      if (o.distancia !== e.sBase) {
        e.sBase = o.distancia;
        e.recibido = ahora;
      }
      e.vObjetivo = o.velocidad / 3.6;
      e.cadencia = o.cadencia;
      e.vatios = o.vatios;
      e.cartelDistancia = !!o.cartelDistancia;
      e.pegado = !!o.pegado;
      e.c.ponerEmoji(o.emoji ?? null);
    }
    for (const [uid, e] of this.otros) {
      if (vistos.has(uid)) continue;
      e.c.destruir();
      this.otros.delete(uid);
    }
  }

  /** Quita las versiones ligeras viejas (al cambiar de avatar se rehacen). */
  private quitarLejanas(c: Ciclista3D) {
    const viejas: THREE.Object3D[] = [];
    c.raiz.traverse((o) => o.name === 'bici-lejana' && viejas.push(o));
    for (const o of viejas) o.removeFromParent();
  }

  ponerMiDorsal(nombre: string | null) {
    this.yo.ponerDorsal(nombre);
  }

  miComer() {
    this.yo.comer();
  }

  ponerMiEmoji(emoji: string | null) {
    this.yo.ponerEmoji(emoji);
  }

  cambiarMiAvatar(avatar: AvatarWeb) {
    const clave = JSON.stringify(avatar);
    if (clave === this.avatarYo) return;
    this.avatarYo = clave;
    this.nivelesYo?.poner(0);
    this.yo.cambiarAvatar(deLaWeb(avatar));
    this.quitarLejanas(this.yo);
    if (this.lista) this.nivelesYo = this.prepararNiveles(this.yo);
  }

  // =========================================================================
  // Bucle
  // =========================================================================

  private ajustarTamano() {
    const w = this.contenedor.clientWidth || 1;
    const h = this.contenedor.clientHeight || 1;
    this.renderer.setSize(w, h);
    this.camara.aspect = w / h;
    this.camara.updateProjectionMatrix();
  }

  /** Predicción suave de la distancia (llega 1 vez por segundo), igual que la clásica. */
  private avanzar(sActual: number, sDato: number, tDato: number, v: number, ahora: number, dt: number, margen: number, tasa: number) {
    const prediccion = sDato + v * Math.min(2, (ahora - tDato) / 1000);
    const siguiente = sActual + v * dt;
    const error = prediccion - siguiente;
    if (Math.abs(error) > 40) return prediccion;
    if (Math.abs(error) <= margen) return siguiente;
    const exceso = error - Math.sign(error) * margen;
    return siguiente + exceso * Math.min(1, dt * tasa);
  }

  /** Giro en un cruce: cuarto de círculo de 9 m que empieza 9 m antes y sigue por el ramal (como la clásica). */
  private posGiro(pos: THREE.Vector3, dir: THREE.Vector3) {
    const g = this.giro;
    if (!g) return false;
    const R = RADIO_GIRO;
    let d = this.sYo - (g.s - R);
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

  private colocarYo(dt: number, ahora: number) {
    const yo = this.leerYo();
    if (yo.distancia !== this.ultimaDist) {
      this.ultimaDist = yo.distancia;
      this.tUltimaDist = ahora;
    }
    this.vYo += (yo.velocidad / 3.6 - this.vYo) * Math.min(1, dt * 3);
    this.sYo = dt ? this.avanzar(this.sYo, this.ultimaDist, this.tUltimaDist, this.vYo, ahora, dt, 1.5, 0.3) : this.ultimaDist;
    // A rueda (alguien 0,3-12 m por delante), detrás de él; muy pegado, medio cuerpo al lado
    let carril = MI_CARRIL;
    let minimo = Infinity;
    for (const e of this.otros.values()) {
      if (e.fantasma || e.pegado) continue;
      const h = hueco(e.sRender, this.sYo);
      if (h > 0.3 && h < 12 && h < minimo) {
        minimo = h;
        carril = e.carril;
      }
    }
    if (minimo < 2.2) carril += carril > 0 ? -0.9 : 0.9;
    if (this.arcen) carril = this.arcen * 3.4;
    this.carrilYo += (carril - this.carrilYo) * Math.min(1, dt * 0.8);
    const lat = this.arcen ? this.carrilYo : enPista(this.carrilYo);
    puntoEn(this.sYo, lat, this.posYo);
    if (!esVelodromo) this.posYo.y += 0.06 * (1 - (lat / 4) ** 2); // bombeo
    direccionEn(this.sYo, this.dirYo);
    this.inclinacionYo += (inclinacionEn(this.sYo, this.vYo) - this.inclinacionYo) * Math.min(1, dt * 4);
    this.girando = this.posGiro(this.posYo, this.dirYo);
    this.yo.colocar(this.posYo, this.dirYo.x, this.dirYo.z, this.girando ? 0 : pendiente(this.sYo), this.inclinacionYo);
    const umbral = Math.max(450, 1.5 * (yo.ftp ?? 250));
    if ((yo.potencia ?? 0) >= umbral) this.sprintYo = true;
    else if ((yo.potencia ?? 0) < umbral * 0.8) this.sprintYo = false;
    this.yo.ponerDePie(tocaDePie(pendiente(this.sYo), this.sprintYo, this.vYo, ahora, 0));
    this.yo.pedalear(this.vYo, yo.cadencia, dt);
  }

  private colocarOtros(dt: number, ahora: number) {
    const cam = this.camara.position;
    let porPreparar = this.lista; // uno por imagen como mucho
    for (const [uid, e] of this.otros) {
      if (porPreparar && !e.niveles && !e.fantasma) {
        if (!e.c.montado) e.c.montar();
        else e.niveles = this.prepararNiveles(e.c);
        porPreparar = false;
      }
      e.v += (e.vObjetivo - e.v) * Math.min(1, dt * 2);
      e.sRender = this.avanzar(e.sRender, e.sBase, e.recibido, e.v, ahora, dt, 2.5, 0.6);
      const lat = enPista(e.carril);
      puntoEn(e.sRender, lat, this.tmp);
      if (!esVelodromo) this.tmp.y += 0.06 * (1 - (lat / 4) ** 2);
      direccionEn(e.sRender, this.tmp2);
      const d = cam.distanceTo(this.tmp);
      // El que queda entre la cámara y mi ciclista, pegado a ella, se esconde (taparía media pantalla)
      const enMedio = d < 4.5 && d < cam.distanceTo(this.posYo) - 1;
      e.c.raiz.visible = d < 350 && d > 1.6 && !enMedio;
      e.niveles?.poner(d);
      e.c.colocar(this.tmp, this.tmp2.x, this.tmp2.z, pendiente(e.sRender), inclinacionEn(e.sRender, e.v));
      const h = hueco(e.sRender, this.sYo);
      if (uid.startsWith('bot-')) e.c.mostrarNombre(h > -80 && h < 220);
      if (e.cartelDistancia) e.c.ponerCartelTrasero(h < 0 ? 'detrás' : `${Math.round(h)} m`, h < 0 ? '#94a3b8' : h < ZONA_REBUFO_M ? '#f87171' : '#4ade80');
      else e.c.ponerCartelTrasero(null);
      if (!e.fantasma) e.c.ponerDePie(tocaDePie(pendiente(e.sRender), (e.vatios ?? 0) >= 650, e.v, ahora, (hash(uid) % 97) / 97));
      if (e.c.raiz.visible) {
        // La postura cuesta procesador: los lejanos, a ratos
        const cada = d > 30 ? 4 : d > 12 ? 2 : 1;
        if ((this.cuadro + hash(uid)) % cada === 0) e.c.pedalear(e.v, e.cadencia, dt * cada);
      }
    }
  }

  private colocarCamara(dt: number, directo = false) {
    const p = this.posCam;
    const m = this.mira;
    const lat = this.arcen ? this.carrilYo : enPista(this.carrilYo);
    const y = this.posYo.y;
    if (this.girando) {
      // En el giro, detrás del ciclista siguiendo su rumbo (no el de la carretera)
      p.copy(this.posYo).addScaledVector(this.dirYo, -6);
      p.y = y + 2.3;
      m.copy(this.posYo).addScaledVector(this.dirYo, 16);
      m.y = y + 0.9;
    } else if (this.vistaCamara === 'lateral') {
      // De lado: a 5 m, hacia el centro de la carretera, algo adelantada y mirando al ciclista
      puntoEn(this.sYo + 0.6, lat - 5, p).y += 1.4;
      m.copy(this.posYo);
      m.y = y + 0.85;
    } else if (this.vistaCamara === 'cenital') {
      // Desde arriba: 13 m por encima y algo por detrás
      puntoEn(this.sYo - 3.5, lat, p).y = y + 13;
      puntoEn(this.sYo + 2, lat, m).y += 0.5;
    } else {
      // Detrás, 6 m, mirando a la carretera de delante (en las subidas se ve la rampa)
      puntoEn(this.sYo - 6, lat, p).y += 2.3;
      puntoEn(this.sYo + 16, lat * 0.5, m).y += 0.9;
    }
    if (!esVelodromo) p.y = Math.max(p.y, alturaTerreno(p.x, p.z) + 1.2, taludEnPunto(p.x, p.z) > 0.05 ? altitud(this.sYo) + taludEnPunto(p.x, p.z) + 0.7 : -Infinity);
    const c = this.camara;
    // Tras un salto, la cámara se coloca directamente
    if (directo || !this.camaraLista || c.position.distanceToSquared(p) > 40 * 40) {
      c.position.copy(p);
      this.camaraLista = true;
    } else c.position.lerp(p, 1 - Math.exp(-dt * 6));
    c.lookAt(m);
    // Sensación de velocidad: se abre algo el campo de visión a partir de 38 km/h (como la clásica)
    const kmh = this.vYo * 3.6;
    const fov = this.FOV_BASE + 9 * THREE.MathUtils.smoothstep(kmh, 38, 70);
    if (Math.abs(fov - c.fov) > 0.02) {
      c.fov += (fov - c.fov) * Math.min(1, dt * 1.5);
      c.updateProjectionMatrix();
    }
  }

  private actualizarMundo() {
    const c = this.camara.position;
    if (esVelodromo) return actualizarVelodromo(c);
    actualizarSuelo(c);
    actualizarDecorado(c);
    actualizarCortijos(c);
    actualizarParadas(c);
    actualizarPaisaje(c);
  }

  private correr(si: boolean) {
    this.corriendo = si;
    cancelAnimationFrame(this.idCuadro);
    clearTimeout(this.idEspera);
    if (si) this.idCuadro = requestAnimationFrame(this.vuelta);
  }

  /** A 30 fps duerme entre imagen e imagen (menos batería y menos calor). */
  private vuelta = (t: number) => {
    if (!this.corriendo) return;
    this.fotograma(t);
    if (!this.corriendo) return;
    const espera = this.objetivo <= 40 ? this.ultimo + 1000 / this.objetivo - performance.now() - 13 : 0;
    if (espera > 4) this.idEspera = window.setTimeout(() => (this.idCuadro = requestAnimationFrame(this.vuelta)), espera);
    else this.idCuadro = requestAnimationFrame(this.vuelta);
  };

  private fotograma(ahora: number) {
    if (ahora - this.ultimo < 1000 / this.objetivo - 4) return;
    const dtMs = ahora - this.ultimo;
    this.ultimo = ahora;
    const dt = Math.min(0.1, dtMs / 1000);
    this.tiempo += dt;
    this.colocarYo(dt, ahora);
    this.colocarCamara(dt);
    this.colocarOtros(dt, ahora);
    this.nivelesYo?.poner(this.camara.position.distanceTo(this.posYo));
    this.actualizarMundo();
    this.camara.updateMatrixWorld();

    // Sol y sombras alrededor de lo que se ve
    const foco = this.tmp;
    this.camara.getWorldDirection(foco);
    foco.multiplyScalar(28).add(this.camara.position);
    foco.x = Math.round(foco.x);
    foco.z = Math.round(foco.z);
    if (!this.sombrasGrupo) {
      this.sol.target.position.copy(foco);
      this.sol.position.copy(foco).addScaledVector(this.dirSol, 250);
    } else {
      // Vía ligera: lo quieto se rehace cada 7 m; los ciclistas llevan su mancha
      const visibles = [this.yo.raiz, ...[...this.otros.values()].map((e) => e.c.raiz)].filter((r) => r.visible);
      this.sombrasGrupo.poner(this.dirSol, visibles);
      if (foco.distanceToSquared(this.focoSombra) > 49 && this.sol.castShadow) {
        this.focoSombra.copy(foco);
        this.sol.target.position.copy(foco);
        this.sol.position.copy(foco).addScaledVector(this.dirSol, 250);
        for (const r of visibles) r.traverse((o) => (o.castShadow = false));
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    U.uSolVista.value.copy(this.dirSol).transformDirection(this.camara.matrixWorldInverse);
    U.uTiempo.value = this.tiempo;
    U.uCamara.value.copy(this.camara.position);
    if (this.cuadro++ % 2 === 0 && !esVelodromo) this.vegetacion.actualizar(this.camara, this.sYo, this.calidad);
    if (this.ratioPendiente !== null) {
      // (justo antes de dibujar: cambiar el tamaño borra el lienzo)
      this.ratioActual = this.ratioPendiente;
      this.ratioPendiente = null;
      this.renderer.setPixelRatio(this.ratioActual);
      this.ajustarTamano();
    }
    this.renderer.render(this.escena, this.camara);

    this.fotos++;
    this.tAcum += dtMs;
    if (this.tAcum > 500) {
      this.resolucionAdaptable((this.fotos * 1000) / this.tAcum);
      this.fotos = 0;
      this.tAcum = 0;
    }
  }

  /** Resolución que se adapta sola (baja si no llega al ritmo, sube si sobra), como en el Taller. */
  private resolucionAdaptable(fps: number) {
    if (document.hidden) return;
    if (++this.medidas < 5) return;
    if (this.esperaCambio > 0) {
      this.esperaCambio--;
      return;
    }
    this.lentas = fps < this.objetivo * 0.87 ? this.lentas + 1 : 0;
    this.holgado = fps >= this.objetivo * 0.95 ? this.holgado + 1 : 0;
    // No llega a 60 sin perder nitidez: mejor 30 constantes con la imagen entera
    if (this.objetivo === 60 && this.lentas >= 2 && this.ratioActual <= Math.max(this.ratioMin + 0.01, this.ratioMax * 0.88)) {
      this.objetivo = 30;
      this.ratioPendiente = this.ratioMax;
      this.lentas = this.holgado = 0;
      this.esperaCambio = 6;
      return;
    }
    let nuevo = this.ratioActual;
    if (this.lentas >= 2) nuevo = Math.max(this.ratioMin, this.ratioActual - (fps < this.objetivo * 0.7 ? 0.1 : 0.05));
    else if (this.holgado >= 16) nuevo = Math.min(this.ratioMax, this.ratioActual + 0.05);
    if (Math.abs(nuevo - this.ratioActual) > 0.001) {
      this.ratioPendiente = nuevo;
      this.lentas = this.holgado = 0;
      this.esperaCambio = 8;
    }
  }

  destruir() {
    this.destruida = true;
    this.correr(false);
    this.observador.disconnect();
    for (const e of this.otros.values()) e.c.destruir();
    this.otros.clear();
    this.yo.destruir();
    soltarManchas();
    const materiales = new Set<THREE.Material>();
    this.escena.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m as THREE.InstancedMesh).dispose?.();
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) materiales.add(mat);
    });
    for (const mat of materiales) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
      mat.dispose();
    }
    this.escena.environment?.dispose();
    this.sol.shadow.map?.dispose();
    this.sol.shadow.map = null;
    this.escena.clear();
    this.renderer.renderLists.dispose();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.alPerderContexto);
    this.renderer.domElement.remove();
    this.aviso.remove();
    dejarMotor(this.renderer);
  }
}
