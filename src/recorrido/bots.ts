/**
 * Bots: ciclistas virtuales a vatios fijos, con la misma física que tú. Dan y reciben rebufo,
 * así que si uno más fuerte te adelanta te puedes pegar a su rueda. Solo existen en tu pantalla.
 */
import { avatarAleatorio, type Avatar } from './avatar';
import { FisicaVirtual, ahorroRebufo, equipoAvatar } from './fisica';
import { LONGITUD_VUELTA_M, pendiente } from './perfil';

export interface Bot {
  id: string;
  vatios: number;
  avatar: Avatar;
  /** Punto del circuito (m, contando vueltas). */
  s: number;
  fisica: FisicaVirtual;
  /** Ahorro de aire actual por ir a rueda (para que no cambie a saltos). */
  rebufo: number;
  /** Grupeta a la que pertenece (el líder lleva la física; los demás van en formación detrás). */
  grupo?: string;
  /** Solo en los que no son líder: su líder y cuántos metros van por detrás de él. */
  lider?: Bot;
  retraso?: number;
  /** Posición lateral en la carretera (m), para que la grupeta ruede en formación. */
  carril?: number;
  /** Grupeta compartida de la salida en grupo: su posición la da esta simulación, igual en todas las pantallas. */
  sim?: SimGrupeta;
  /** Acompañante: va siempre a tu lado, a tu ritmo, a `delante` metros de ti (negativo: detrás). */
  acompana?: { delante: number; rebufo: boolean; fase: number };
  /** Grupo de triatlón: sale delante de ti a los vatios que elijas, con un cartel de la distancia. */
  triatlon?: boolean;
  /** Aerodinámica propia (m²) en lugar de la de una bici de carretera (p. ej. la tuya, si llevas cabra). */
  cda?: number;
  /** Estrella invitada: sale por detrás y te adelanta como una bala; cada 10′ rodando, otra vez. */
  estrella?: { id: IdEstrella; quedaS: number };
  /**
   * Bot del anfitrión (lo puso el amigo con el que voy): su posición `s` y velocidad `v` (m/s) a la hora `t`
   * del servidor, según lo último que publicó; aquí solo se dibuja, sin física propia.
   */
  remoto?: { s: number; v: number; t: number };
  /** Bot del anfitrión: nombre y cartel tal como los ve él. */
  nombreFijo?: string;
  cartelFijo?: boolean;
}

/** Nombre que lleva el bot encima (vacío en los que van en grupo detrás del primero). */
export function nombreBot(b: Bot) {
  if (b.nombreFijo !== undefined) return b.nombreFijo;
  return b.estrella
    ? ESTRELLAS[b.estrella.id].nombre
    : b.lider || b.acompana
      ? ''
      : b.triatlon
        ? `🏊 ${b.vatios} W`
        : b.grupo
          ? `🚴 Grupeta ${b.vatios} W`
          : `🤖 ${b.vatios} W`;
}

/** El último del grupo de triatlón lleva el cartel con la distancia. */
export function cartelBot(b: Bot, todos: Bot[]) {
  if (b.cartelFijo !== undefined) return b.cartelFijo;
  return !!b.triatlon && !!b.lider && !todos.some((o) => o.lider === b.lider && (o.retraso ?? 0) > (b.retraso ?? 0));
}

/** Lo que publica el anfitrión de sus bots: la lista (cambia poco) y dónde va cada uno (cada 3 s). */
export function fichaBotsAnfitrion(mios: Bot[], todos: Bot[]) {
  return {
    def: JSON.stringify(
      mios.map((b) => ({ id: b.id, w: Math.round(b.vatios), n: nombreBot(b), k: cartelBot(b, todos) ? 1 : 0, c: b.carril ?? null, av: b.avatar })),
    ),
    pos: JSON.stringify(mios.map((b) => [Math.round(b.s * 10) / 10, Math.round(b.fisica.v * 100) / 100])),
  };
}

/**
 * Pone al día los bots del anfitrión con lo que ha publicado (`null`: ya no tiene ninguno). Devuelve
 * la lista nueva de bots remotos (reutiliza los que ya estaban, para que no salten).
 */
export function botsDelAnfitrion(antes: Bot[], x: { def: string; pos: string; t: number } | null): Bot[] {
  if (!x) return [];
  let def: { id: string; w: number; n: string; k: number; c: number | null; av: Avatar }[];
  let pos: [number, number][];
  try {
    def = JSON.parse(x.def);
    pos = JSON.parse(x.pos);
  } catch {
    return antes;
  }
  if (!Array.isArray(def) || !Array.isArray(pos)) return antes;
  const previos = new Map(antes.map((b) => [b.id, b]));
  const lista: Bot[] = [];
  def.forEach((d, i) => {
    const p = pos[i];
    if (!d || typeof d.id !== 'string' || !Array.isArray(p) || typeof p[0] !== 'number' || !d.av) return;
    const id = `anfitrion-${d.id}`;
    const remoto = { s: p[0], v: Number(p[1]) || 0, t: x.t };
    const ya = previos.get(id);
    if (ya) {
      ya.remoto = remoto;
      ya.vatios = d.w;
      ya.nombreFijo = d.n;
      ya.cartelFijo = !!d.k;
      lista.push(ya);
      return;
    }
    const fisica = new FisicaVirtual(83);
    fisica.v = remoto.v;
    lista.push({
      id,
      vatios: d.w,
      avatar: d.av,
      s: remoto.s,
      fisica,
      rebufo: 0,
      carril: d.c ?? undefined,
      remoto,
      nombreFijo: typeof d.n === 'string' ? d.n.slice(0, 40) : '',
      cartelFijo: !!d.k,
    });
  });
  return lista;
}

/** Mueve los bots del anfitrión: a su velocidad y, poco a poco, hacia donde dice él que van. */
export function moverBotsRemotos(bots: Bot[], dt: number, ahoraServidor: number) {
  for (const b of bots) {
    const r = b.remoto;
    if (!r) continue;
    const objetivo = r.s + r.v * Math.min(10, Math.max(0, (ahoraServidor - r.t) / 1000));
    b.s += r.v * dt;
    const d = objetivo - b.s;
    // Muy lejos (acaba de salir, o el anfitrión se ha ido a otro sitio): directamente allí
    b.s += Math.abs(d) > 40 ? d : d * Math.min(1, dt * 1.5);
    b.fisica.v = r.v;
  }
}

// ---------------------------------------------------------------------------
// Estrellas invitadas: Pogačar y Sanders, a 400 W, que te adelantan cada 10 minutos
// ---------------------------------------------------------------------------

export type IdEstrella = 'pogacar' | 'sanders';
/** Cada cuánto vuelven a pasarte (segundos rodando) y desde cuántos metros por detrás salen. */
export const ESTRELLA_CADA_S = 600;
const ESTRELLA_DETRAS_M = 150;
export const VATIOS_ESTRELLA = 400;

export const ESTRELLAS: Record<IdEstrella, { nombre: string; boton: string; avatar: Avatar }> = {
  // Maillot blanco de campeón del mundo (con el arcoíris), casco amarillo y bici blanca
  pogacar: {
    nombre: 'Pogačar',
    boton: '🌈 Pogačar',
    avatar: {
      maillot: '#f4f5f7',
      franja: '#16171b',
      culotte: '#16171b',
      casco: '#f2d40c',
      bici: '#f2f2f2',
      bici2: '#1a1a1a',
      piel: '#ecc8ac',
      modelo: 'aero',
      ruedas: 'alto',
      sexo: 'hombre',
      pelo: 'corto',
      colorPelo: '#5a3a22',
      barba: false,
      cascoModelo: 'ruta',
      marca: 'amigos',
      arcoiris: true,
    },
  },
  // Triatleta en cabra con su equipación verde (ribetes negros y lima)
  sanders: {
    nombre: 'Sanders',
    boton: '🟢 Sanders',
    avatar: {
      maillot: '#33a83a',
      franja: '#111214',
      culotte: '#2a9131',
      casco: '#f4f4f4',
      bici: '#17181a',
      bici2: '#b8f53a',
      piel: '#eec5a4',
      modelo: 'cabra',
      ruedas: 'lenticular',
      sexo: 'hombre',
      pelo: 'corto',
      colorPelo: '#6b4a2c',
      barba: true,
      cascoModelo: 'aero',
      marca: 'scotto',
    },
  },
};

/** La estrella invitada, 150 m detrás de ti: con 400 W te alcanza en un minuto y se va. */
export function crearEstrella(id: IdEstrella, miPosicion: number, miVelocidadMs: number): Bot {
  const e = ESTRELLAS[id];
  const b = crearBot(VATIOS_ESTRELLA, miPosicion, 0, miVelocidadMs);
  b.id = `bot-estrella-${id}`;
  b.avatar = { ...e.avatar };
  b.cda = equipoAvatar(e.avatar).cda;
  b.fisica.masaKg = 66 + equipoAvatar(e.avatar).pesoBiciKg;
  b.s = Math.max(0, miPosicion - ESTRELLA_DETRAS_M);
  b.fisica.v = Math.max(miVelocidadMs, 8);
  b.estrella = { id, quedaS: ESTRELLA_CADA_S };
  return b;
}

/**
 * Cuenta el tiempo rodando (`dt` s) y, cada 10 minutos, vuelve a poner la estrella 150 m detrás de
 * ti para que te pase otra vez (para entonces ya va más de un kilómetro por delante, fuera de la vista).
 */
export function recolocarEstrellas(bots: Bot[], miPosicion: number, miVelocidadMs: number, dt: number) {
  for (const b of bots) {
    if (!b.estrella) continue;
    b.estrella.quedaS -= dt;
    if (b.estrella.quedaS > 0) continue;
    b.estrella.quedaS = ESTRELLA_CADA_S;
    b.s = Math.max(0, miPosicion - ESTRELLA_DETRAS_M);
    b.fisica.v = Math.max(miVelocidadMs, 8);
  }
}

/** Paso fijo de la simulación compartida (s): con el mismo paso, todas las pantallas calculan lo mismo. */
const PASO_SIM_S = 0.25;
/** Velocidad con la que sale una grupeta compartida (m/s). */
const V_SALIDA = 8;

/**
 * Grupeta compartida: sale del punto `s0` a la hora `t0` (del servidor) y avanza con la física a
 * `vatios`, con el ahorro de ir en grupo y sin depender de nadie más. Como todas las pantallas
 * parten de los mismos datos y usan el mismo paso, todas la ven en el mismo sitio.
 */
export class SimGrupeta {
  s: number;
  private t: number;
  readonly fisica = new FisicaVirtual(83);

  constructor(
    readonly vatios: number,
    readonly s0: number,
    readonly t0: number,
  ) {
    this.s = s0;
    this.t = t0;
    this.fisica.cda = 0.29 * (1 - 0.12);
    this.fisica.v = V_SALIDA;
  }

  /** Avanza hasta la hora `ahora` (ms del servidor) en pasos fijos. */
  hasta(ahora: number) {
    const paso = PASO_SIM_S * 1000;
    // Si hace mucho que salió (p. ej. alguien entra una hora después), se calcula todo de golpe
    while (this.t + paso <= ahora) {
      this.fisica.actualizar(this.vatios, pendiente(this.s), PASO_SIM_S);
      this.s += this.fisica.v * PASO_SIM_S;
      this.t += paso;
    }
  }
}

/** Grupetas compartidas (una por cada entrada de la ficha de la salida). */
export function grupetasCompartidas(lista: { vatios: number; s0: number }[], t0: number): Bot[] {
  return lista.flatMap(({ vatios, s0 }) => {
    const grupeta = crearGrupeta(vatios, s0, V_SALIDA);
    grupeta[0].sim = new SimGrupeta(vatios, s0, t0);
    return grupeta;
  });
}

/** Formación de una grupeta de 5: dos parejas y uno cerrando. [metros detrás del líder, carril] */
const FORMACION: [number, number][] = [
  [0, -1.3],
  [0, 0.1],
  [2.3, -1.3],
  [2.3, 0.1],
  [4.6, -0.6],
];

/** Ritmos de las grupetas, en % de tu FTP. */
export const RITMOS_GRUPETA = [
  { nombre: 'suave', pct: 60 },
  { nombre: 'media', pct: 75 },
  { nombre: 'rápida', pct: 90 },
];

/** Vatios de una grupeta a un % de tu FTP (redondeados a 10 W). */
export const vatiosGrupeta = (ftp: number, pct: number) => Math.max(80, Math.round((ftp * pct) / 1000) * 10);

/**
 * Crea una grupeta de 5 en el punto s del circuito. Rueda a `vatios` (con el ahorro de ir en
 * grupo) y, como los bots sueltos, da rebufo al que se pone detrás.
 */
export function crearGrupeta(vatios: number, s: number, velocidadMs: number): Bot[] {
  const grupo = `grupo-${++contador}`;
  const lider = crearBot(vatios, s, 0, velocidadMs);
  lider.s = Math.max(0, s);
  lider.grupo = grupo;
  lider.carril = FORMACION[0][1];
  const grupeta = [lider];
  for (const [retraso, carril] of FORMACION.slice(1)) {
    const b = crearBot(vatios, s, 0, velocidadMs);
    b.grupo = grupo;
    b.lider = lider;
    b.retraso = retraso;
    b.carril = carril;
    b.s = Math.max(0, lider.s - retraso);
    grupeta.push(b);
  }
  return grupeta;
}

/** Vatios que se ofrecen al añadir un bot. */
export const VATIOS_BOTS = [150, 200, 250, 300];

let contador = 0;

/**
 * Crea un bot cerca de ti: si es más fuerte que tú ahora mismo sale 40 m por detrás (para que te
 * alcance y te puedas enganchar); si es más flojo, 60 m por delante (para que lo alcances tú).
 */
export function crearBot(vatios: number, miPosicion: number, misVatios: number, miVelocidadMs: number): Bot {
  const fisica = new FisicaVirtual(83);
  fisica.cda = 0.29;
  fisica.v = miVelocidadMs;
  const detras = vatios >= misVatios;
  return {
    id: `bot-${++contador}`,
    vatios,
    avatar: avatarAleatorio(),
    s: Math.max(0, miPosicion + (detras ? -40 : 60)),
    fisica,
    rebufo: 0,
  };
}

/** Distancia a la que sale el grupo de triatlón por delante de ti (m). */
export const DISTANCIA_TRIATLON_M = 15;

/** Grupo de triatlón de 3: dos delante y uno detrás, que es el que lleva el cartel. [m detrás del líder, carril] */
const FORMACION_TRIATLON: [number, number][] = [
  [0, 0.8],
  [1.9, -0.5],
  [3.8, 1.5],
];

/**
 * Crea el grupo de triatlón con su último ciclista a 15 m por delante de ti, a tu velocidad, y
 * a `vatios` fijos desde ahí: si vas más fuerte te acercas y, si no, se te va. El cartel de la
 * espalda dice a cuántos metros lo llevas (en rojo si te metes en la zona de rebufo).
 */
export function crearGrupoTriatlon(
  vatios: number,
  miPosicion: number,
  miVelocidadMs: number,
  /** Tu aerodinámica y tu peso con la bici: así, a tus mismos vatios irían a tu misma velocidad. */
  como: { cda: number; masaKg: number },
): Bot[] {
  const grupo = `triatlon-${++contador}`;
  const ultimo = FORMACION_TRIATLON[FORMACION_TRIATLON.length - 1][0];
  const sLider = miPosicion + DISTANCIA_TRIATLON_M + ultimo;
  let lider: Bot | undefined;
  return FORMACION_TRIATLON.map(([retraso, carril]) => {
    const b = crearBot(vatios, miPosicion, 0, miVelocidadMs);
    b.grupo = grupo;
    b.triatlon = true;
    b.cda = como.cda;
    b.fisica.masaKg = como.masaKg;
    b.carril = carril;
    b.s = Math.max(0, sLider - retraso);
    if (lider) {
      b.lider = lider;
      b.retraso = retraso;
    } else lider = b;
    return b;
  });
}

/** Grupo de los acompañantes (para quitarlos todos de una vez). */
export const GRUPO_ACOMPANANTES = 'acompanantes';

/**
 * Colocación de los acompañantes: [metros delante de ti, carril]. Tu carril es el 1,5.
 * Con rebufo, uno va 2,7 m por delante en tu carril (ahí el rebufo es pleno); sin rebufo, nadie
 * se pone delante de ti (a tu lado o detrás), así que ruedas acompañado pero con todo el aire.
 */
const FORMACION_ACOMPANANTES: Record<'rebufo' | 'compania', [number, number][]> = {
  rebufo: [
    [2.7, 1.5],
    [-0.8, 0.1],
    [-3, 1.5],
  ],
  compania: [
    [-0.8, 0.1],
    [-2.8, 1.4],
    [-3.2, 0.1],
  ],
};

/** Crea 3 acompañantes que ruedan contigo a tus vatios, con o sin rebufo. */
export function crearAcompanantes(rebufo: boolean, miPosicion: number, misVatios: number, miVelocidadMs: number): Bot[] {
  return FORMACION_ACOMPANANTES[rebufo ? 'rebufo' : 'compania'].map(([delante, carril], i) => {
    const b = crearBot(misVatios, miPosicion, misVatios, miVelocidadMs);
    b.s = Math.max(0, miPosicion + delante);
    b.grupo = GRUPO_ACOMPANANTES;
    b.carril = carril;
    b.acompana = { delante, rebufo, fase: i * 2.1 };
    return b;
  });
}

/**
 * Coloca los acompañantes junto a ti. Se balancean un poco adelante y atrás (como al rodar de
 * verdad), pero el de delante no sale nunca de la zona de rebufo pleno.
 */
export function colocarAcompanantes(bots: Bot[], miPosicion: number, misVatios: number, miVelocidadMs: number, t: number) {
  for (const b of bots) {
    if (!b.acompana) continue;
    const vaiven = 0.25 * Math.sin(t * 0.4 + b.acompana.fase);
    b.s = Math.max(0, miPosicion + b.acompana.delante + vaiven);
    b.fisica.v = miVelocidadMs;
    b.vatios = Math.round(misVatios);
  }
}

/** Distancia de b respecto a a en el circuito (positiva: b va delante), aunque sea otra vuelta. */
function hueco(a: number, b: number) {
  let h = (b - a) % LONGITUD_VUELTA_M;
  if (h > LONGITUD_VUELTA_M / 2) h -= LONGITUD_VUELTA_M;
  if (h < -LONGITUD_VUELTA_M / 2) h += LONGITUD_VUELTA_M;
  return h;
}

/**
 * Avanza los bots dt segundos. `ciclistas`: posiciones de los demás (tú y tus amigos), para
 * que los bots también vayan a rueda.
 */
export function avanzarBots(bots: Bot[], dt: number, ciclistas: number[], ahoraServidor = Date.now()) {
  for (const bot of bots) {
    // Los de la grupeta van en formación detrás de su líder; los acompañantes, contigo
    if (bot.lider || bot.acompana) continue;
    // Grupeta compartida: su posición sale de la simulación común
    if (bot.sim) {
      bot.sim.hasta(ahoraServidor);
      bot.s = bot.sim.s;
      bot.fisica.v = bot.sim.fisica.v;
      continue;
    }
    const delante = [...ciclistas, ...bots.filter((b) => b !== bot && (!bot.grupo || b.grupo !== bot.grupo)).map((b) => b.s)].map(
      (s) => hueco(bot.s, s),
    );
    // El líder de una grupeta también ahorra algo por ir en grupo (relevos). El de triatlón no
    // (en triatlón no se va a rueda): rueda como uno solo a esos vatios
    const objetivo = bot.triatlon ? 0 : Math.max(ahorroRebufo(delante), bot.grupo ? 0.12 : 0);
    bot.rebufo += (objetivo - bot.rebufo) * Math.min(1, dt * 2);
    bot.fisica.cda = (bot.cda ?? 0.29) * (1 - bot.rebufo);
    bot.fisica.actualizar(bot.vatios, pendiente(bot.s), dt);
    bot.s += bot.fisica.v * dt;
  }
  for (const bot of bots) {
    if (!bot.lider) continue;
    bot.s = bot.lider.s - (bot.retraso ?? 0);
    bot.fisica.v = bot.lider.fisica.v;
  }
}

/** Posiciones relativas de los bots respecto a ti (para tu rebufo; los acompañantes sin rebufo no cuentan). */
export const huecosBots = (bots: Bot[], miPosicion: number) =>
  bots.filter((b) => !b.acompana || b.acompana.rebufo).map((b) => hueco(miPosicion, b.s));
