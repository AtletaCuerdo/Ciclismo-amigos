/**
 * Personalización del ciclista (datos puros, sin Three.js).
 * El avatar se comparte con los demás en la salida en grupo; el peso no
 * (solo se usa para calcular la velocidad virtual).
 */

import type { Atuendo } from '../../recorrido/ropaCorrer';

export type ModeloBici = 'ruta' | 'aero' | 'escaladora' | 'cabra';
export type TipoRuedas = 'bajo' | 'medio' | 'alto' | 'lenticular';
export type Sexo = 'hombre' | 'mujer';
export type Peinado = 'calvo' | 'rapado' | 'corto' | 'largo' | 'monos';
export type Casco = 'ruta' | 'aeroRuta' | 'aero' | 'clasico' | 'gorra';

export interface Avatar {
  /** Corre en la cinta: sin bici ni casco. No se guarda en el perfil, lo pone la app al dibujar. */
  corre?: boolean;
  maillot: string; // colores en formato #rrggbb
  franja: string;
  culotte: string;
  casco: string; // color del casco
  bici: string; // color principal del cuadro
  bici2: string; // color secundario (detalles y llantas)
  piel: string;
  modelo: ModeloBici;
  ruedas: TipoRuedas;
  sexo: Sexo;
  pelo: Peinado;
  colorPelo: string;
  barba: boolean;
  cascoModelo: Casco;
  /** Marca (inventada) rotulada en el tubo diagonal. */
  marca: string;
  /** Maillot de campeón del mundo: las cinco rayas en el pecho y en los puños (solo algunos bots). */
  arcoiris?: boolean;
  /** Taller 3D: personaje especial en vez de persona (solo se le cambia la equipación y la bici). */
  especie?: 'beluga' | 'ogro';
  /** Taller 3D: equipación dibujada (id de equipaciones.ts); sin ella, los 3 colores de siempre. */
  equipacion?: string;
  /** Ropa y zapatillas de correr (recorrido/ropaCorrer.ts). */
  atuendo?: Atuendo;
}

/**
 * Marcas de bici inventadas, con aire a las de verdad pero sin copiar nombres ni logotipos.
 * `fuente`: tipo de letra del rótulo (con alternativas para Windows, Mac/iPad y Android).
 */
export const MARCAS: { id: string; nombre: string; texto: string; fuente: string; espacio?: number; raya?: boolean }[] = [
  { id: 'amigos', nombre: 'Amigos', texto: 'AMIGOS', fuente: 'italic 900 104px "Arial Black", system-ui, sans-serif' },
  { id: 'canyonero', nombre: 'Canyonero', texto: 'CANYONERO', fuente: '700 100px "Arial Narrow", "Helvetica Neue", Arial, sans-serif', espacio: 10 },
  { id: 'trekka', nombre: 'Trekka', texto: 'TREKKA', fuente: 'italic 900 110px "Arial Black", "Helvetica Neue", sans-serif', raya: true },
  { id: 'specialista', nombre: 'Specialista', texto: 'SPECIALISTA', fuente: 'italic 800 92px Georgia, "Times New Roman", serif' },
  { id: 'pinarella', nombre: 'Pinarella', texto: 'Pinarella', fuente: 'italic 700 112px "Brush Script MT", "Snell Roundhand", "Segoe Script", cursive' },
  { id: 'gigante', nombre: 'Gigante', texto: 'GIGANTE', fuente: '900 108px "Arial Black", "Helvetica Neue", sans-serif', raya: true },
  { id: 'orbitta', nombre: 'Orbitta', texto: 'orbitta', fuente: '700 116px "Avenir Next", "Trebuchet MS", "Segoe UI", sans-serif' },
  { id: 'cervo', nombre: 'Cervo', texto: 'CERVO', fuente: '700 104px Futura, "Century Gothic", "Segoe UI", sans-serif', espacio: 26 },
  { id: 'bianca', nombre: 'Bianca', texto: 'Bianca', fuente: 'italic 700 116px Didot, "Bodoni MT", Georgia, serif' },
  { id: 'scotto', nombre: 'Scotto', texto: 'SCOTTO', fuente: 'italic 900 108px Impact, "Arial Black", "Helvetica Neue", sans-serif', espacio: 6 },
];

export const PEINADOS: { id: Peinado; nombre: string }[] = [
  { id: 'rapado', nombre: 'Rapado' },
  { id: 'corto', nombre: 'Corto' },
  { id: 'largo', nombre: 'Largo' },
  { id: 'monos', nombre: 'Moños' },
  { id: 'calvo', nombre: 'Sin pelo' },
];

export const CASCOS: { id: Casco; nombre: string }[] = [
  { id: 'ruta', nombre: 'Ruta (ventilado)' },
  { id: 'aeroRuta', nombre: 'Aero de ruta (cerrado)' },
  { id: 'aero', nombre: 'Crono (cola larga)' },
  { id: 'clasico', nombre: 'Clásico con visera' },
  { id: 'gorra', nombre: 'Gorra retro' },
];

export const COLORES_PELO = ['#1b1512', '#3b2a1e', '#6b4a2e', '#a0703f', '#d6b36a', '#b5502a', '#9a9a9a', '#e9e6df'];

export interface Perfil {
  avatar: Avatar;
  pesoKg: number;
  /** Umbral de potencia funcional (W): base de los entrenamientos en ERG. */
  ftp: number;
}

export const MODELOS: { id: ModeloBici; nombre: string; descripcion: string }[] = [
  { id: 'ruta', nombre: 'Ruta clásica', descripcion: 'Tubos redondos, polivalente' },
  { id: 'aero', nombre: 'Ruta aero', descripcion: 'Tubos anchos y perfilados' },
  { id: 'escaladora', nombre: 'Escaladora', descripcion: 'Tubos finos y ligeros' },
  { id: 'cabra', nombre: 'Cabra de triatlón', descripcion: 'Acople y posición aerodinámica' },
];

export const RUEDAS: { id: TipoRuedas; nombre: string }[] = [
  { id: 'bajo', nombre: 'Perfil bajo' },
  { id: 'medio', nombre: 'Perfil medio' },
  { id: 'alto', nombre: 'Perfil alto' },
  { id: 'lenticular', nombre: 'Lenticular' },
];

type Colores = Pick<Avatar, 'maillot' | 'franja' | 'culotte' | 'casco' | 'bici' | 'bici2'>;

export const EQUIPACIONES: { nombre: string; colores: Colores }[] = [
  { nombre: 'Naranja', colores: { maillot: '#ff6a1a', franja: '#111111', culotte: '#111111', casco: '#ffffff', bici: '#222222', bici2: '#ff6a1a' } },
  { nombre: 'Azul', colores: { maillot: '#1e5bd8', franja: '#ffffff', culotte: '#0b1a33', casco: '#1e5bd8', bici: '#c0c6cf', bici2: '#1e5bd8' } },
  { nombre: 'Verde', colores: { maillot: '#2fa84f', franja: '#f5d90a', culotte: '#111111', casco: '#2fa84f', bici: '#f5d90a', bici2: '#111111' } },
  { nombre: 'Rojo', colores: { maillot: '#d62828', franja: '#ffffff', culotte: '#111111', casco: '#111111', bici: '#d62828', bici2: '#ffffff' } },
  { nombre: 'Rosa', colores: { maillot: '#ff4fa3', franja: '#3a0ca3', culotte: '#3a0ca3', casco: '#ffffff', bici: '#ff4fa3', bici2: '#3a0ca3' } },
  { nombre: 'Amarillo', colores: { maillot: '#f5d90a', franja: '#111111', culotte: '#111111', casco: '#f5d90a', bici: '#111111', bici2: '#f5d90a' } },
  { nombre: 'Blanco', colores: { maillot: '#f2f2f2', franja: '#d62828', culotte: '#111111', casco: '#111111', bici: '#f2f2f2', bici2: '#d62828' } },
  { nombre: 'Turquesa', colores: { maillot: '#12b5b0', franja: '#0b3d3b', culotte: '#0b3d3b', casco: '#ffffff', bici: '#0b3d3b', bici2: '#12b5b0' } },
];

export const TONOS_PIEL = ['#f3d2b3', '#e0ac85', '#c68642', '#8d5524', '#5a3a22'];

const CLAVE = 'rodillos.perfil';
const HEX = /^#[0-9a-fA-F]{6}$/;
const COLORES_OBLIGATORIOS = ['maillot', 'franja', 'culotte', 'casco', 'bici', 'piel'] as const;

/**
 * Convierte datos guardados o recibidos en un avatar completo.
 * Acepta avatares antiguos (sin bici2/modelo/ruedas) rellenando valores por defecto.
 * Devuelve null si no es válido.
 */
export function normalizarAvatar(a: unknown): Avatar | null {
  if (!a || typeof a !== 'object') return null;
  const o = a as Record<string, unknown>;
  if (!COLORES_OBLIGATORIOS.every((k) => typeof o[k] === 'string' && HEX.test(o[k] as string))) return null;
  const modelo = MODELOS.some((m) => m.id === o.modelo) ? (o.modelo as ModeloBici) : 'ruta';
  const ruedas = RUEDAS.some((r) => r.id === o.ruedas) ? (o.ruedas as TipoRuedas) : 'medio';
  const bici2 = typeof o.bici2 === 'string' && HEX.test(o.bici2) ? o.bici2 : '#1a1a1a';
  const sexo: Sexo = o.sexo === 'mujer' ? 'mujer' : 'hombre';
  const pelo = PEINADOS.some((p) => p.id === o.pelo) ? (o.pelo as Peinado) : 'corto';
  const colorPelo = typeof o.colorPelo === 'string' && HEX.test(o.colorPelo) ? o.colorPelo : '#3b2a1e';
  const cascoModelo = CASCOS.some((c) => c.id === o.cascoModelo) ? (o.cascoModelo as Casco) : 'ruta';
  return {
    sexo,
    pelo,
    colorPelo,
    barba: o.barba === true,
    cascoModelo,
    maillot: o.maillot as string,
    franja: o.franja as string,
    culotte: o.culotte as string,
    casco: o.casco as string,
    bici: o.bici as string,
    bici2,
    piel: o.piel as string,
    modelo,
    ruedas,
    marca: MARCAS.some((m) => m.id === o.marca) ? (o.marca as string) : 'amigos',
    equipacion: typeof o.equipacion === 'string' ? o.equipacion : undefined,
    ...(o.especie === 'beluga' || o.especie === 'ogro' ? { especie: o.especie } : {}),
    ...(o.arcoiris === true ? { arcoiris: true } : {}),
    ...(o.atuendo ? { atuendo: o.atuendo as Atuendo } : {}),
  };
}

function aleatorio<T>(xs: T[]) {
  return xs[Math.floor(Math.random() * xs.length)];
}

/** Avatar al azar: así, aunque nadie lo personalice, no vais todos iguales. */
export function avatarAleatorio(): Avatar {
  const sexo = aleatorio<Sexo>(['hombre', 'mujer']);
  return {
    ...aleatorio(EQUIPACIONES).colores,
    piel: aleatorio(TONOS_PIEL),
    sexo,
    pelo: aleatorio<Peinado>(sexo === 'mujer' ? ['largo', 'monos', 'corto'] : ['rapado', 'corto', 'corto', 'calvo']),
    colorPelo: aleatorio(COLORES_PELO.slice(0, 6)),
    barba: sexo === 'hombre' && Math.random() < 0.35,
    cascoModelo: 'ruta',
    modelo: aleatorio<ModeloBici>(['ruta', 'aero', 'escaladora']),
    ruedas: aleatorio<TipoRuedas>(['bajo', 'medio', 'alto']),
    marca: aleatorio(MARCAS).id,
  };
}

export function cargarPerfil(): Perfil {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
    const avatar = g ? normalizarAvatar(g.avatar) : null;
    if (avatar) {
      const peso = Number(g.pesoKg);
      const ftp = Number(g.ftp);
      return { avatar, pesoKg: peso >= 30 && peso <= 200 ? peso : 75, ftp: ftp >= 50 && ftp <= 600 ? ftp : 200 };
    }
  } catch {
    // sin almacenamiento: se genera uno nuevo
  }
  const nuevo: Perfil = { avatar: avatarAleatorio(), pesoKg: 75, ftp: 200 };
  guardarPerfil(nuevo);
  return nuevo;
}

export function guardarPerfil(p: Perfil) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(p));
  } catch {
    // no es grave
  }
}


// ---------------------------------------------------------------------------
// Calidad gráfica
// ---------------------------------------------------------------------------

export type Calidad = 'alta' | 'media';
const CLAVE_CALIDAD = 'rodillos.calidad';

/** iPhone o iPad (el iPad moderno se presenta como Mac con pantalla táctil). */
export function esDispositivoIos() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/** En iPad/iPhone se empieza en calidad media para que vaya fluido. */
export function cargarCalidad(): Calidad {
  try {
    const c = localStorage.getItem(CLAVE_CALIDAD);
    if (c === 'alta' || c === 'media') return c;
  } catch {
    // sin almacenamiento
  }
  return esDispositivoIos() ? 'media' : 'alta';
}

export function guardarCalidad(c: Calidad) {
  try {
    localStorage.setItem(CLAVE_CALIDAD, c);
  } catch {
    // no es grave
  }
}

// ---------------------------------------------------------------------------
// Paso entre el avatar de la web (el que guarda el perfil y viaja a la salida en grupo) y el de los gráficos
// nuevos. Los cascos que los clásicos no tienen van en `cascoNuevo`; en `cascoModelo` queda uno que los clásicos
// sí saben dibujar.
// ---------------------------------------------------------------------------
type AvatarWeb = Omit<Avatar, 'cascoModelo'> & { cascoModelo: Exclude<Casco, 'aeroRuta'>; cascoNuevo?: 'aeroRuta' };
export function deLaWeb(a: AvatarWeb): Avatar {
  const { cascoNuevo, ...resto } = a;
  return { ...resto, cascoModelo: cascoNuevo ?? a.cascoModelo };
}
export function aLaWeb(a: Avatar): AvatarWeb {
  return a.cascoModelo === 'aeroRuta' ? { ...a, cascoModelo: 'ruta', cascoNuevo: 'aeroRuta' } : { ...a, cascoModelo: a.cascoModelo };
}
