/**
 * Pantalla del recorrido virtual: escena 3D a pantalla completa con el
 * marcador (HUD) y el perfil de la vuelta. Se carga de forma diferida.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Ayuda } from './Ayuda';
import { colorPulso, guardarCalidad, type Avatar, type Calidad } from '../recorrido/avatar';
import { EscenaRecorrido, type DatosYo, type OtroCiclista, type VistaCamara } from '../recorrido/escena';
import type { Graficos } from '../recorrido/graficos';

/** Lo que el recorrido le pide a la escena 3D: lo cumplen la clásica y la de los gráficos nuevos. */
type Escena3D = Pick<
  EscenaRecorrido,
  'girarEnCruce' | 'irAlArcen' | 'actualizarOtros' | 'ponerMiDorsal' | 'miComer' | 'ponerMiEmoji' | 'cambiarMiAvatar' | 'destruir' | 'vistaCamara' | 'onContextoPerdido'
>;
import {
  ALTITUD_MAX,
  ALTITUD_MIN,
  DESNIVEL_VUELTA_M,
  LONGITUD_VUELTA_M,
  SUBIDAS,
  altitud,
  enVuelta,
  infoSubidas,
  pendiente,
} from '../recorrido/perfil';
import { HORQUILLAS, type Entrenamiento, type Tramo } from '../entrenamientos/tipos';
import { SelectorEntreno } from './SelectorEntreno';
import { CIRCUITOS, CRUCE_CAMBIO_M, circuitoPorId, desnivelDe, longitudDe } from '../recorrido/circuitos';
import { PanelSegmentos } from './PanelSegmentos';
import type { ResultadoSegmento } from '../App';
import { textoTiempo, type TramoActivo } from '../recorrido/segmentos';
import { miRecord } from '../recorrido/records';
import { VATIOS_BOTS } from '../recorrido/bots';
import { ChatGrupo } from './ChatGrupo';
import { PanelVoz } from './PanelVoz';
import { AvisoParada, DentroParada, type PropsParada } from './PanelParada';
import { MenuRadio, type PropsRadio } from './MenuRadio';
import type { EstadoVoz } from '../multijugador/voz';
import { EMOJIS } from '../multijugador/useSalida';
import type { Mensaje } from '../multijugador/useSalida';
import { GraficaEntrenamiento, colorZona } from './GraficaEntrenamiento';
import { formatearTiempo } from './Metrica';
import { ritmo } from '../entrenamiento/tipos';
import { mantenerPantallaEncendida } from '../pantallaEncendida';
import { TarjetaConexion, type InfoConexion } from './TarjetaConexion';
import { conNivel } from '../entrenamiento/nivelPublico';
import type { Nutricion } from '../entrenamiento/ridecoins';
import { ESCENAS, type EscenaFinal } from './EscenaFinal';
import { Moneda } from './Moneda';
import { hayVentanaFlotante, useVentanaFlotante, VentanaFlotante, type DatosFlotante } from './VentanaFlotante';

export interface DatosHud extends DatosYo {
  potencia?: number;
  potenciaEstimada: boolean;
  pulso?: number;
  hayCadencia: boolean;
  /** Ahorro de aire por ir a rueda (0 … 0,3). */
  rebufo: number;
  /** Tiempo acumulado a rueda en esta sesión (s). */
  segundosRueda: number;
}

interface Props {
  avatar: Avatar;
  /** Corriendo en la cinta: ritmo en vez de vatios y sin lo que es solo de bici. */
  corre?: boolean;
  calidad: Calidad;
  /** Gráficos clásicos o nuevos (Taller 3D); si los nuevos fallan, se pasa solo a los clásicos. */
  graficos?: Graficos;
  leerYo: () => DatosHud;
  otros: OtroCiclista[];
  grabacion: {
    corriendo: boolean;
    hayDatos: boolean;
    segundos: number;
    distanciaM: number;
    desnivelM: number;
    potenciaMedia?: number;
    velocidadMedia?: number;
    cadenciaMedia?: number;
    pulsoMedio?: number;
    kilojulios: number;
    kcal: number;
    iniciar: () => void;
    pausar: () => void;
  };
  enSalida: boolean;
  /** Segmentos cronometrados: tramos en marcha y resultado del último. */
  segmentos: {
    activos: TramoActivo[];
    resultado: ResultadoSegmento | null;
    onCerrarResultado: () => void;
    enGrupo: boolean;
  };
  /** Bots a vatios fijos: los que hay y cómo añadir o quitar. */
  bots: {
    lista: {
      id: string;
      vatios: number;
      grupeta: boolean;
      acompanantes?: 'rebufo' | 'compania';
      triatlon?: boolean;
      /** Estrella invitada: el texto con el que sale en la lista. */
      estrella?: string;
    }[];
    onAnadir: (vatios: number) => void;
    /** Pone 3 acompañantes que ruedan contigo a tus vatios (con o sin rebufo). */
    onAcompanantes: (rebufo: boolean) => void;
    /** Pone el grupo de triatlón 15 m por delante a esos vatios (o le cambia los vatios si ya está). */
    onTriatlon: (vatios: number) => void;
    onVatiosTriatlon: (vatios: number) => void;
    /** Vatios con los que se rellena la casilla la primera vez (80 % del FTP). */
    vatiosTriatlonSugeridos: number;
    onAnadirGrupeta: (vatios: number) => void;
    ritmosGrupeta: { nombre: string; vatios: number }[];
    onQuitar: (id?: string) => void;
    /** Pogačar y Sanders: un toque los pone y otro los quita. */
    estrellas: { id: 'pogacar' | 'sanders'; boton: string; puesta: boolean }[];
    onEstrella: (id: 'pogacar' | 'sanders') => void;
    /** Voy con alguien (su entreno, «siempre juntos» o su quedada): los bots los pone él (su nombre). */
    bloqueados?: string | null;
  };
  /** Fantasma de mi mejor vuelta (botón para activarlo). */
  fantasma: {
    disponible: boolean;
    activo: boolean;
    onAlternar: () => void;
    /** ms respecto al fantasma (positivo: voy por detrás). */
    diferencia: number | null;
    /** Activado pero esperando a que empiece una vuelta nueva. */
    esperando: boolean;
  };
  /** FTP del ciclista: colorea los vatios según la zona. */
  ftp: number;
  entrandoSalida: boolean;
  errorSalida: string | null;
  /** Unirse a la salida en grupo sin salir del recorrido. */
  onUnirseSalida: () => void;
  /** Ponerse en el punto `s` del circuito (junto a un amigo). */
  onJuntoA: (s: number) => void;
  /** Circuito actual y el siguiente (se cambia al cruzar la meta). */
  /** `alMomento`: aún no se ha grabado nada, así que el circuito cambia ya (no al cruzar la meta). */
  circuito: { actual: string; siguiente: string | null; onElegir: (id: string | null) => void; alMomento: boolean };
  /**
   * Cruce que viene (a menos de 600 m): a qué circuito se va por cada lado (null si por ahí no hay
   * salida), lo elegido y cómo elegir (null = seguir recto).
   */
  cruce: {
    metros: number;
    izquierda: string | null;
    derecha: string | null;
    eleccion: 'izquierda' | 'derecha' | null;
    onElegir: (lado: 'izquierda' | 'derecha' | null) => void;
  } | null;
  /**
   * Quedada (hay alguien más en el circuito): quién es el anfitrión, el modo, los suministros y, si soy
   * el anfitrión, sus mandos. null si ruedo solo.
   */
  quedada?: {
    anfitrion: string;
    soyAnfitrion: boolean;
    modo: 'juntos' | 'libre';
    suministros: boolean;
    onLibre: () => void;
    onReagrupar: () => void;
    onSuministros: (si: boolean) => void;
    /** Los demás de la quedada (para pasarles el mando). */
    otros: { uid: string; nombre: string }[];
    onPasarMando: (uid: string, nombre: string) => void;
  } | null;
  /** Aviso grande para todos cuando el anfitrión cambia algo (carrera libre, reagrupar, suministros). */
  avisoQuedada?: string | null;
  /** Rodando 30 s seguidos sin datos de potencia: el rodillo o el potenciómetro no están mandando nada. */
  sinVatios?: boolean;
  /** Velódromo: vueltas dadas dentro y cuántas faltan para que se abra la salida (0: abierta). */
  velodromo?: { hechas: number; faltan: number } | null;
  /** FC máxima (para el color del pulso por zonas). */
  fcMax: number;
  /** Giro en un cruce ya elegido: punto del cruce (m), lado y nombre del circuito al que se va. */
  giro: { s: number; lado: 1 | -1; destino: string } | null;
  /** Se llega girando desde un cruce: la escena aparece con un fundido desde negro. */
  llegadaCruce: string | null;
  /** «Siempre juntos»: con quién voy, quién marca el ritmo y cómo soltarme (null si no voy pegado). */
  juntos: { companeros: string[]; marcaRitmo: string | null; esperando: boolean; onSoltar: () => void } | null;
  /** «🏋️ Su entreno»: hago el entreno de un amigo, enganchado al suyo (null si no). */
  suEntreno?: { nombre: string; cargado: boolean; onSoltar: () => void } | null;
  /** Mi nombre (para el dorsal). */
  miNombre?: string;
  /** Emojis rápidos (solo en la salida): el mío, si lo acabo de lanzar, y cómo lanzar uno. */
  emojis: { mio: string | null; onEnviar: (e: string) => void } | null;
  /** Sitios para parar (gasolinera, cafetería, bar, fisio): aviso, arcén y menú. */
  parada?: PropsParada;
  /** 📻 Radio por estilos y DJ automático. */
  radio?: PropsRadio;
  /** 🎙️ Voz con los amigos de la salida (micro abierto). */
  voz?: {
    estado: EstadoVoz;
    disponible: boolean;
    bloqueado?: boolean;
    onEncender: () => void;
    onApagar: () => void;
    onSilenciar: (mudo: boolean) => void;
  };
  /** Chat del grupo (solo en la salida). */
  chat: {
    mensajes: Mensaje[];
    miUid: string | null;
    rechazado: boolean;
    onEnviar: (texto: string) => Promise<boolean>;
    onEnviarAudio: (audio: string, dur: number) => Promise<boolean>;
  } | null;
  rodilloControlado: boolean;
  /** Modo demostración: deslizador de vatios simulados (null si no está activo). */
  demo: { vatios: number; onCambiar: (w: number) => void } | null;
  /** Rodillo, banda, etc.: conectar o reconectar sin salir del recorrido. */
  sensores: {
    lista: { fuente: string; titulo: string; detalle: string; info: InfoConexion; recordado: string | null }[];
    deshabilitado: boolean;
    onConectar: (fuente: string, recordado: boolean) => void;
    onDesconectar: (fuente: string) => void;
  };
  /** Cambios virtuales: marcha actual (1-24). `activa`: false si el ERG de un entrenamiento manda. */
  marcha: { n: number; total: number; onCambiar: (delta: number) => void; activa: boolean } | null;
  /** Elite Novo Force: posición de la palanca del manillar (1-8), para cambiarla en directo. */
  palanca: { posicion: number; onCambiar: (n: number) => void } | null;
  /** Entrenamiento guiado en curso (null al rodar libre). */
  entreno: {
    entreno: { nombre: string };
    tramos: Tramo[];
    total: number;
    segundos: number;
    objetivoW?: number;
    ftp: number;
    erg: boolean;
    /** Intensidad del entreno (% de los vatios programados): se sube o baja sobre la marcha. */
    intensidad: number;
    /** Sube o baja la intensidad (en puntos de %). */
    onIntensidad: (delta: number) => void;
    /** Segundos de calentamiento al principio (0 si no tiene) y cómo saltárselo. */
    calentamientoS: number;
    onSaltarCalentamiento: () => void;
    /** Pasa al bloque siguiente (sin cambiar el entreno). */
    onSaltarBloque: () => void;
    /** Vuelve al principio del bloque anterior (repetir una serie). */
    onBloqueAtras: () => void;
    /** Horquilla (W, 0 = no) de las partes duras y cómo cambiarla. */
    horquilla: number;
    onHorquilla: (w: number) => void;
    /** Vatios y pulso de cada segundo del entreno, para dibujarlos sobre la gráfica. */
    traza: { t: number; w?: number; hr?: number }[];
    fcMax: number;
  } | null;
  /** Todos los entrenamientos (para elegir otro sin salir del recorrido). */
  entrenamientos: Entrenamiento[];
  /** Empieza otro entrenamiento en la misma sesión (se guarda todo como una sola actividad). */
  onOtroEntreno: (e: Entrenamiento) => void;
  /** Deja el entrenamiento y sigue rodando libre. */
  onSeguirLibre: () => void;
  /** Termina y guarda; con escena, el resumen sale sobre esa animación. */
  onTerminar: (escena: EscenaFinal | null) => void;
  onSalir: () => void;
  /** Nutrición (RideCoins): lo que llevas, el efecto en curso y tomar una. */
  nutricion: {
    despensa: { n: Nutricion; quedan: number }[];
    efecto: { n: Nutricion; restanteS: number } | null;
    /** Por qué no se puede tomar ahora (pegado al grupo, quedada sin suministros) o null. */
    bloqueada: string | null;
    /** Cuándo se tomó la última (ms), para que el ciclista haga el gesto. */
    tomadaEn: number | null;
    onTomar: (n: Nutricion) => void;
  };
}

const pct = (x: number) => `${(x * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`;
const mmss = (s: number) => `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
/** Duración de un bloque: «5′» si son minutos justos, si no «4:30». */
const durBloque = (s: number) => (s % 60 === 0 ? `${s / 60}′` : mmss(s));

/**
 * Panel plegado o desplegado (entreno, grupo). En el móvil empieza plegado; en iPad y ordenador,
 * desplegado. Cada aparato recuerda lo que eligió (`rodillos.plegado.{clave}`).
 */
function usePlegado(clave: string): [boolean, () => void] {
  const [plegado, setPlegado] = useState(() => {
    try {
      const g = localStorage.getItem(`rodillos.plegado.${clave}`);
      if (g !== null) return g === '1';
    } catch {
      // sin almacenamiento
    }
    return typeof matchMedia !== 'undefined' && matchMedia('(max-width: 760px), (max-height: 520px)').matches;
  });
  const alternar = () =>
    setPlegado((p) => {
      try {
        localStorage.setItem(`rodillos.plegado.${clave}`, p ? '0' : '1');
      } catch {
        // sin almacenamiento
      }
      return !p;
    });
  return [plegado, alternar];
}

/** Panel del entrenamiento guiado: objetivo, tiempo del tramo, siguiente tramo y gráfica. */
function PanelEntreno({
  e,
  potencia,
  onCambiar,
  onLibre,
}: {
  e: NonNullable<Props['entreno']>;
  potencia?: number;
  onCambiar: () => void;
  onLibre: () => void;
}) {
  const t = e.segundos;
  // La gráfica se amplía al tocarla (para ver bien el pulso de las últimas series)
  const [grande, setGrande] = useState(false);
  const [plegado, alternarPlegado] = usePlegado('entreno');
  const i = e.tramos.findIndex((x) => t >= x.inicio && t < x.inicio + x.duracion);
  const actual = e.tramos[i];
  const siguiente = i >= 0 ? e.tramos[i + 1] : undefined;
  const w = (pct: number) => Math.round((pct * e.ftp * e.intensidad) / 10000);
  const acabado = t >= e.total;
  // Cumplimiento: verde si vas a ±5 % del objetivo, amarillo ±12 %, rojo fuera
  let clase = '';
  if (e.objetivoW && potencia !== undefined && !actual?.libre) {
    const d = Math.abs(potencia - e.objetivoW) / e.objetivoW;
    clase = d <= 0.05 ? 'bien' : d <= 0.12 ? 'regular' : 'mal';
  }
  // Plegado: una sola línea con lo de ahora y lo que viene («240 W · en 1:45 → 5′ a 170 W»)
  if (plegado)
    return (
      <div className="hud hud-entreno plegado">
        <button className="boton-plegar" onClick={alternarPlegado} aria-expanded={false} title="Ver el entreno completo">
          ▸
        </button>
        {acabado ? (
          <span className="hud-entreno-linea">¡Entrenamiento completado!</span>
        ) : actual ? (
          <span className="hud-entreno-linea">
            <strong className={`hud-objetivo-mini ${clase}`}>{actual.libre ? '¡a tope!' : `${e.objetivoW ?? '--'} W`}</strong>
            {siguiente ? (
              <>
                {' '}
                · en {mmss(actual.inicio + actual.duracion - t)} → {durBloque(siguiente.duracion)} a {w(siguiente.desde)}
                {siguiente.desde !== siguiente.hasta ? `→${w(siguiente.hasta)}` : ''} W
              </>
            ) : (
              <> · último tramo: {mmss(actual.inicio + actual.duracion - t)}</>
            )}
          </span>
        ) : null}
      </div>
    );
  return (
    <div className="hud hud-entreno">
      <div className="hud-entreno-cabecera">
        <button className="boton-plegar" onClick={alternarPlegado} aria-expanded title="Plegar el entreno (solo una línea)">
          ▾
        </button>
        <strong>{e.entreno.nombre}</strong>
        <span>
          {mmss(Math.min(t, e.total))} / {mmss(e.total)}
          {actual?.libre ? ' · ¡a tope! (sin ERG)' : e.erg ? ' · ERG' : ' · sigue el objetivo'}
        </span>
        {t < e.calentamientoS && (
          <button
            className="saltar-calentamiento"
            onClick={e.onSaltarCalentamiento}
            title="Ir directo a la parte principal del entreno"
          >
            ⏭ Saltar calentamiento
          </button>
        )}
      </div>
      {acabado ? (
        <div className="hud-entreno-fin">¡Entrenamiento completado!</div>
      ) : (
        actual && (
          <div className="hud-entreno-datos">
            <div className={`hud-objetivo ${clase}`}>
              <span className="hud-valor">
                {e.objetivoW ?? '--'}
                <small> W</small>
              </span>
              <span className="hud-etiqueta">
                {actual.libre
                  ? 'orientativo: da todo'
                  : actual.horquilla
                    ? `〰️ media ${w(actual.desde)} W (±${actual.horquilla})`
                    : `objetivo${actual.desde !== actual.hasta ? ' (rampa)' : ''}`}
              </span>
            </div>
            <div>
              <span className="hud-valor">{mmss(actual.inicio + actual.duracion - t)}</span>
              <span className="hud-etiqueta">queda del tramo</span>
            </div>
            <div className="hud-siguiente">
              {siguiente ? (
                <>
                  <span className="hud-etiqueta">siguiente</span>
                  <span>
                    {mmss(siguiente.duracion)} a {w(siguiente.desde)}
                    {siguiente.desde !== siguiente.hasta ? `→${w(siguiente.hasta)}` : ''} W
                  </span>
                </>
              ) : (
                <span className="hud-etiqueta">último tramo</span>
              )}
            </div>
          </div>
        )
      )}
      <button
        className={`hud-grafica ${grande ? 'grande' : ''}`}
        onClick={() => setGrande((g) => !g)}
        title={grande ? 'Hacer la gráfica pequeña' : 'Ampliar la gráfica (vatios y pulso)'}
      >
        <GraficaEntrenamiento
          tramos={e.tramos}
          progreso={t}
          alto={grande ? 120 : 42}
          className="en-hud"
          traza={e.traza}
          ftp={undefined}
          ftpTraza={(e.ftp * e.intensidad) / 100}
          fcMax={e.fcMax}
        />
        {e.traza.some((p) => p.hr) && (
          <span className="hud-grafica-leyenda">
            <i className="w" /> vatios <i className="hr" /> pulso
          </span>
        )}
      </button>
      {!acabado && (
        <div className="hud-entreno-mandos">
          <div className="hud-intensidad" title="Sube o baja todos los vatios del entreno sin cancelarlo">
            <button onClick={() => e.onIntensidad(-5)} disabled={e.intensidad <= 50} aria-label="Bajar intensidad">
              −
            </button>
            <span className={e.intensidad !== 100 ? 'cambiada' : ''}>{e.intensidad} %</span>
            <button onClick={() => e.onIntensidad(5)} disabled={e.intensidad >= 150} aria-label="Subir intensidad">
              +
            </button>
          </div>
          <button className="hud-entreno-boton" onClick={e.onBloqueAtras} title="Volver al principio del bloque anterior (repetir una serie)">
            ⏮ Bloque atrás
          </button>
          <button className="hud-entreno-boton" onClick={e.onSaltarBloque} title="Pasar al bloque siguiente">
            ⏭ Saltar bloque
          </button>
          <label
            className="hud-entreno-boton hud-horquilla"
            title="Las partes duras (desde tempo, de 1′ o más) suben y bajan como en la calle; la media de cada bloque se mantiene"
          >
            〰️
            <select value={e.horquilla} onChange={(ev) => e.onHorquilla(Number(ev.target.value))} aria-label="Horquilla">
              <option value={0}>Sin horquilla</option>
              {HORQUILLAS.map((h) => (
                <option key={h} value={h}>
                  Horquilla ±{h} W
                </option>
              ))}
            </select>
          </label>
          <button className="hud-entreno-boton" onClick={onCambiar}>
            🔁 Cambiar
          </button>
          <button className="hud-entreno-boton" onClick={onLibre}>
            🚴 Libre
          </button>
        </div>
      )}
    </div>
  );
}

const ANCHO_PERFIL = 1000;
const ALTO_PERFIL = 110;

const xPerfil = (s: number) => (enVuelta(s) / LONGITUD_VUELTA_M) * ANCHO_PERFIL;
const yPerfil = (h: number) =>
  ALTO_PERFIL - 8 - ((h - ALTITUD_MIN) / (ALTITUD_MAX - ALTITUD_MIN)) * (ALTO_PERFIL - 30);

const CLAVE_PERFIL = 'rodillos.perfilVuelta';
const CLAVE_VISTA = 'rodillos.vistaCamara';
const VISTAS: { id: VistaCamara; nombre: string }[] = [
  { id: 'trasera', nombre: 'Detrás' },
  { id: 'lateral', nombre: 'Lado' },
  { id: 'cenital', nombre: 'Arriba' },
];

const km = (m: number, dec = 1) => (m / 1000).toFixed(dec).replace('.', ',');

export default function VistaRecorrido({
  fcMax,
  giro,
  llegadaCruce,
  juntos,
  suEntreno,
  cruce,
  quedada,
  avisoQuedada,
  sinVatios,
  velodromo,
  avatar,
  calidad,
  graficos = 'clasicos',
  leerYo,
  otros,
  grabacion,
  enSalida,
  segmentos,
  fantasma,
  bots,
  ftp,
  entrandoSalida,
  errorSalida,
  onUnirseSalida,
  onJuntoA,
  chat,
  emojis,
  voz,
  radio,
  parada,
  miNombre,
  circuito,
  rodilloControlado,
  demo,
  corre = false,
  sensores,
  marcha,
  palanca,
  entreno,
  entrenamientos,
  onOtroEntreno,
  onSeguirLibre,
  onTerminar,
  onSalir,
  nutricion,
}: Props) {
  const [menuNutricion, setMenuNutricion] = useState(false);
  const [masAbierto, setMasAbierto] = useState(false);
  const flotante = useVentanaFlotante();
  // Cruce: una vez elegido, el aviso grande se quita (si se gira, queda solo la cuenta atrás)
  const [cruceDecidido, setCruceDecidido] = useState(false);
  const hayCruce = !!cruce;
  useEffect(() => {
    if (!hayCruce) setCruceDecidido(false);
  }, [hayCruce]);
  // Al terminar: finalizar sin más o con las estadísticas sobre una escena
  const [finalizando, setFinalizando] = useState<null | 'elegir' | 'escena'>(null);
  const llevaNutricion = nutricion.despensa.some((x) => x.quedan > 0);
  // Elegir entrenamiento sin salir: al acabar uno o mientras se rueda libre
  const [eligiendo, setEligiendo] = useState(false);
  const [menuBots, setMenuBots] = useState(false);
  const [vatiosTri, setVatiosTri] = useState(String(bots.vatiosTriatlonSugeridos));
  const hayTriatlon = bots.lista.some((b) => b.triatlon);
  const anclaBotsRef = useRef<HTMLDivElement>(null);
  // El menú de bots se cierra al tocar fuera de él (en la carretera, el marcador…)
  useEffect(() => {
    if (!menuBots) return;
    const fuera = (e: PointerEvent) => {
      if (!anclaBotsRef.current?.contains(e.target as Node)) setMenuBots(false);
    };
    document.addEventListener('pointerdown', fuera);
    return () => document.removeEventListener('pointerdown', fuera);
  }, [menuBots]);
  const acabado = entreno !== null && entreno.segundos >= entreno.total;
  const contenedor = useRef<HTMLDivElement>(null);
  const escena = useRef<Escena3D | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const leerRef = useRef(leerYo);
  leerRef.current = leerYo;
  const avatarRef = useRef(avatar);
  avatarRef.current = avatar;
  // Si el sistema corta el 3D por falta de memoria, se vuelve a crear la escena en calidad media
  const [reinicios, setReinicios] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const calidadActual: Calidad = reinicios > 0 ? 'media' : calidad;
  // Si los gráficos nuevos no se pueden preparar en este dispositivo, se sigue con los clásicos
  const [nuevosFallan, setNuevosFallan] = useState(false);
  const nuevos = graficos === 'nuevos' && !nuevosFallan;

  // Crear la escena (generar el mundo tarda un momento); se recrea tras perder el 3D
  useEffect(() => {
    setCargando(true);
    let vivo = true;
    const id = setTimeout(async () => {
      try {
        let e: Escena3D;
        if (nuevos) {
          // Los gráficos nuevos van en su propio trozo de código: solo se descargan si se usan
          const { EscenaNueva } = await import('../mundo3d/escena');
          if (!vivo) return;
          const n = new EscenaNueva(contenedor.current!, avatarRef.current, () => leerRef.current(), calidadActual);
          n.onFallo = () => setNuevosFallan(true);
          e = n;
        } else e = new EscenaRecorrido(contenedor.current!, avatarRef.current, () => leerRef.current(), calidadActual);
        e.onContextoPerdido = () => {
          if (reinicios >= 3) {
            setError('el dispositivo se ha quedado sin memoria gráfica varias veces. Cierra otras pestañas o apps y vuelve a entrar.');
            return;
          }
          // A partir de ahora, calidad media en este dispositivo (se puede volver a cambiar en Ajustes)
          guardarCalidad('media');
          setAviso('El iPad se quedó sin memoria gráfica y el recorrido se ha reiniciado en calidad media. A partir de ahora se usará la calidad media en este dispositivo.');
          setReinicios((n) => n + 1);
        };
        e.vistaCamara = vistaRef.current;
        escena.current = e;
        // Solo en desarrollo: para inspeccionar la escena desde la consola
        if (import.meta.env.DEV) Object.assign(window, { __escena: e });
      } catch (e) {
        if (!vivo) return;
        if (nuevos) {
          console.warn('No se pudieron usar los gráficos nuevos: se pasa a los clásicos', e);
          setNuevosFallan(true);
          return;
        }
        // Suele pasar si el sistema aún no ha liberado el 3D anterior: se reintenta un poco después
        console.warn('No se pudo crear la escena', e);
        if (reinicios < 3) {
          setReinicios((n) => n + 1);
          return;
        }
        setError('el navegador no deja usar el 3D ahora mismo. Cierra otras pestañas o apps y vuelve a entrar.');
      }
      setCargando(false);
    }, reinicios > 0 ? 1500 : 50); // tras un corte, dar tiempo a que se libere la memoria
    return () => {
      vivo = false;
      clearTimeout(id);
      escena.current?.destruir();
      escena.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reinicios, nuevos]);

  // El aviso de reinicio desaparece solo
  useEffect(() => {
    if (!aviso) return;
    const id = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(id);
  }, [aviso]);

  useEffect(() => escena.current?.cambiarMiAvatar(avatar), [avatar]);
  useEffect(() => escena.current?.actualizarOtros(otros), [otros, cargando]);
  useEffect(() => escena.current?.ponerMiEmoji(emojis?.mio ?? null), [emojis?.mio, cargando]);
  // Giro en el cruce: el ciclista sale en curva por el ramal y, al final, fundido a negro
  useEffect(() => escena.current?.girarEnCruce(giro ? giro.s : null, giro?.lado ?? 1), [giro?.s, giro?.lado, cargando]);
  const fundiendo = !!giro && leerYo().distancia >= giro.s + CRUCE_CAMBIO_M - 9;
  // Al llegar desde un cruce, la escena nueva aparece desde negro en cuanto está lista
  const [velo, setVelo] = useState(!!llegadaCruce);
  useEffect(() => {
    if (!velo || cargando) return;
    const id = setTimeout(() => setVelo(false), 200);
    return () => clearTimeout(id);
  }, [velo, cargando]);
  useEffect(() => {
    if (nutricion.tomadaEn && Date.now() - nutricion.tomadaEn < 2000) escena.current?.miComer();
  }, [nutricion.tomadaEn]);
  useEffect(() => escena.current?.ponerMiDorsal(miNombre || null), [miNombre, cargando]);
  // Parando en un sitio: mi ciclista se echa al arcén (y vuelve a su carril al salir)
  const arcenKm = parada?.arcenKm ?? null;
  useEffect(() => escena.current?.irAlArcen(arcenKm), [arcenKm, cargando]);
  const [menuEmojis, setMenuEmojis] = useState(false);
  /** Móvil: mandos del anfitrión de la quedada desplegados (si no, plegados tras «⚙️»). */
  const [mandosQuedada, setMandosQuedada] = useState(false);
  const [menuCircuito, setMenuCircuito] = useState(false);
  // Sin nada conectado (p. ej. al retomar una sesión tras cerrarse la web), el panel sale abierto
  const [menuSensores, setMenuSensores] = useState(
    () => !demo && !sensores.lista.some((x) => x.info.estado === 'conectado' || x.info.estado === 'reconectando'),
  );
  // El aviso del próximo circuito se puede cerrar sin anular el cambio (vuelve si se elige otro)
  const [avisoCircuitoCerrado, setAvisoCircuitoCerrado] = useState(false);
  useEffect(() => setAvisoCircuitoCerrado(false), [circuito.siguiente]);

  // Perfil de altitud de la vuelta (se calcula una vez)
  const trazoPerfil = useMemo(() => {
    const puntos: string[] = [];
    for (let i = 0; i <= 250; i++) {
      const s = (i / 250) * LONGITUD_VUELTA_M;
      puntos.push(`${((i / 250) * ANCHO_PERFIL).toFixed(1)},${yPerfil(altitud(s)).toFixed(1)}`);
    }
    return `M0,${ALTO_PERFIL} L${puntos.join(' L')} L${ANCHO_PERFIL},${ALTO_PERFIL} Z`;
  }, []);

  // Vista de la cámara (se recuerda en este navegador)
  const [vista, setVista] = useState<VistaCamara>(() => {
    try {
      const v = localStorage.getItem(CLAVE_VISTA);
      return VISTAS.some((x) => x.id === v) ? (v as VistaCamara) : 'trasera';
    } catch {
      return 'trasera';
    }
  });
  const vistaRef = useRef(vista);
  vistaRef.current = vista;
  const siguienteVista = () => {
    const v = VISTAS[(VISTAS.findIndex((x) => x.id === vista) + 1) % VISTAS.length].id;
    setVista(v);
    if (escena.current) escena.current.vistaCamara = v;
    try {
      localStorage.setItem(CLAVE_VISTA, v);
    } catch {
      // sin almacenamiento: solo dura esta sesión
    }
  };

  // Perfil pequeño en la esquina o ampliado a lo ancho (se recuerda en este navegador)
  const [perfilGrande, setPerfilGrande] = useState(() => {
    try {
      return localStorage.getItem(CLAVE_PERFIL) === 'grande';
    } catch {
      return false;
    }
  });
  const cambiarPerfil = () =>
    setPerfilGrande((g) => {
      try {
        localStorage.setItem(CLAVE_PERFIL, g ? 'pequeno' : 'grande');
      } catch {
        // sin almacenamiento: solo dura esta sesión
      }
      return !g;
    });

  const yo = leerYo();
  const pend = pendiente(yo.distancia);
  const vuelta = Math.floor(yo.distancia / LONGITUD_VUELTA_M) + 1;
  const vueltaAnterior = useRef(vuelta);
  const [cartelVuelta, setCartelVuelta] = useState<number | null>(null);
  useEffect(() => {
    if (vuelta === vueltaAnterior.current) return;
    const nueva = vuelta > vueltaAnterior.current;
    vueltaAnterior.current = vuelta;
    if (!nueva || !grabacion.corriendo) return;
    setCartelVuelta(vuelta);
    const id = setTimeout(() => setCartelVuelta(null), 3500);
    return () => clearTimeout(id);
  }, [vuelta, grabacion.corriendo]);
  const xYo = xPerfil(yo.distancia);
  const subidas = infoSubidas(yo.distancia);
  const colorPendiente = pend > 4 ? '#ff4d4f' : pend > 1.5 ? '#ffc233' : pend < -1.5 ? '#6ec1ff' : '#f2f4f8';
  // Ventana flotante (ordenador): lo esencial para rodar viendo una serie en otra ventana
  const alternarGrabacion = () => {
    if (grabacion.corriendo) grabacion.pausar();
    else {
      mantenerPantallaEncendida(); // por si el sistema la soltó (p. ej. al cambiar de app)
      grabacion.iniciar();
    }
  };
  let datosFlotante: DatosFlotante | null = null;
  if (flotante.ventana) {
    let bloque: string | null = null;
    let sig: string | null = null;
    let progreso: number | null = null;
    let cumplimiento = '';
    if (entreno) {
      const t = entreno.segundos;
      const wDe = (pct: number) => Math.round((pct * entreno.ftp * entreno.intensidad) / 10000);
      const i = entreno.tramos.findIndex((x) => t >= x.inicio && t < x.inicio + x.duracion);
      const act = entreno.tramos[i];
      if (t >= entreno.total) bloque = '¡Entrenamiento completado!';
      else if (act) {
        bloque = `${act.libre ? '¡A tope!' : `${entreno.objetivoW ?? '--'} W`} · quedan ${mmss(act.inicio + act.duracion - t)}`;
        progreso = (t - act.inicio) / act.duracion;
        const n = entreno.tramos[i + 1];
        if (n) sig = `${durBloque(n.duracion)} a ${wDe(n.desde)}${n.desde !== n.hasta ? `→${wDe(n.hasta)}` : ''} W`;
      }
      if (entreno.objetivoW && yo.potencia !== undefined && !act?.libre) {
        const d = Math.abs(yo.potencia - entreno.objetivoW) / entreno.objetivoW;
        cumplimiento = d <= 0.05 ? 'bien' : d <= 0.12 ? 'regular' : 'mal';
      }
    }
    datosFlotante = {
      potencia: yo.potencia,
      cumplimiento,
      objetivoW: entreno?.objetivoW,
      pulso: yo.pulso,
      colorPulso: yo.pulso ? colorPulso(yo.pulso, fcMax) : undefined,
      cadencia: corre || !yo.hayCadencia ? undefined : yo.cadencia,
      velocidad: yo.velocidad,
      tiempo: formatearTiempo(grabacion.segundos),
      km: (grabacion.distanciaM / 1000).toFixed(2).replace('.', ','),
      bloque,
      siguiente: sig,
      progreso,
      corriendo: grabacion.corriendo,
      sinVatios: !!sinVatios,
      onPausa: alternarGrabacion,
    };
  }

  return (
    <div className="recorrido">
      <div className="recorrido-lienzo" ref={contenedor} />

      {cargando && !velo && <div className="recorrido-cargando">Generando el recorrido…</div>}
      <div className={`fundido-cruce ${fundiendo || velo ? 'visible' : ''}`} aria-hidden={!(fundiendo || velo)}>
        {(giro || llegadaCruce) && <span>🔀 Rumbo a {giro?.destino ?? llegadaCruce}</span>}
      </div>
      {cartelVuelta !== null && (
        <div className="cartel-vuelta" key={cartelVuelta}>
          <span>Vuelta</span>
          <strong>{cartelVuelta}</strong>
        </div>
      )}
      {aviso && !cargando && <div className="recorrido-aviso recorrido-aviso-abajo">{aviso}</div>}
      {error && (
        <div className="recorrido-cargando">No se pudo iniciar el 3D en este dispositivo: {error}</div>
      )}

      {/* Capa del marcador: todos los datos van arriba; el centro queda libre para ver el recorrido */}
      <div className="hud-capa">
      <div className="hud hud-arriba">
        <div className="hud-filas">
          {/* Fila principal: lo que se mira pedaleando */}
          <div className="hud-fila">
            {corre && (
              <div className="hud-dato potencia">
                <span className="hud-valor">
                  {ritmo(yo.velocidad)}
                  <small> /km</small>
                </span>
                <span className="hud-etiqueta">{demo ? 'ritmo (simulación)' : 'ritmo'}</span>
              </div>
            )}
            {!corre && <div className="hud-dato potencia">
              <span
                className="hud-valor"
                style={yo.potencia !== undefined && ftp > 0 ? { color: colorZona((yo.potencia / ftp) * 100) } : undefined}
              >
                {yo.potencia !== undefined ? Math.round(yo.potencia) : '--'}
                <small> W</small>
              </span>
              <span className="hud-etiqueta">
                {demo ? 'vatios (simulación)' : yo.potenciaEstimada ? 'vatios (estimada)' : 'vatios'}
              </span>
            </div>}
            {yo.rebufo > 0.03 && (
              <div className="hud-rebufo" title="Vas a rueda: el aire te frena menos y el rodillo se suaviza">
                <span className="hud-rebufo-valor">🌬️ −{Math.round(yo.rebufo * 100)} %</span>
                <span className="hud-etiqueta">a rueda</span>
              </div>
            )}
            {marcha && <MarchaHud marcha={marcha} />}
            {palanca && !corre && (
              <div className="hud-palanca" title="Pon aquí la misma posición que la palanca del rodillo">
                <div className="hud-palanca-mandos">
                  <button
                    onClick={() => palanca.onCambiar(palanca.posicion - 1)}
                    disabled={palanca.posicion <= 1}
                    aria-label="Palanca más suave"
                  >
                    −
                  </button>
                  <span className="hud-palanca-valor">{palanca.posicion}</span>
                  <button
                    onClick={() => palanca.onCambiar(palanca.posicion + 1)}
                    disabled={palanca.posicion >= 8}
                    aria-label="Palanca más dura"
                  >
                    +
                  </button>
                </div>
                <span className="hud-etiqueta">palanca rodillo</span>
              </div>
            )}
            {demo && (
              <input
                className="demo-vatios"
                type="range"
                min={0}
                max={corre ? 22 : 450}
                step={corre ? 0.5 : 10}
                value={demo.vatios}
                onChange={(e) => demo.onCambiar(Number(e.target.value))}
                aria-label={corre ? 'Velocidad simulada' : 'Vatios simulados'}
              />
            )}
            <div className="hud-dato">
              <span className="hud-valor">
                {yo.velocidad.toFixed(1).replace('.', ',')}
                <small> km/h</small>
              </span>
              <span className="hud-etiqueta">velocidad</span>
            </div>
            {yo.hayCadencia && (
              <div className="hud-dato">
                <span className="hud-valor">
                  {Math.round(yo.cadencia)}
                  <small> rpm</small>
                </span>
                <span className="hud-etiqueta">cadencia</span>
              </div>
            )}
            <div className="hud-dato">
              <span className="hud-valor pulso" style={yo.pulso ? { color: colorPulso(yo.pulso, fcMax) } : undefined}>
                {yo.pulso ?? '--'}
                <small> ppm</small>
              </span>
              <span className="hud-etiqueta">pulso</span>
            </div>
            <div className="hud-dato">
              <span className="hud-valor" style={{ color: colorPendiente }}>
                {pend.toFixed(1).replace('.', ',')}
                <small> %</small>
              </span>
              <span className="hud-etiqueta">pendiente</span>
            </div>
          </div>
          {/* Segunda fila: acumulados y medias */}
          <div className="hud-fila hud-fila-2">
            <span>
              <b>{formatearTiempo(grabacion.segundos)}</b> tiempo
            </span>
            <span>
              <b>{km(grabacion.distanciaM, 2)} km</b>
              <span className="hud-vuelta">
                {' '}· v{vuelta} ({km(enVuelta(yo.distancia))}/{LONGITUD_VUELTA_M / 1000})
              </span>
            </span>
            <span>
              <b>{Math.round(grabacion.desnivelM)} m</b> ↑
            </span>
            {yo.segundosRueda >= 1 && (
              <span className="hud-media">
                <b>🌬️ {formatearTiempo(Math.round(yo.segundosRueda))}</b> a rueda
              </span>
            )}
            <span className="hud-media">
              {corre ? (
                <b>{ritmo(grabacion.velocidadMedia)} /km</b>
              ) : (
                <b>{grabacion.potenciaMedia !== undefined ? Math.round(grabacion.potenciaMedia) : '--'} W</b>
              )}{' '}
              med.
            </span>
            {grabacion.cadenciaMedia !== undefined && (
              <span className="hud-media">
                <b>{Math.round(grabacion.cadenciaMedia)} rpm</b> med.
              </span>
            )}
            {grabacion.pulsoMedio !== undefined && (
              <span className="hud-media">
                <b>{Math.round(grabacion.pulsoMedio)} ppm</b> med.
              </span>
            )}
            {grabacion.kcal >= 1 && (
              <span className="hud-media">
                <b>{Math.round(grabacion.kcal)} kcal</b>
              </span>
            )}
            <span className="hud-media">
              <b>
                {grabacion.velocidadMedia !== undefined ? grabacion.velocidadMedia.toFixed(1).replace('.', ',') : '--'}{' '}
                km/h
              </b>{' '}
              med.
            </span>
          </div>
        </div>
        <div className="hud-botones">
          <button
            className="boton-principal"
            onClick={alternarGrabacion}
          >
            {grabacion.corriendo ? 'Pausa' : grabacion.hayDatos ? 'Seguir' : 'Empezar'}
          </button>
          <Ayuda clave="recorrido" />
          {/* En el móvil los botones secundarios van en «☰ Más» (si no, tapan el marcador) */}
          <button
            className={`boton-secundario boton-mas ${masAbierto ? 'activo' : ''}`}
            onClick={() => setMasAbierto((m) => !m)}
            aria-expanded={masAbierto}
          >
            {masAbierto ? '✕' : '☰'}
            <span className="etiqueta-boton">{masAbierto ? ' Cerrar' : ' Más'}</span>
          </button>
          <div className={`hud-botones-extra ${masAbierto ? 'abierto' : ''}`}>
          {hayVentanaFlotante() && (
            <button
              className={`boton-secundario ${flotante.ventana ? 'activo' : ''}`}
              onClick={() => (flotante.ventana ? flotante.cerrar() : void flotante.abrir())}
              title="Una ventanita siempre encima con vatios, pulso y el bloque del entreno: para rodar viendo una serie o Netflix en otra ventana"
            >
              🪟 {flotante.ventana ? 'Cerrar flotante' : 'Ventana flotante'}
            </button>
          )}
          {radio && <MenuRadio radio={radio} />}
          {!corre && <div className="menu-bots-ancla" ref={anclaBotsRef}>
            <button
              className={`boton-secundario ${bots.lista.length ? 'activo' : ''}`}
              onClick={() => setMenuBots((m) => !m)}
              title="Ciclistas virtuales a vatios fijos: si te adelantan, ponte a su rueda"
            >
              🤖 Bots{bots.lista.length ? ` (${bots.lista.length})` : ''}
            </button>
            {menuBots && bots.bloqueados && (
              <div className="hud menu-bots">
                <div className="menu-bots-cabecera">
                  <strong>🤖 Los bots los pone {bots.bloqueados}</strong>
                  <button className="chat-cerrar" onClick={() => setMenuBots(false)} aria-label="Cerrar el menú de bots">
                    ✕
                  </button>
                </div>
                <small>
                  Mientras vas con {bots.bloqueados}, ves sus bots (Pogačar, Sanders, grupetas…) y no puedes poner los tuyos. Cuando te
                  sueltes o se vaya, vuelves a poder.
                </small>
              </div>
            )}
            {menuBots && !bots.bloqueados && (
              <div className="hud menu-bots">
                <div className="menu-bots-cabecera">
                  <strong>🤝 Acompañantes a tu ritmo (3 ciclistas)</strong>
                  <button className="chat-cerrar" onClick={() => setMenuBots(false)} aria-label="Cerrar el menú de bots">
                    ✕
                  </button>
                </div>
                <div className="menu-bots-vatios grupetas">
                  <button
                    className="boton-secundario"
                    onClick={() => {
                      bots.onAcompanantes(false);
                      setMenuBots(false);
                    }}
                  >
                    Solo compañía
                    <small>sin rebufo</small>
                  </button>
                  <button
                    className="boton-secundario"
                    onClick={() => {
                      bots.onAcompanantes(true);
                      setMenuBots(false);
                    }}
                  >
                    Con rebufo
                    <small>uno te tira</small>
                  </button>
                </div>
                <small>Van siempre contigo a tus vatios, en rodada libre o en un entrenamiento: no se quedan ni se escapan.</small>
                <strong>⭐ Estrellas invitadas (400 W)</strong>
                <div className="menu-bots-vatios grupetas">
                  {bots.estrellas.map((e) => (
                    <button
                      key={e.id}
                      className={`boton-secundario ${e.puesta ? 'activo' : ''}`}
                      aria-pressed={e.puesta}
                      onClick={() => {
                        bots.onEstrella(e.id);
                        setMenuBots(false);
                      }}
                    >
                      {e.boton}
                      <small>{e.puesta ? 'Quitar' : 'Poner'}</small>
                    </button>
                  ))}
                </div>
                <small>Te adelantan como una bala y vuelven a pasarte cada 10 minutos. Si aguantas su rueda, te llevan.</small>
                <strong>🏊 Triatlón: grupo 15 m por delante</strong>
                <div className="menu-bots-triatlon">
                  <label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={50}
                      max={600}
                      step={5}
                      value={vatiosTri}
                      onChange={(e) => setVatiosTri(e.target.value)}
                      aria-label="Vatios del grupo de triatlón"
                    />
                    W
                  </label>
                  <button
                    className="boton-secundario"
                    disabled={!(Number(vatiosTri) >= 50 && Number(vatiosTri) <= 600)}
                    onClick={() => {
                      const w = Math.round(Number(vatiosTri));
                      if (hayTriatlon) bots.onVatiosTriatlon(w);
                      else bots.onTriatlon(w);
                      setMenuBots(false);
                    }}
                  >
                    {hayTriatlon ? 'Cambiar vatios' : 'Ponerlo delante'}
                  </button>
                  {hayTriatlon && (
                    <button
                      className="boton-secundario"
                      onClick={() => {
                        bots.onTriatlon(Math.round(Number(vatiosTri)) || bots.vatiosTriatlonSugeridos);
                        setMenuBots(false);
                      }}
                    >
                      Otra vez a 15 m
                    </button>
                  )}
                </div>
                <small>
                  Van a esos vatios sin esperarte. Su cartel dice a cuántos metros los llevas: en verde fuera de la zona de
                  rebufo y en rojo a menos de 12 m (ahí ya te ahorras aire).
                </small>
                <strong>🚴 Añadir una grupeta (5 ciclistas)</strong>
                <div className="menu-bots-vatios grupetas">
                  {bots.ritmosGrupeta.map((r) => (
                    <button
                      key={r.nombre}
                      className="boton-secundario"
                      onClick={() => {
                        bots.onAnadirGrupeta(r.vatios);
                        setMenuBots(false);
                      }}
                    >
                      {r.nombre}
                      <small>{r.vatios} W</small>
                    </button>
                  ))}
                </div>
                <strong>🤖 Añadir un bot suelto</strong>
                <div className="menu-bots-vatios">
                  {VATIOS_BOTS.map((w) => (
                    <button
                      key={w}
                      className="boton-secundario"
                      onClick={() => {
                        bots.onAnadir(w);
                        setMenuBots(false);
                      }}
                    >
                      {w} W
                    </button>
                  ))}
                </div>
                <small>Si es más fuerte que tú sale detrás y te alcanza; si es más flojo, sale delante.</small>
                {bots.lista.length > 0 && (
                  <>
                    <ul>
                      {bots.lista.map((b) => (
                        <li key={b.id}>
                          {b.estrella
                            ? `${b.estrella} ${b.vatios} W`
                            : b.acompanantes
                            ? `🤝 Acompañantes (${b.acompanantes === 'rebufo' ? 'con rebufo' : 'sin rebufo'})`
                            : b.triatlon
                              ? `🏊 Triatlón ${b.vatios} W`
                              : `${b.grupeta ? '🚴 Grupeta' : '🤖'} ${b.vatios} W`}
                          <button className="chat-cerrar" onClick={() => bots.onQuitar(b.id)} aria-label="Quitar bot">
                            ✕
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button className="boton-secundario" onClick={() => bots.onQuitar()}>
                      Quitar todos
                    </button>
                  </>
                )}
              </div>
            )}
          </div>}
          {!corre && <button
            className={`boton-secundario boton-fantasma ${fantasma.activo ? 'activo' : ''}`}
            onClick={fantasma.onAlternar}
            disabled={!fantasma.disponible}
            title={
              fantasma.disponible
                ? 'Rueda contra tu mejor vuelta (un ciclista transparente)'
                : 'Completa una vuelta entera para tener fantasma'
            }
          >
            👻{' '}
            {!fantasma.activo
              ? 'Fantasma'
              : fantasma.esperando
                ? 'en la próxima vuelta'
                : fantasma.diferencia === null
                  ? 'Fantasma'
                  : `${fantasma.diferencia > 0 ? '+' : '−'}${textoTiempo(Math.abs(fantasma.diferencia))}`}
          </button>}
          <button className="boton-secundario" onClick={siguienteVista} title="Cambiar la cámara: detrás, de lado o desde arriba">
            🎥 {VISTAS.find((x) => x.id === vista)!.nombre}
          </button>
          <div className="menu-bots-ancla">
            <button
              className={`boton-secundario ${circuito.siguiente ? 'activo' : ''}`}
              onClick={() => setMenuCircuito((m) => !m)}
              title={circuito.alMomento ? 'Cambiar de circuito' : 'Cambiar de circuito al terminar la vuelta'}
            >
              🗺️ Circuito
            </button>
            {menuCircuito && (
              <div className="hud menu-bots">
                <div className="menu-bots-cabecera">
                  <strong>{circuito.alMomento ? 'Cambiar ahora a…' : 'Al cruzar la meta, seguir en…'}</strong>
                  <button className="chat-cerrar" onClick={() => setMenuCircuito(false)} aria-label="Cerrar">
                    ✕
                  </button>
                </div>
                {CIRCUITOS.map((c) => (
                  <button
                    key={c.id}
                    className={`boton-secundario ${(circuito.siguiente ?? circuito.actual) === c.id ? 'activo' : ''}`}
                    onClick={() => {
                      circuito.onElegir(c.id === circuito.actual ? null : c.id);
                      setMenuCircuito(false);
                    }}
                  >
                    {c.nombre} · {longitudDe(c) / 1000} km · {desnivelDe(c)} m ↑{c.id === circuito.actual ? ' (este)' : ''}
                  </button>
                ))}
                <small>
                  {circuito.alMomento
                    ? 'Aún no has empezado a grabar: el circuito cambia al momento.'
                    : 'Lo grabado sigue en la misma actividad.'}{' '}
                  Si vas en grupo, pasas a la salida de ese circuito.
                </small>
              </div>
            )}
          </div>
          <button
            className={`boton-secundario ${sensores.lista.some((x) => x.info.estado === 'reconectando') ? 'aviso' : ''}`}
            onClick={() => setMenuSensores((m) => !m)}
            title="Conectar el rodillo, la banda de pulso u otros sensores sin salir"
          >
            🔌 Sensores
          </button>
          {!entreno && !corre && (
            <button className="boton-secundario" onClick={() => setEligiendo(true)} title="Hacer un entrenamiento guiado sin salir">
              📋 Entreno
            </button>
          )}
          <button className="boton-secundario boton-salir-extra" onClick={onSalir}>
            Salir
          </button>
          </div>
          {!corre && <div className="menu-bots-ancla">
            <button
              className={`boton-secundario ${nutricion.efecto ? 'activo' : ''}`}
              onClick={() => setMenuNutricion((m) => !m)}
              title="Tomar nutrición: vas un poco más rápido unos minutos"
            >
              {nutricion.efecto
                ? `${nutricion.efecto.n.emoji} +${pct(nutricion.efecto.n.mejora)} · ${mmss(nutricion.efecto.restanteS)}`
                : (
                  <>
                    🍬<span className="etiqueta-boton"> Nutrición</span>
                  </>
                )}
            </button>
            {menuNutricion && (
              <div className="hud menu-bots menu-nutricion">
                <div className="menu-bots-cabecera">
                  <strong>🍬 Tomar nutrición</strong>
                  <button className="chat-cerrar" onClick={() => setMenuNutricion(false)} aria-label="Cerrar">
                    ✕
                  </button>
                </div>
                {nutricion.efecto && (
                  <small>
                    {nutricion.efecto.n.emoji} {nutricion.efecto.n.nombre}: +{pct(nutricion.efecto.n.mejora)} durante{' '}
                    {mmss(nutricion.efecto.restanteS)} más. Hasta que acabe no puedes tomar otra.
                  </small>
                )}
                {nutricion.bloqueada && <small>{nutricion.bloqueada}</small>}
                {llevaNutricion ? (
                  nutricion.despensa
                    .filter((x) => x.quedan > 0)
                    .map(({ n, quedan }) => (
                      <button
                        key={n.id}
                        className="boton-secundario fila-nutricion"
                        disabled={!!nutricion.efecto || !!nutricion.bloqueada}
                        onClick={() => {
                          nutricion.onTomar(n);
                          setMenuNutricion(false);
                        }}
                      >
                        <span>
                          {n.emoji} {n.nombre}
                        </span>
                        <small>
                          +{pct(n.mejora)} · {n.duracionS / 60} min · te quedan {quedan}
                        </small>
                      </button>
                    ))
                ) : (
                  <small>No llevas nada. Compra en la tienda <Moneda /> con tus RideCoins (desde el inicio).</small>
                )}
              </div>
            )}
          </div>}
          {grabacion.hayDatos && (
            <button className="boton-principal boton-finalizar" onClick={() => setFinalizando('elegir')}>
              Terminar
            </button>
          )}
          <button className="boton-secundario boton-salir" onClick={onSalir}>
            Salir
          </button>
        </div>
      </div>

      {/* Zona central libre; el entrenamiento guiado va arriba a la izquierda, pegado a la barra */}
      <div className="hud-medio">
        {/* Quedada y «juntos»: justo debajo de la barra de arriba (en el móvil, abajo) */}
      {(quedada || juntos || suEntreno) && (
      <div className="barra-grupo">
        <div className={`chip-grupo hud ${mandosQuedada ? 'abierto' : ''}`}>
          <span className="chip-grupo-texto">
            {[
              quedada &&
                `👑 ${quedada.soyAnfitrion ? 'Tú' : quedada.anfitrion}${
                  quedada.modo === 'libre' ? ` · 🏁 libre${quedada.suministros ? ' · 🍬' : ''}` : ''
                }`,
              !quedada && juntos && (juntos.esperando ? '🔗 esperando a tu amigo…' : `🔗 ${juntos.companeros.join(', ')}`),
              suEntreno && (suEntreno.cargado ? `🏋️ entreno de ${suEntreno.nombre}` : `🏋️ esperando a ${suEntreno.nombre}…`),
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <button
            className="chip-grupo-boton"
            onClick={() => setMandosQuedada((m) => !m)}
            aria-expanded={mandosQuedada}
            title={quedada?.soyAnfitrion ? 'Mandos del anfitrión' : 'Opciones del grupo'}
          >
            {mandosQuedada ? '✕' : '⚙️'}
          </button>
          {mandosQuedada && (
            <div className="chip-grupo-menu">
              {quedada?.soyAnfitrion && (
                <>
                  {quedada.modo === 'juntos' ? (
                    <button className="boton-secundario" onClick={quedada.onLibre} title="Cada uno con sus vatios, su peso y el rebufo">
                      🏁 ¡Carrera libre!
                    </button>
                  ) : (
                    <button className="boton-secundario" onClick={quedada.onReagrupar} title="Todos juntos otra vez, en el punto del que va en cabeza">
                      🤝 Reagrupar
                    </button>
                  )}
                  <button
                    className={`boton-secundario ${quedada.suministros ? 'activo' : ''}`}
                    aria-pressed={quedada.suministros}
                    onClick={() => quedada.onSuministros(!quedada.suministros)}
                    title="Geles, guayaba y paradas (solo cuentan en carrera libre)"
                  >
                    🍬 Suministros {quedada.suministros ? 'sí' : 'no'}
                  </button>
                  {quedada.otros.map((o) => (
                    <button
                      key={o.uid}
                      className="boton-secundario"
                      onClick={() => {
                        quedada.onPasarMando(o.uid, o.nombre);
                        setMandosQuedada(false);
                      }}
                      title="Él decide a partir de ahora: circuito, entreno, carrera libre…"
                    >
                      👑 Pasar el mando a {o.nombre}
                    </button>
                  ))}
                </>
              )}
              {(juntos || suEntreno) && (
                <button
                  className="boton-secundario"
                  onClick={() => {
                    juntos?.onSoltar();
                    suEntreno?.onSoltar();
                    setMandosQuedada(false);
                  }}
                  title="Sigues desde donde vas, a tu ritmo y con tu entreno (puedes pausar o saltar bloques)"
                >
                  ✋ Soltarme
                </button>
              )}
              {!quedada?.soyAnfitrion && !juntos && !suEntreno && <span className="detalle">Manda {quedada?.anfitrion}</span>}
            </div>
          )}
        </div>
      </div>
      )}
        {entreno && (
          <PanelEntreno e={entreno} potencia={yo.potencia} onCambiar={() => setEligiendo(true)} onLibre={onSeguirLibre} />
        )}
        <PanelSegmentos
          distancia={yo.distancia}
          activos={segmentos.activos}
          resultado={segmentos.resultado}
          onCerrarResultado={segmentos.onCerrarResultado}
          enGrupo={segmentos.enGrupo}
          miRecord={(id) => miRecord(id)}
        />
        <PanelGrupo
          yo={yo.distancia}
          otros={otros.filter((o) => !o.fantasma && o.nombre !== '')}
          enSalida={enSalida}
          entrando={entrandoSalida}
          error={errorSalida}
          onUnirse={onUnirseSalida}
          onJuntoA={onJuntoA}
        />
      </div>

      {/* Al completar un entrenamiento: terminar, seguir libre o encadenar otro */}
      {acabado && !eligiendo && !finalizando && (
        <div className="fin-entreno">
          <strong>¡{entreno.entreno.nombre} completado!</strong>
          <span>¿Qué quieres hacer ahora?</span>
          <div className="fin-entreno-botones">
            <button className="boton-principal boton-finalizar" onClick={() => setFinalizando('elegir')}>
              ✅ Terminar y guardar
            </button>
            <button className="boton-secundario" onClick={onSeguirLibre}>
              🚴 Seguir rodando libre
            </button>
            <button className="boton-secundario" onClick={() => setEligiendo(true)}>
              ➕ Hacer otro entrenamiento
            </button>
          </div>
          <small>Si sigues, todo se guardará y subirá como una sola actividad.</small>
        </div>
      )}
      {finalizando && (
        <div className="fin-entreno fin-elegir">
          {finalizando === 'elegir' ? (
            <>
              <strong>¿Cómo quieres terminar?</strong>
              <div className="fin-entreno-botones">
                <button className="boton-principal boton-finalizar" onClick={() => onTerminar(null)}>
                  ✅ Finalizar
                </button>
                <button className="boton-principal" onClick={() => setFinalizando('escena')}>
                  📊 Finalizar y ver estadísticas
                </button>
                <button className="boton-secundario" onClick={() => setFinalizando(null)}>
                  {corre ? 'Seguir corriendo' : 'Seguir rodando'}
                </button>
              </div>
            </>
          ) : (
            <>
              <strong>¿Y ahora qué hace tu ciclista?</strong>
              <span>Verás tus estadísticas con esta escena de fondo.</span>
              <div className="fin-entreno-botones">
                {ESCENAS.map((e) => (
                  <button key={e.id} className="boton-secundario" onClick={() => onTerminar(e.id)}>
                    {e.emoji} {e.nombre}
                  </button>
                ))}
                <button className="boton-secundario" onClick={() => setFinalizando('elegir')}>
                  ← Atrás
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {eligiendo && (
        <SelectorEntreno
          entrenamientos={entrenamientos}
          titulo={entreno ? 'Elige el siguiente entrenamiento' : 'Elige un entrenamiento'}
          onElegir={(e) => {
            setEligiendo(false);
            onOtroEntreno(e);
          }}
          onCancelar={() => setEligiendo(false)}
          ftp={ftp}
          onLibre={
            entreno && !acabado
              ? () => {
                  setEligiendo(false);
                  onSeguirLibre();
                }
              : undefined
          }
        />
      )}

      {menuSensores && (
        <div className="panel-sensores-recorrido">
          <div className="hud menu-sensores">
            <div className="menu-bots-cabecera">
              <strong>🔌 Sensores</strong>
              <button className="chat-cerrar" onClick={() => setMenuSensores(false)} aria-label="Cerrar">
                ✕
              </button>
            </div>
            <div className="rejilla-conexion">
              {sensores.lista.map((x) => (
                <TarjetaConexion
                  key={x.fuente}
                  titulo={x.titulo}
                  detalle={x.detalle}
                  info={x.info}
                  deshabilitado={sensores.deshabilitado}
                  recordado={x.recordado}
                  // Directo en el clic: el navegador exige un toque para buscar aparatos
                  onConectarRecordado={() => sensores.onConectar(x.fuente, true)}
                  onConectar={() => sensores.onConectar(x.fuente, false)}
                  onDesconectar={() => sensores.onDesconectar(x.fuente)}
                />
              ))}
            </div>
            <button className="boton-principal" onClick={() => setMenuSensores(false)}>
              Listo
            </button>
          </div>
        </div>
      )}

      {parada && !cruce && <AvisoParada parada={parada} />}
      {velodromo && !cruce && (
        <div className="aviso-cruce-mini aviso-velodromo" role="status">
          <span>
            🏟️ Vuelta {velodromo.hechas + 1} ·{' '}
            {velodromo.faltan === 0
              ? 'salida abierta en esta vuelta'
              : `salida en ${velodromo.faltan} ${velodromo.faltan === 1 ? 'vuelta' : 'vueltas'}`}
          </span>
        </div>
      )}
      {parada?.dentro && <DentroParada parada={parada} />}
      {cruce && !cruceDecidido && (
        <div className="aviso-cruce">
          <span className="aviso-cruce-titulo">🔀 Cruce en {Math.round(cruce.metros / 10) * 10} m</span>
          <div className="aviso-cruce-botones">
            {cruce.izquierda && (
              <button
                className={cruce.eleccion === 'izquierda' ? 'activo' : ''}
                onClick={() => {
                  cruce.onElegir('izquierda');
                  setCruceDecidido(true);
                }}
              >
                ⬅️ {cruce.izquierda}
              </button>
            )}
            <button
              className={cruce.eleccion === null ? 'activo' : ''}
              onClick={() => {
                cruce.onElegir(null);
                setCruceDecidido(true);
              }}
            >
              ⬆️ Seguir
            </button>
            {cruce.derecha && (
              <button
                className={cruce.eleccion === 'derecha' ? 'activo' : ''}
                onClick={() => {
                  cruce.onElegir('derecha');
                  setCruceDecidido(true);
                }}
              >
                {cruce.derecha} ➡️
              </button>
            )}
          </div>
        </div>
      )}
      {/* Ya elegido el giro: solo la cuenta atrás (✕ para cambiar de idea); si sigue recto, nada */}
      {cruce && cruceDecidido && cruce.eleccion && (
        <div className="aviso-cruce-mini">
          <span>
            {cruce.eleccion === 'izquierda' ? `⬅️ ${cruce.izquierda}` : `${cruce.derecha} ➡️`} en{' '}
            {Math.round(cruce.metros / 10) * 10} m
          </span>
          <button className="chat-cerrar" onClick={() => setCruceDecidido(false)} aria-label="Cambiar de idea">
            ✕
          </button>
        </div>
      )}

      {flotante.ventana && datosFlotante && <VentanaFlotante ventana={flotante.ventana} d={datosFlotante} />}

      {sinVatios && (
        <div className="aviso-sin-vatios" role="alert">
          <strong>⚠️ No llegan vatios del rodillo</strong>
          <span>Sin vatios no avanzas ni se graba la distancia. Revisa en «🔌 Sensores» que el rodillo (o el potenciómetro) esté conectado.</span>
        </div>
      )}

      {avisoQuedada && (
        <div className="aviso-quedada" role="status">
          {avisoQuedada}
        </div>
      )}

      {circuito.siguiente && !avisoCircuitoCerrado && (
        <div className="aviso-cambio-circuito">
          🗺️ Al cruzar la meta: <strong>{circuitoPorId(circuito.siguiente).nombre}</strong> · quedan{' '}
          {((LONGITUD_VUELTA_M - (((yo.distancia % LONGITUD_VUELTA_M) + LONGITUD_VUELTA_M) % LONGITUD_VUELTA_M)) / 1000)
            .toFixed(1)
            .replace('.', ',')}{' '}
          km
          <button className="aviso-anular" onClick={() => circuito.onElegir(null)} title="Seguir en este circuito">
            Anular
          </button>
          <button className="chat-cerrar" onClick={() => setAvisoCircuitoCerrado(true)} aria-label="Cerrar el aviso (el cambio sigue)">
            ✕
          </button>
        </div>
      )}

      {!grabacion.corriendo && !cargando && (
        <div className="recorrido-aviso">
          {grabacion.hayDatos ? 'En pausa' : `Pulsa «Empezar» y ${corre ? 'corre' : 'pedalea'} para avanzar`}
        </div>
      )}

      {/* Abajo: el chat del grupo a la izquierda y el perfil de la vuelta a la derecha */}
      <div className="hud-abajo">
      {enSalida && chat && (
        <div className="hueco-chat">
          <ChatGrupo
            mensajes={chat.mensajes}
            miUid={chat.miUid}
            rechazado={chat.rechazado}
            onEnviar={chat.onEnviar}
            onEnviarAudio={chat.onEnviarAudio}
          />
        </div>
      )}
      {enSalida && emojis && (
        <div className="emojis-rapidos">
          {menuEmojis &&
            EMOJIS.map((e) => (
              <button
                key={e}
                className="hud boton-emoji"
                onClick={() => {
                  emojis.onEnviar(e);
                  setMenuEmojis(false);
                }}
                aria-label={`Lanzar ${e}`}
              >
                {e}
              </button>
            ))}
          <button
            className={`hud boton-emoji ${menuEmojis ? 'activo' : ''}`}
            onClick={() => setMenuEmojis((m) => !m)}
            title="Lanza un emoji: tus amigos lo verán sobre tu ciclista"
            aria-label={menuEmojis ? 'Cerrar emojis' : 'Emojis rápidos'}
          >
            {menuEmojis ? '✕' : '😀'}
          </button>
        </div>
      )}
      {enSalida && voz && <PanelVoz voz={voz} />}
      {/* Perfil de la vuelta (pequeño, en la esquina; al tocarlo se amplía a lo ancho):
          recorrido hecho sombreado, tu posición y la de los demás */}
      <div
        className={`hud hud-perfil ${perfilGrande ? 'grande' : ''}`}
        role="button"
        tabIndex={0}
        title={perfilGrande ? 'Toca para reducir el perfil' : 'Toca para ampliar el perfil'}
        onClick={cambiarPerfil}
        onKeyDown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && cambiarPerfil()}
      >
        <div className="perfil-cabecera">
          <span>
            {subidas.actual ? (
              <>
                <strong className="subiendo">Subiendo:</strong> {Math.round(subidas.actual.quedanM)} m en{' '}
                {km(subidas.actual.quedanDistancia)} km
              </>
            ) : !subidas.proxima ? (
              <strong>Circuito llano</strong>
            ) : perfilGrande ? (
              <>
                <strong>Próxima subida</strong> en {km(subidas.proxima.distancia)} km: +{subidas.proxima.desnivel} m en{' '}
                {km(subidas.proxima.longitud)} km ({subidas.proxima.pendienteMedia.toFixed(1).replace('.', ',')} % media)
              </>
            ) : (
              <>
                <strong>Subida</strong> en {km(subidas.proxima.distancia)} km: +{subidas.proxima.desnivel} m ·{' '}
                {subidas.proxima.pendienteMedia.toFixed(1).replace('.', ',')} %
              </>
            )}
          </span>
          <span>
            {perfilGrande ? 'Quedan ' : ''}
            <strong>{Math.round(subidas.quedanVuelta)} m</strong>
            {perfilGrande ? ' de subida en esta vuelta' : ' ↑ en la vuelta'}
          </span>
        </div>
        <div className="perfil-grafica">
          <svg viewBox={`0 0 ${ANCHO_PERFIL} ${ALTO_PERFIL}`} preserveAspectRatio="none" aria-hidden>
            <defs>
              <clipPath id="perfil-hecho">
                <rect x={0} y={0} width={xYo} height={ALTO_PERFIL} />
              </clipPath>
            </defs>
            <path d={trazoPerfil} className="perfil-relleno" />
            <path d={trazoPerfil} className="perfil-hecho" clipPath="url(#perfil-hecho)" />
            <line x1={xYo} x2={xYo} y1={0} y2={ALTO_PERFIL} className="perfil-linea" />
          </svg>
          {/* Etiquetas y puntos en HTML para que no se deformen al estirar la gráfica */}
          {SUBIDAS.map((t) => (
            <span
              key={t.inicio}
              className="perfil-etiqueta"
              style={{
                left: `${(xPerfil((t.inicio + t.fin) / 2) / ANCHO_PERFIL) * 100}%`,
                top: `${(yPerfil(altitud(t.fin)) / ALTO_PERFIL) * 100}%`,
              }}
            >
              +{t.desnivel} m
            </span>
          ))}
          {otros.map((o) => (
            <span
              key={o.uid}
              className="perfil-punto otro"
              title={o.nombre}
              style={{
                left: `${(xPerfil(o.distancia) / ANCHO_PERFIL) * 100}%`,
                top: `${(yPerfil(altitud(o.distancia)) / ALTO_PERFIL) * 100}%`,
              }}
            />
          ))}
          <span
            className="perfil-punto yo"
            style={{
              left: `${(xYo / ANCHO_PERFIL) * 100}%`,
              top: `${(yPerfil(altitud(yo.distancia)) / ALTO_PERFIL) * 100}%`,
            }}
          />
        </div>
        <div className="perfil-texto">
          {perfilGrande ? 'Vuelta de ' : ''}
          {LONGITUD_VUELTA_M / 1000} km · {DESNIVEL_VUELTA_M} m{perfilGrande ? ' de desnivel' : ' ↑'}
          {rodilloControlado && (entreno ? ' · ERG' : ' · el rodillo sigue la pendiente')}
          {perfilGrande && !enSalida && ' · únete a la «Salida en grupo» para ver a tus amigos'}
        </div>
      </div>
      </div>
      </div>
    </div>
  );
}

/** Diferencia con otro ciclista en el circuito, en texto («+120 m», «−1,3 km»). */
function diferencia(m: number) {
  const signo = m >= 0 ? '+' : '−';
  const a = Math.abs(m);
  return a < 1000 ? `${signo}${Math.round(a)} m` : `${signo}${km(a, 1)} km`;
}

/**
 * Tu grupo: a qué distancia va cada amigo y un botón para ponerte a su lado.
 * Si no estás en la salida, un botón para unirte sin salir del recorrido.
 */
function PanelGrupo({
  yo,
  otros,
  enSalida,
  entrando,
  error,
  onUnirse,
  onJuntoA,
}: {
  yo: number;
  otros: OtroCiclista[];
  enSalida: boolean;
  entrando: boolean;
  error: string | null;
  onUnirse: () => void;
  onJuntoA: (s: number) => void;
}) {
  const [plegado, alternarPlegado] = usePlegado('grupo');
  if (!enSalida)
    return (
      <div className="hud hud-grupo">
        <button className="boton-secundario" onClick={onUnirse} disabled={entrando}>
          {entrando ? 'Conectando…' : '👥 Rodar con mis amigos'}
        </button>
        {error && <span className="hud-grupo-error">{error}</span>}
      </div>
    );
  const lista = [...otros].sort((a, b) => b.distancia - a.distancia);
  if (plegado)
    return (
      <div className="hud hud-grupo plegado">
        <button className="boton-plegar hud-grupo-titulo" onClick={alternarPlegado} aria-expanded={false} title="Ver el grupo">
          ◂ 👥 Grupo ({lista.length})
        </button>
      </div>
    );
  return (
    <div className="hud hud-grupo">
      <button className="boton-plegar hud-grupo-titulo" onClick={alternarPlegado} aria-expanded title="Plegar el grupo">
        👥 Grupo ▸
      </button>
      {lista.length === 0 && <span className="hud-grupo-vacio">Aún no rueda nadie más</span>}
      {lista.map((o) => {
        // En el mismo punto del circuito aunque vaya otra vuelta (como el rebufo)
        let d = (o.distancia - yo) % LONGITUD_VUELTA_M;
        if (d > LONGITUD_VUELTA_M / 2) d -= LONGITUD_VUELTA_M;
        if (d < -LONGITUD_VUELTA_M / 2) d += LONGITUD_VUELTA_M;
        const cerca = Math.abs(d) < 60;
        return (
          <div key={o.uid} className="hud-grupo-fila">
            <span className="hud-grupo-nombre">{conNivel(o.nombre, o.nivel)}</span>
            <span className={`hud-grupo-dif ${cerca ? 'contigo' : d > 0 ? 'delante' : 'detras'}`}>
              {cerca ? 'contigo' : diferencia(d)}
            </span>
            {!cerca && (
              <button
                className="boton-secundario hud-grupo-boton"
                onClick={() => onJuntoA(o.distancia)}
                title={`Ponerte junto a ${o.nombre}`}
              >
                Ir junto a
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Marcha virtual en el marcador: destaca un momento al cambiar (con los mandos o el teclado). */
function MarchaHud({ marcha }: { marcha: { n: number; total: number; onCambiar: (d: number) => void; activa: boolean } }) {
  const [destello, setDestello] = useState(false);
  const anterior = useRef(marcha.n);
  useEffect(() => {
    if (anterior.current === marcha.n) return;
    anterior.current = marcha.n;
    setDestello(true);
    const id = setTimeout(() => setDestello(false), 400);
    return () => clearTimeout(id);
  }, [marcha.n]);
  return (
    <div
      className={`hud-palanca hud-marcha ${destello ? 'destello' : ''} ${marcha.activa ? '' : 'inactiva'}`}
      title="Marcha virtual: sube con «+» y baja con «B» en el mando Zwift, o con las flechas ↑/↓"
    >
      <div className="hud-palanca-mandos">
        <button onClick={() => marcha.onCambiar(-1)} disabled={marcha.n <= 1} aria-label="Bajar marcha">
          −
        </button>
        <span className="hud-palanca-valor">{marcha.n}</span>
        <button onClick={() => marcha.onCambiar(1)} disabled={marcha.n >= marcha.total} aria-label="Subir marcha">
          +
        </button>
      </div>
      <span className="hud-etiqueta">{marcha.activa ? '⚙️ marcha' : '⚙️ marcha (ERG)'}</span>
    </div>
  );
}
