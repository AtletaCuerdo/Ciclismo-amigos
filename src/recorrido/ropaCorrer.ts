/**
 * Ropa y zapatillas de correr (datos puros, sin Three.js): sirven para los dos gráficos y para la tienda.
 * Solo cambian el aspecto: la velocidad corriendo es siempre la de la cinta.
 * Lo comprado se guarda en la despensa como «correr:id», junto al material.
 */
import type { Avatar } from './avatar';

export type TipoZapatilla = 'rodaje' | 'montana' | 'carbono';

/** Lo que se lleva puesto corriendo (va dentro del avatar, también a la salida en grupo). */
export interface Atuendo {
  /** Camiseta, tirantes o tritraje (de cuerpo entero: entonces `abajo` no se ve). */
  arriba: string;
  abajo: string;
  zapas: string;
  /** Color de la parte de arriba y de la de abajo. */
  color: string;
  color2: string;
}

export interface PrendaCorrer {
  id: string;
  parte: 'arriba' | 'abajo' | 'zapas';
  nombre: string;
  precio: number;
  descripcion: string;
  emoji: string;
  /** Tritraje: id de la equipación dibujada que copia y sus colores (por si aún no ha cargado el dibujo). */
  diseno?: string;
  colores?: [string, string];
  zapatilla?: { tipo: TipoZapatilla; color: string; suela: string };
}

export const ROPA_CORRER: PrendaCorrer[] = [
  { id: 'camiseta', parte: 'arriba', emoji: '👕', nombre: 'Camiseta de manga corta', precio: 0, descripcion: 'Técnica y holgada, del color que quieras.' },
  { id: 'tirantes', parte: 'arriba', emoji: '🎽', nombre: 'Camiseta de tirantes', precio: 60, descripcion: 'La de los días de calor y de competir.' },
  { id: 'triTetuan', parte: 'arriba', emoji: '🏅', nombre: 'Tritraje Triatlón Tetuán · Beluga', precio: 150, descripcion: 'De una pieza, con el diseño de la equipación del club.', diseno: 'tetuan', colores: ['#f4f4f2', '#141414'] },
  { id: 'triTetuanClub', parte: 'arriba', emoji: '🏅', nombre: 'Tritraje Triatlón Tetuán', precio: 150, descripcion: 'De una pieza, el del club sin patrocinador.', diseno: 'tetuanClub', colores: ['#f4f4f2', '#141414'] },
  { id: 'triWarriors', parte: 'arriba', emoji: '🏅', nombre: 'Tritraje Weekend Warriors', precio: 150, descripcion: 'De una pieza, con el diseño de la equipación del equipo.', diseno: 'weekendWarriors', colores: ['#22a352', '#111312'] },
  { id: 'pantalon', parte: 'abajo', emoji: '🩳', nombre: 'Pantalón corto', precio: 0, descripcion: 'Suelto y cómodo, por encima de la rodilla.' },
  { id: 'mallasCortas', parte: 'abajo', emoji: '🩳', nombre: 'Mallas cortas', precio: 60, descripcion: 'Ajustadas, a medio muslo.' },
  { id: 'mallasLargas', parte: 'abajo', emoji: '👖', nombre: 'Mallas largas', precio: 80, descripcion: 'Hasta el tobillo, para el frío.' },
  { id: 'atletismo', parte: 'abajo', emoji: '🩳', nombre: 'Pantalón de atletismo', precio: 100, descripcion: 'Muy corto y con abertura lateral, como los de pista.' },
  { id: 'basica', parte: 'zapas', emoji: '👟', nombre: 'Amigos Primera (rodaje)', precio: 0, descripcion: 'La de empezar.', zapatilla: { tipo: 'rodaje', color: '#17181b', suela: '#f1f1f1' } },
  { id: 'nube', parte: 'zapas', emoji: '👟', nombre: 'Asicos Nube (rodaje)', precio: 120, descripcion: 'Amortiguada, para los kilómetros de cada día.', zapatilla: { tipo: 'rodaje', color: '#1f5fd0', suela: '#f4f4f4' } },
  { id: 'fantasia', parte: 'zapas', emoji: '👟', nombre: 'Brucks Fantasía (rodaje)', precio: 140, descripcion: 'Rodajes largos con mucha espuma.', zapatilla: { tipo: 'rodaje', color: '#8a93a0', suela: '#bfe8d4' } },
  { id: 'cabra', parte: 'zapas', emoji: '🥾', nombre: 'Salomona Cabra (montaña)', precio: 180, descripcion: 'Suela de tacos y puntera reforzada.', zapatilla: { tipo: 'montana', color: '#c8321f', suela: '#2b2d31' } },
  { id: 'risco', parte: 'zapas', emoji: '🥾', nombre: 'Hokka Risco (montaña)', precio: 200, descripcion: 'Tacos y media suela gruesa para bajadas largas.', zapatilla: { tipo: 'montana', color: '#2f7d5b', suela: '#e9c46a' } },
  { id: 'relampago', parte: 'zapas', emoji: '⚡', nombre: 'Adidos Relámpago (placa de carbono)', precio: 350, descripcion: 'Espuma muy alta con placa de carbono, la de competir.', zapatilla: { tipo: 'carbono', color: '#f4f4f1', suela: '#ff5a36' } },
  { id: 'voladora', parte: 'zapas', emoji: '⚡', nombre: 'Nikka Voladora (placa de carbono)', precio: 400, descripcion: 'La más cara del escaparate. Correr, lo corres tú.', zapatilla: { tipo: 'carbono', color: '#b8f000', suela: '#ff4f9a' } },
];

export const prendaCorrer = (id: string | undefined) => ROPA_CORRER.find((p) => p.id === id);

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Atuendo completo de un avatar: lo que no tenga (o no valga) se rellena con lo básico y sus colores. */
export function atuendoDe(a: Pick<Avatar, 'maillot' | 'culotte'> & { atuendo?: Partial<Atuendo> }): Atuendo {
  const x = a.atuendo ?? {};
  const vale = (id: string | undefined, parte: PrendaCorrer['parte'], base: string) => (prendaCorrer(id)?.parte === parte ? id! : base);
  return {
    arriba: vale(x.arriba, 'arriba', 'camiseta'),
    abajo: vale(x.abajo, 'abajo', 'pantalon'),
    zapas: vale(x.zapas, 'zapas', 'basica'),
    color: HEX.test(x.color ?? '') ? x.color! : a.maillot,
    color2: HEX.test(x.color2 ?? '') ? x.color2! : a.culotte,
  };
}

/** ¿Hay que volver a montar al corredor? (otra prenda u otras zapatillas; los colores se cambian sin montar) */
export function cambiaAtuendo(a: Parameters<typeof atuendoDe>[0], b: Parameters<typeof atuendoDe>[0]) {
  const x = atuendoDe(a);
  const y = atuendoDe(b);
  return x.arriba !== y.arriba || x.abajo !== y.abajo || x.zapas !== y.zapas;
}

/** Atuendo recibido o guardado, solo con lo que vale (o nada). */
export function normalizarAtuendo(o: unknown): Atuendo | undefined {
  if (!o || typeof o !== 'object') return undefined;
  const x = o as Atuendo;
  if (prendaCorrer(x.arriba)?.parte !== 'arriba' || prendaCorrer(x.abajo)?.parte !== 'abajo' || prendaCorrer(x.zapas)?.parte !== 'zapas') return undefined;
  if (!HEX.test(String(x.color)) || !HEX.test(String(x.color2))) return undefined;
  return { arriba: x.arriba, abajo: x.abajo, zapas: x.zapas, color: x.color, color2: x.color2 };
}

/** Lo que cambia en el avatar al ponerse una prenda. */
export function ponerCorrer(a: Avatar, id: string): Partial<Avatar> {
  const p = prendaCorrer(id);
  if (!p) return {};
  const at = atuendoDe(a);
  // Un pantalón no va con el tritraje (de una pieza): vuelve la camiseta
  if (p.parte === 'abajo' && prendaCorrer(at.arriba)?.diseno) at.arriba = 'camiseta';
  return { atuendo: { ...at, [p.parte]: id } };
}
