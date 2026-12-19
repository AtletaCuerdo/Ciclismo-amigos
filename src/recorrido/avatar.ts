/**
 * Personalización del ciclista (datos puros, sin Three.js).
 * El avatar se comparte con los demás en la salida en grupo; el peso no
 * (solo se usa para calcular la velocidad virtual).
 */
import { normalizarAtuendo, type Atuendo } from './ropaCorrer';
import { normalizarDespensa, type Despensa } from '../entrenamiento/ridecoins';

export type ModeloBici = 'ruta' | 'aero' | 'escaladora' | 'cabra';
export type TipoRuedas = 'bajo' | 'medio' | 'alto' | 'lenticular';
export type Sexo = 'hombre' | 'mujer';
export type Peinado = 'calvo' | 'rapado' | 'corto' | 'largo' | 'monos';
export type Casco = 'ruta' | 'aero' | 'clasico' | 'gorra';

export interface Avatar {
  /**
   * Solo los gráficos nuevos (src/mundo3d): personaje especial, equipación dibujada y cascos que los clásicos
   * no tienen. Los gráficos clásicos no los leen; no se envían a la salida en grupo hasta que las reglas de
   * Firebase los admitan (ver escribirAvatar en useSalida.ts).
   */
  especie?: 'beluga' | 'ogro';
  equipacion?: string;
  cascoNuevo?: 'aeroRuta';
  /** Ropa y zapatillas de correr (ropaCorrer.ts); sin él, lo básico con los colores del maillot. */
  atuendo?: Atuendo;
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
  { id: 'aero', nombre: 'Aero (contrarreloj)' },
  { id: 'clasico', nombre: 'Clásico con visera' },
  { id: 'gorra', nombre: 'Gorra retro' },
];

export const COLORES_PELO = ['#1b1512', '#3b2a1e', '#6b4a2e', '#a0703f', '#d6b36a', '#b5502a', '#9a9a9a', '#e9e6df'];

export interface Perfil {
  avatar: Avatar;
  pesoKg: number;
  /** Umbral de potencia funcional (W): base de los entrenamientos en ERG. */
  ftp: number;
  /** Edad y sexo: solo para calcular las calorías por pulso. */
  edad?: number;
  sexo?: 'hombre' | 'mujer';
  /** Frecuencia cardiaca máxima (ppm), para las zonas de pulso. Sin ella se estima con la edad. */
  fcMax?: number;
  /** RideCoins gastados y nutrición comprada y tomada (ver ridecoins.ts). */
  despensa?: Despensa;
  /**
   * Permiso de TriCoach Entrenos para leer tus sesiones de rodillo (ver tricoach.ts). Va con la
   * cuenta para que «Tu semana con TriCoach» salga en todos tus aparatos tras conectar en uno.
   */
  tricoach?: string;
  /** Nombre con el que te ven tus amigos (el de «Poner nombre»). Va con la cuenta para que salga igual en todos tus aparatos. */
  apodo?: string;
  /** Cuándo se cambió el apodo: entre dos aparatos gana el cambio más reciente, aunque el resto del perfil sea más viejo. */
  apodoT?: number;
}

/** El apodo más reciente entre dos perfiles (el de aquí y el de la nube). */
export function apodoMasNuevo(a: { apodo?: unknown; apodoT?: unknown } | undefined, b: { apodo?: unknown; apodoT?: unknown } | undefined): Pick<Perfil, 'apodo' | 'apodoT'> {
  const ok = (x: typeof a) => (x && typeof x.apodo === 'string' && x.apodo.trim() ? { apodo: x.apodo.trim().slice(0, 30), apodoT: Number(x.apodoT) || 0 } : null);
  const A = ok(a);
  const B = ok(b);
  if (!A) return B ?? {};
  if (!B) return A;
  return B.apodoT > A.apodoT ? B : A;
}

/** Token de TriCoach válido (64 letras hexadecimales) o nada. */
export const tokenTricoachValido = (t: unknown) => (typeof t === 'string' && /^[a-f0-9]{64}$/.test(t) ? t : undefined);

/** Edad, sexo y FC máxima válidos de un perfil guardado (lo demás se descarta). */
export function edadSexo(g: { edad?: unknown; sexo?: unknown; fcMax?: unknown }): Pick<Perfil, 'edad' | 'sexo' | 'fcMax'> {
  const edad = Number(g.edad);
  const fc = Number(g.fcMax);
  return {
    ...(edad >= 10 && edad <= 100 ? { edad: Math.round(edad) } : {}),
    ...(g.sexo === 'hombre' || g.sexo === 'mujer' ? { sexo: g.sexo } : {}),
    ...(fc >= 120 && fc <= 230 ? { fcMax: Math.round(fc) } : {}),
  };
}

/** FC máxima: la del perfil o, si no está, la estimada por la edad (Tanaka: 208 − 0,7 × edad). */
export const fcMaxima = (p: Pick<Perfil, 'edad' | 'fcMax'>) => p.fcMax ?? (p.edad ? Math.round(208 - 0.7 * p.edad) : 190);

/**
 * Color del pulso por zonas (% de la FC máxima): azul, verde, amarillo, naranja, rojo y, casi al
 * máximo, morado.
 */
export function colorPulso(ppm: number, fcMax: number) {
  const pct = ppm / fcMax;
  if (pct < 0.6) return '#60a5fa'; // Z1 muy suave
  if (pct < 0.7) return '#4ade80'; // Z2 resistencia
  if (pct < 0.8) return '#facc15'; // Z3 tempo
  if (pct < 0.9) return '#fb923c'; // Z4 umbral
  if (pct < 0.97) return '#ef4444'; // Z5 máximo
  return '#c026d3'; // al límite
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
    ...(o.especie === 'beluga' || o.especie === 'ogro' ? { especie: o.especie } : {}),
    ...(typeof o.equipacion === 'string' && /^[a-zA-Z0-9]{1,30}$/.test(o.equipacion) ? { equipacion: o.equipacion } : {}),
    ...(o.cascoNuevo === 'aeroRuta' ? { cascoNuevo: 'aeroRuta' as const } : {}),
    ...(normalizarAtuendo(o.atuendo) ? { atuendo: normalizarAtuendo(o.atuendo) } : {}),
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
      return {
        avatar,
        pesoKg: peso >= 30 && peso <= 200 ? peso : 75,
        ftp: ftp >= 50 && ftp <= 600 ? ftp : 200,
        ...edadSexo(g),
        ...(g.despensa ? { despensa: normalizarDespensa(g.despensa) } : {}),
        ...(tokenTricoachValido(g.tricoach) ? { tricoach: g.tricoach } : {}),
        // Apodo; si aún no estaba en el perfil, el que se puso en este aparato (antes solo se guardaba aquí)
        ...apodoMasNuevo(g, { apodo: localStorage.getItem('rodillos.nombreCiclista') ?? '', apodoT: 0 }),
      };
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

/** Cherk, el ogro (cuarto avatar): su nombre y su piel verde, que se guarda en el avatar. */
export const NOMBRE_OGRO = 'Cherk';
export const PIEL_OGRO = '#9dbb4a';
