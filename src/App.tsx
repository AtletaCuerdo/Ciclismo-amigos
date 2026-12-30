import { intervalo, quitarIntervalo } from './reloj';
import { cargarGraficos, guardarGraficos, type Graficos } from './recorrido/graficos';
import { Ayuda } from './components/Ayuda';
import { equipacionTiendaPorId, ponerEquipacion } from './recorrido/equipacionesTienda';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { CintaCorrer, Potenciometro, Pulsometro, RodilloFtms, SensorCsc } from './ble/dispositivos';
import type { RangoPotencia } from './ble/parsers';
import { bluetoothDisponible, type EventosSensor, type TipoLog } from './ble/SensorBle';
import { AjustesSensorCsc } from './components/AjustesSensorCsc';
import { Creditos } from './components/Creditos';
import { PanelStrava } from './components/Strava';
import { PanelFtp } from './components/PanelFtp';
import { procesarVueltaDeStrava } from './strava/strava';
import { sincronizarStravaConNube } from './strava/stravaNube';
import { useInstalar } from './instalar';
import { cargarFirebase, cerrarSesion, useUsuario } from './cuenta/cuenta';
import { apuntarCuentaDuena, cuentaDuena, vaciarDatosPersonales } from './cuenta/cambioCuenta';
import { Nube, desactivarEspejo } from './cuenta/sincronizar';
import { PantallaCuenta, type EstadoSync } from './components/PantallaCuenta';
import { ControlesRodillo } from './components/ControlesRodillo';
import { EditorAvatar } from './components/EditorAvatar';
import { ponerCorrer, prendaCorrer } from './recorrido/ropaCorrer';
import { EditorEntrenamientos } from './components/EditorEntrenamientos';
import { Historial } from './components/Historial';
import { Metrica, formatearTiempo } from './components/Metrica';
import { PanelSalida } from './components/PanelSalida';
import { PanelProgramadas } from './components/PanelProgramadas';
import { useProgramadas } from './multijugador/programadas';
import { PantallaEntrenamientos } from './components/PantallaEntrenamientos';
import { RegistroLog, type EntradaLog } from './components/RegistroLog';
import { ResumenAcumulado } from './components/ResumenAcumulado';
import { ResumenEntreno } from './components/ResumenEntreno';
import { TarjetaConexion, type InfoConexion } from './components/TarjetaConexion';
import { guardarEntreno, listarEntrenos } from './entrenamiento/almacen';
import {
  NUTRICION_TIENDA,
  menuDe,
  calcularMonedas,
  comprar,
  comprarMaterial,
  materialPorId,
  regalarMaterial,
  comprarCorrer,
  comprarEquipacion,
  tieneCorrer,
  tieneEquipacion,
  tieneMaterial,
  existencias,
  monedasGanadas,
  normalizarDespensa,
  nutricionPorId,
  tomar,
  type IdNutricion,
  type Nutricion,
} from './entrenamiento/ridecoins';
import { PantallaTienda } from './components/PantallaTienda';
import { analizarFc } from './entrenamiento/analisisFc';
import { AsistenteInicio, asistenteVisto } from './components/AsistenteInicio';
import { RodilloAnt, usbDisponible, type EstadoAnt } from './ant/rodilloAnt';
import type { EscenaFinal } from './components/EscenaFinal';
import { tituloRueda, type Entreno } from './entrenamiento/tipos';
import { useGrabacion, type ValoresActuales } from './entrenamiento/useGrabacion';
import { mejorHoraCadencia, mejoresVatios, muestrasDeCortes } from './entrenamiento/resumen';
import { tssDe } from './entrenamiento/zonas';
import { PantallaCalendario, HoyTeToca } from './components/PantallaCalendario';
import { ModificarEntreno } from './components/ModificarEntreno';
import { sincronizarPlan, desactivarNubePlan } from './calendario/plan';
import { sincronizarAyuda, desactivarNubeAyuda } from './ayuda/ayuda';
import { conNivel } from './entrenamiento/nivelPublico';
import { borrarSesionEnCurso, guardarSesionEnCurso, leerSesionEnCurso, sesionLogrosVacia, type SesionEnCurso } from './entrenamiento/sesionEnCurso';
import { CATALOGO } from './entrenamientos/catalogo';
import { apuntarPropiosBorrados, cargarPropios, guardarPropios } from './entrenamientos/propios';
import { useCompartidos, validar } from './entrenamientos/compartidos';
import { VINO_DE_TRICOACH, useSemanaTricoach } from './entrenamientos/tricoach';
import { LLEGARON_DE_WW } from './entrenamientos/weekendWarriors';
import {
  HORQUILLAS,
  desplegar,
  duracionTotal,
  finCalentamiento,
  oscilacionW,
  potenciaEn,
  tramoEn,
  tss,
  type Entrenamiento,
  type Tramo,
} from './entrenamientos/tipos';
import { EMOJI_MS, guardarNombre, useConectados, useSalida, type Ciclista, type EntrenoPublicado } from './multijugador/useSalida';
import { cargarAjustes, guardarAjustes, palancaNovoForce, potenciaDeAjustes, presetNovoForce } from './potenciaVirtual';
import {
  avatarAleatorio,
  cargarCalidad,
  cargarPerfil,
  fcMaxima,
  guardarCalidad,
  guardarPerfil,
  type Avatar,
  type Calidad,
  type Perfil,
} from './recorrido/avatar';
import type { OtroCiclista } from './recorrido/escena';
import { FisicaVirtual, MARCHAS, MARCHA_INICIAL, ahorroRebufo, equipoAvatar, potenciaMarcha } from './recorrido/fisica';
import { MandoZwift, type AccionMando } from './ble/mandoZwift';
import { CronoSegmentos, posicionEn, textoTiempo, tiempoEn, type EventoCrono, type Segmento, type TramoActivo } from './recorrido/segmentos';
import {
  RITMOS_GRUPETA,
  avanzarBots,
  colocarAcompanantes,
  crearAcompanantes,
  crearGrupoTriatlon,
  crearBot,
  GRUPO_ACOMPANANTES,
  crearGrupeta,
  grupetasCompartidas,
  huecosBots,
  vatiosGrupeta,
  crearEstrella,
  recolocarEstrellas,
  ESTRELLAS,
  nombreBot,
  cartelBot,
  fichaBotsAnfitrion,
  botsDelAnfitrion,
  moverBotsRemotos,
  type IdEstrella,
  type Bot,
} from './recorrido/bots';
import { calcularTotales, publicarTotales } from './multijugador/rankings';
import { PantallaRankings } from './components/PantallaRankings';
import { PantallaAdmin } from './components/PantallaAdmin';
import {
  adminVistoEn,
  avisarAltaSiNueva,
  cuentaBloqueada,
  cuentasNuevas,
  escucharMisRegalos,
  esAdmin,
  leerFichas,
  publicarFicha,
} from './cuenta/admin';
import { estadoStravaAqui, leerConexion, URL_INTERMEDIARIO } from './strava/strava';
import { PantallaResumenes } from './components/PantallaResumenes';
import { CircuitoElegido, PantallaCircuitos } from './components/PantallaCircuitos';
import { apuntarMarca, guardarFantasma, leerFantasma, recuperarMisMarcas, subirMarca, tablaGrupo, type MarcaGrupo } from './recorrido/records';
import { mantenerPantallaEncendida, soltarPantalla } from './pantallaEncendida';
import { DjAutomatico, RADIO_APAGADA, Radio, type EstadoRadio, type IdEmisora } from './musica/radio';
import { AVISO_PARADA_M, INFO_PARADA, PARADAS } from './recorrido/paradas';
import { ESTADO_VOZ_APAGADA, Voz, canalFirebase, soltarReserva, vigilarMicroBloqueado, type EstadoVoz, type ReservaMicro } from './multijugador/voz';
import { CIRCUITO, LONGITUD_VUELTA_M, pendiente as pendienteRuta, usarCircuito } from './recorrido/perfil';
import { CIRCUITOS, CRUCES, CRUCE_CAMBIO_M, circuitoPorId, longitudDe } from './recorrido/circuitos';
import { Moneda } from './components/Moneda';
import {
  CIELOS,
  cieloSegunHora,
  guardarEleccionCielo,
  leerEleccionCielo,
  type EleccionCielo,
} from './recorrido/cielos';

// El recorrido 3D y la vista previa del ciclista (Three.js) se descargan solo al usarlos
const VistaRecorrido = lazy(() => import('./components/VistaRecorrido'));
const VistaPreviaAvatar = lazy(() => import('./components/VistaPreviaAvatar'));

// ---------------------------------------------------------------------------
// Tipos del estado
// ---------------------------------------------------------------------------

type Fuente = 'ftms' | 'pm' | 'csc' | 'hr' | 'cinta';
/** En qué se rueda: bici en el rodillo o corriendo en la cinta (se recuerda en este aparato). */
type Deporte = 'bici' | 'correr';
const CLAVE_DEPORTE = 'rodillos.deporte';
type NombreMetrica = 'potencia' | 'cadencia' | 'velocidad' | 'pulso';
type Pantalla =
  | 'inicio'
  | 'avatar'
  | 'entrenamientos'
  | 'crear'
  | 'historial'
  | 'ajustes'
  | 'cuenta'
  | 'rankings'
  | 'circuitos'
  | 'resumenes'
  | 'admin'
  | 'tienda'
  | 'calendario';

/** Resultado de un segmento recién terminado (con la tabla del grupo cuando llega). */
export interface ResultadoSegmento {
  id: number;
  segmento: Segmento;
  ms: number;
  anterior?: number;
  esRecord: boolean;
  tabla: MarcaGrupo[] | null;
  miUid: string | null;
  /** Firebase no deja guardar ni leer la tabla (faltan las reglas nuevas). */
  sinReglas: boolean;
}

const CLAVE_CAMBIOS = 'rodillos.cambiosVirtuales';
const CLAVE_CIRCUITO = 'rodillos.circuito';
/** Grupetas al empezar: vienen puestas salvo que el ciclista las quite (clave nueva: antes venían quitadas). */
const CLAVE_GRUPETAS = 'rodillos.grupetas2';
/** De dónde se cogen los vatios y la cadencia cuando hay varios sensores (p. ej. D100 + pedales). */
const CLAVE_AUTOPAUSA = 'rodillos.autoPausa';
const CLAVE_FUENTES = 'rodillos.fuentes';
type FuenteVatios = 'auto' | 'rodillo' | 'pedales';
type FuenteCadencia = 'auto' | 'pedales' | 'sensor' | 'rodillo';
/** Grupetas compartidas de hace más de 4 h: de otra salida, no se usan. */
const GRUPETAS_CADUCAN_MS = 4 * 3600 * 1000;
/** Todas las salas (una por circuito), para ver a los amigos estén donde estén. */
const SALAS = CIRCUITOS.map((c) => c.sala);
const CLAVE_MARCHA = 'rodillos.marcha';
const leerLocal = (clave: string) => {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
};
const guardarLocal = (clave: string, valor: string) => {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    // no es grave
  }
};

/** Momento del último cambio del perfil en este dispositivo (para saber cuál es más reciente). */
const CLAVE_PERFIL_T = 'rodillos.perfil.t';
const leerPerfilT = () => {
  try {
    return Number(localStorage.getItem(CLAVE_PERFIL_T)) || 0;
  } catch {
    return 0;
  }
};
const guardarPerfilT = (t: number) => {
  try {
    localStorage.setItem(CLAVE_PERFIL_T, String(t));
  } catch {
    // no es grave
  }
};

/** Un valor con la hora a la que llegó, para descartar datos viejos. */
interface Lectura {
  v: number;
  t: number;
}
type Datos = Record<Fuente, Partial<Record<NombreMetrica, Lectura>>>;

/** Cómo me uno a un amigo: a su lado, siempre juntos o haciendo su mismo entreno. */
export type ModoJunto = 'lado' | 'juntos' | 'entreno';

/** Entrenamiento guiado en curso. */
export interface EntrenoActivo {
  entreno: Entrenamiento;
  tramos: Tramo[];
  total: number;
  /** Segundo de la grabación en el que empezó (se pueden encadenar varios en una sesión). */
  inicioS: number;
}

const DATOS_VACIOS: Datos = { ftms: {}, pm: {}, csc: {}, hr: {}, cinta: {} };
const CONEXION_INICIAL: InfoConexion = { estado: 'desconectado', error: null };
/** Un dato con más de 3 s de antigüedad se considera perdido. */
const FRESCURA_MS = 3000;

let contadorLog = 0;

/** Avatar fijo para quien no comparte el suyo (mismo uid → mismos colores). */
const avataresPorDefecto = new Map<string, Avatar>();
function avatarPorDefecto(uid: string) {
  let a = avataresPorDefecto.get(uid);
  if (!a) {
    a = avatarAleatorio();
    avataresPorDefecto.set(uid, a);
  }
  return a;
}

/** Devuelve el primer valor disponible junto al nombre de su fuente. */
function primero(candidatos: [string, number | undefined][]) {
  for (const [fuente, valor] of candidatos) if (valor !== undefined) return { valor, fuente };
  return { valor: undefined, fuente: undefined };
}

/** Mejor media de `ventana` segundos (para los tests de FTP). */
function mejorMedia(entreno: Entreno, ventana: number) {
  const p = entreno.muestras.map((m) => m.p ?? 0);
  let mejor = 0;
  let suma = 0;
  for (let i = 0; i < p.length; i++) {
    suma += p[i];
    if (i >= ventana) suma -= p[i - ventana];
    if (i >= ventana - 1) mejor = Math.max(mejor, suma / ventana);
  }
  return mejor;
}

type FtpSugerido = { w: number; texto: string };

/** Horquilla elegida para las partes duras de los entrenos (W; 0 = sin horquilla). */
const CLAVE_HORQUILLA = 'rodillos.horquilla';
function leerHorquilla() {
  try {
    const h = Number(localStorage.getItem(CLAVE_HORQUILLA));
    return (HORQUILLAS as readonly number[]).includes(h) ? h : 0;
  } catch {
    return 0;
  }
}

export default function App() {
  // al volver de dar permiso en TriCoach Entrenos, directos a los entrenamientos («Tu semana con TriCoach»)
  // (y al llegar sesiones de rodillo desde la app de Weekend Warriors)
  const [pantalla, setPantalla] = useState<Pantalla>(VINO_DE_TRICOACH || LLEGARON_DE_WW ? 'entrenamientos' : 'inicio');
  const [avisoWW, setAvisoWW] = useState(LLEGARON_DE_WW);
  const [eleccionCielo, setEleccionCielo] = useState<EleccionCielo>(leerEleccionCielo);
  const [datos, setDatos] = useState<Datos>(DATOS_VACIOS);
  const [conexiones, setConexiones] = useState<Record<Fuente, InfoConexion>>({
    ftms: CONEXION_INICIAL,
    pm: CONEXION_INICIAL,
    csc: CONEXION_INICIAL,
    hr: CONEXION_INICIAL,
    cinta: CONEXION_INICIAL,
  });
  const [log, setLog] = useState<EntradaLog[]>([]);
  const [rango, setRango] = useState<RangoPotencia | null>(null);
  const [ajustes, setAjustes] = useState(cargarAjustes);
  const [ahora, setAhora] = useState(() => Date.now());
  // Vatios simulados para probar sin rodillo (null = desactivado)
  const [demoVatios, setDemoVatios] = useState<number | null>(null);
  const [demoKmh, setDemoKmh] = useState(10);
  const [deporte, setDeporte] = useState<Deporte>(() => (leerLocal(CLAVE_DEPORTE) === 'correr' ? 'correr' : 'bici'));
  useEffect(() => guardarLocal(CLAVE_DEPORTE, deporte), [deporte]);
  const corre = deporte === 'correr';
  const correRef = useRef(corre);
  correRef.current = corre;

  // ---- Circuito elegido (se recuerda en el navegador) ----
  const [circuitoId, setCircuitoId] = useState(() => {
    const id = circuitoPorId(leerLocal(CLAVE_CIRCUITO) ?? '').id;
    usarCircuito(id);
    return id;
  });
  const elegirCircuito = (id: string) => {
    usarCircuito(id);
    setCircuitoId(id);
    guardarLocal(CLAVE_CIRCUITO, id);
  };

  // ---- Cambios virtuales (rodillos con un solo piñón, como el Zwift Cog) ----
  const [cambiosVirtuales, setCambiosVirtuales] = useState(() => leerLocal(CLAVE_CAMBIOS) === 'si');
  const [marcha, setMarcha] = useState(() => {
    const n = Number(leerLocal(CLAVE_MARCHA));
    return n >= 1 && n <= MARCHAS.length ? n : MARCHA_INICIAL;
  });
  const cambiosRef = useRef(cambiosVirtuales);
  cambiosRef.current = cambiosVirtuales;
  const marchaRef = useRef(marcha);
  marchaRef.current = marcha;
  useEffect(() => guardarLocal(CLAVE_CAMBIOS, cambiosVirtuales ? 'si' : 'no'), [cambiosVirtuales]);
  useEffect(() => guardarLocal(CLAVE_MARCHA, String(marcha)), [marcha]);
  const cambiarMarcha = (delta: number) => setMarcha((m) => Math.min(MARCHAS.length, Math.max(1, m + delta)));

  // Mandos Zwift Click: cada mando (derecho e izquierdo) es un dispositivo aparte
  const [conexionMandos, setConexionMandos] = useState<[InfoConexion, InfoConexion]>([CONEXION_INICIAL, CONEXION_INICIAL]);
  const [mandos] = useState(() =>
    [0, 1].map(
      (i) =>
        new MandoZwift(
          {
            onEstado: (estado, nombre) => {
              setConexionMandos((c) => {
                const n: [InfoConexion, InfoConexion] = [...c];
                n[i] = { ...n[i], estado, nombre };
                return n;
              });
              // Con un mando conectado, los cambios virtuales se activan solos
              if (estado === 'conectado') setCambiosVirtuales(true);
            },
            onError: (error) =>
              setConexionMandos((c) => {
                const n: [InfoConexion, InfoConexion] = [...c];
                n[i] = { ...n[i], error };
                return n;
              }),
            onLog: () => undefined,
          },
          (accion: AccionMando) => cambiarMarcha(accion === 'subir' ? 1 : -1),
          i === 0 ? 'Mando Zwift derecho' : 'Mando Zwift izquierdo',
        ),
    ),
  );
  useEffect(() => () => mandos.forEach((m) => m.desconectar()), [mandos]);
  // Último entrenamiento finalizado (se muestra su resumen) y si falló al guardarse
  const [terminado, setTerminado] = useState<{
    entreno: Entreno;
    error: string | null;
    ftpSugerido?: FtpSugerido;
    nombreEntreno?: string;
    escena?: EscenaFinal | null;
  } | null>(null);
  // Mensaje al volver de la página de permisos de Strava
  const [avisoStrava, setAvisoStrava] = useState<string | null>(null);
  useEffect(() => {
    void procesarVueltaDeStrava().then((m) => {
      if (m) {
        setAvisoStrava(m);
        setPantalla('ajustes');
      }
    });
  }, []);
  const [versionHistorial, setVersionHistorial] = useState(0);
  // Pendiente simulada (null = no hay modo pendiente activo)
  const pendienteRef = useRef<number | null>(null);

  // ---- Perfil del ciclista (avatar, peso y FTP) ----
  const [perfil, setPerfilEstado] = useState<Perfil>(cargarPerfil);
  const [calidad, setCalidadEstado] = useState<Calidad>(cargarCalidad);
  const cambiarCalidad = (c: Calidad) => {
    setCalidadEstado(c);
    guardarCalidad(c);
  };
  const [graficos, setGraficos] = useState<Graficos>(cargarGraficos);
  // Con cuenta, los cambios del perfil se suben a la nube (agrupados: el FTP se teclea)
  const nubeRef = useRef<Nube | null>(null);
  const temporizadorPerfil = useRef<ReturnType<typeof setTimeout>>();
  const cambiarPerfil = (p: Perfil) => {
    setPerfilEstado(p);
    guardarPerfil(p);
    guardarPerfilT(Date.now());
    clearTimeout(temporizadorPerfil.current);
    temporizadorPerfil.current = setTimeout(() => void nubeRef.current?.subirPerfil(p).catch(() => {}), 1500);
  };

  // ---- Entrenamientos ----
  const [propios, setPropios] = useState<Entrenamiento[]>(cargarPropios);
  const cambiarPropios = (lista: Entrenamiento[]) => {
    // Los que desaparecen se apuntan como borrados (para que otro aparato no los vuelva a traer)
    apuntarPropiosBorrados(propiosRef.current.filter((e) => !lista.some((x) => x.id === e.id)).map((e) => e.id));
    setPropios(lista);
    guardarPropios(lista);
    void nubeRef.current?.subirPropios(lista).catch(() => {});
  };

  // ---- Cuenta de usuario y sincronización con la nube ----
  const { usuario, cargando: cargandoCuenta, refrescar: refrescarUsuario } = useUsuario();
  const [sync, setSync] = useState<EstadoSync>({ tipo: 'nada' });
  const perfilRef = useRef(perfil);
  perfilRef.current = perfil;
  /**
   * Fecha del perfil de este navegador AL ABRIR la web. La primera sincronización usa esta y no la
   * de ahora: si el navegador había perdido lo guardado, algo automático (el material regalado, la
   * conexión con TriCoach…) podía tocar el perfil antes de sincronizar, marcarlo como «más nuevo» y
   * pisar el de la nube con el perfil por defecto (FTP, peso, ciclista…). Le pasó a Eric (25-11).
   */
  const perfilTAlAbrir = useRef(leerPerfilT());
  const primeraSyncHecha = useRef(false);
  const propiosRef = useRef(propios);
  propiosRef.current = propios;
  const sincronizar = async (uid: string) => {
    // Lo guardado en este navegador es de otra cuenta (se cerró la sesión sin pasar por «Cerrar
    // sesión»): se vacía antes de nada para no subirlo a esta cuenta, y se recarga la web limpia.
    const duena = cuentaDuena();
    if (duena && duena !== uid) {
      setSync({ tipo: 'sincronizando' });
      await vaciarDatosPersonales();
      apuntarCuentaDuena(uid);
      location.reload();
      return;
    }
    if (!duena) apuntarCuentaDuena(uid);
    setSync({ tipo: 'sincronizando' });
    try {
      const { fb } = await cargarFirebase();
      const nube = new Nube(fb, uid);
      // Navegador sin cuenta dueña (nuevo, vaciado al cerrar sesión o de antes de existir la dueña): su
      // perfil no puede ganar al de la nube; si la nube no tiene perfil, se sube el de aquí igualmente.
      const perfilT = !duena ? 0 : primeraSyncHecha.current ? leerPerfilT() : perfilTAlAbrir.current;
      const r = await nube.sincronizar({ perfil: perfilRef.current, perfilT, propios: propiosRef.current });
      primeraSyncHecha.current = true;
      if (r.perfil) {
        setPerfilEstado(r.perfil);
        guardarPerfil(r.perfil);
      }
      if (r.propios) {
        setPropios(r.propios);
        guardarPropios(r.propios);
      }
      if (r.historialCambiado || r.subidos) setVersionHistorial((v) => v + 1);
      nube.activarEspejo();
      nubeRef.current = nube;
      // Calendario y explicaciones ya vistas (aparte: si faltan las reglas nuevas, lo demás sigue)
      void sincronizarPlan(fb, uid).catch(() => {});
      void sincronizarAyuda(fb, uid).catch(() => {});
      setSync({ tipo: 'ok', subidos: r.subidos, bajados: r.bajados, hora: Date.now() });
    } catch (e) {
      const codigo = String((e as { code?: string })?.code ?? e);
      setSync({
        tipo: 'error',
        texto: /permission/i.test(codigo) ? 'faltan las reglas nuevas de Firebase (Realtime Database → Reglas).' : String(e),
      });
    }
  };
  // Que el navegador no borre por su cuenta lo guardado (historial, perfil…) cuando le falta
  // espacio: Chrome lo hace con las webs «no persistentes». Si no lo concede, la nube lo recupera.
  useEffect(() => {
    void navigator.storage?.persist?.().catch(() => false);
  }, []);
  useEffect(() => {
    if (!usuario) {
      nubeRef.current = null;
      desactivarEspejo();
      desactivarNubePlan();
      desactivarNubeAyuda();
      setSync({ tipo: 'nada' });
      return;
    }
    void sincronizar(usuario.uid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario?.uid]);
  const [entrenoActivo, setEntrenoActivo] = useState<EntrenoActivo | null>(null);

  // ---- Recorrido virtual ----
  const [enRecorrido, setEnRecorrido] = useState(false);
  // Entrenamientos compartidos por el grupo (se leen al entrar en entrenamientos o al rodar)
  // Al rodar se usa la lista guardada en el navegador (no se escucha en directo: ahorra descargas de Firebase)
  const compartidos = useCompartidos(pantalla === 'entrenamientos' || pantalla === 'crear' || enRecorrido, !enRecorrido);
  // Los compartidos por mí ya están en «propios»: no se repiten
  // Sesiones de rodillo que el entrenador ha puesto esta semana en TriCoach Entrenos
  // La conexión con TriCoach va con la cuenta: al conectar en un aparato, sale en todos
  const tricoach = useSemanaTricoach(pantalla === 'entrenamientos' || enRecorrido, perfil.ftp, perfil.tricoach, (t) => {
    const { tricoach: _antes, ...resto } = perfilRef.current;
    cambiarPerfil(t ? { ...resto, tricoach: t } : resto);
  });
  const todosLosEntrenos = useMemo(
    () => [...CATALOGO, ...propios, ...compartidos.amigos.filter((e) => !e.deAmigo?.mio)],
    [propios, compartidos.amigos],
  );
  const enRecorridoRef = useRef(false);
  enRecorridoRef.current = enRecorrido;
  const fisicaRef = useRef(new FisicaVirtual());
  // Velocidad virtual (km/h) calculada por la física mientras se está en el recorrido
  const velVirtualRef = useRef(0);

  // Los sensores leen la circunferencia en cada paquete: usamos una ref
  // para que siempre vean el valor más reciente sin recrearlos.
  const ajustesRef = useRef(ajustes);
  ajustesRef.current = ajustes;

  // ---- Creación de los sensores (una sola vez) ----
  const [sensores] = useState(() => {
    const anadirLog = (texto: string, tipo: TipoLog) =>
      setLog((l) =>
        [{ id: ++contadorLog, hora: new Date().toLocaleTimeString('es-ES'), texto, tipo }, ...l].slice(0, 300),
      );

    const actualizar = (fuente: Fuente, valores: Partial<Record<NombreMetrica, number | undefined>>) => {
      const t = Date.now();
      setDatos((d) => {
        const nuevo = { ...d[fuente] };
        for (const [k, v] of Object.entries(valores)) {
          if (v !== undefined && Number.isFinite(v)) nuevo[k as NombreMetrica] = { v, t };
        }
        return { ...d, [fuente]: nuevo };
      });
    };

    const eventos = (f: Fuente): EventosSensor => ({
      onEstado: (estado, nombre) => setConexiones((c) => ({ ...c, [f]: { ...c[f], estado, nombre } })),
      onError: (error) => setConexiones((c) => ({ ...c, [f]: { ...c[f], error } })),
      onLog: anadirLog,
    });

    return {
      ftms: new RodilloFtms(eventos('ftms'), {
        onDatos: (d) => actualizar('ftms', { ...d }),
        onRango: setRango,
      }),
      pm: new Potenciometro(eventos('pm'), (d) => actualizar('pm', d)),
      csc: new SensorCsc(eventos('csc'), (d) => actualizar('csc', d), () => ajustesRef.current.circunferencia),
      hr: new Pulsometro(eventos('hr'), (ppm) => actualizar('hr', { pulso: ppm })),
      cinta: new CintaCorrer(eventos('cinta'), (d) => actualizar('cinta', { velocidad: d.velocidad, pulso: d.pulso })),
    };
  });

  // Al abrir la web, los aparatos de siempre se reconectan solos donde el navegador lo permite
  // (Chrome); en Bluefy hace falta un toque en «⚡ nombre»
  useEffect(() => {
    for (const s of Object.values(sensores)) void s.reconectarRecordado();
  }, [sensores]);

  // Al cerrar la página soltamos los dispositivos
  useEffect(() => {
    return () => Object.values(sensores).forEach((s) => s.desconectar());
  }, [sensores]);

  useEffect(() => guardarAjustes(ajustes), [ajustes]);

  // ---- Rodillo por ANT+ FE-C con adaptador USB (rodillos que por Bluetooth no se dejan controlar) ----
  const [conexionAnt, setConexionAnt] = useState<{ estado: EstadoAnt; nombre?: string; error: string | null }>({
    estado: 'desconectado',
    error: null,
  });
  const [rodilloAnt] = useState(
    () =>
      new RodilloAnt({
        onEstado: (estado, nombre) => setConexionAnt((c) => ({ ...c, estado, nombre })),
        onError: (error) => setConexionAnt((c) => ({ ...c, error })),
        // Sus datos cuentan como los del rodillo
        onDatos: (d) =>
          setDatos((x) => {
            const t = Date.now();
            const nuevo = { ...x.ftms };
            for (const [k, v] of Object.entries(d)) if (v !== undefined && Number.isFinite(v)) nuevo[k as NombreMetrica] = { v, t };
            return { ...x, ftms: nuevo };
          }),
        onLog: (texto, tipo) =>
          setLog((l) => [{ id: ++contadorLog, hora: new Date().toLocaleTimeString('es-ES'), texto, tipo }, ...l].slice(0, 300)),
      }),
  );
  useEffect(() => () => rodilloAnt.desconectar(), [rodilloAnt]);
  rodilloAnt.pesoKg = perfil.pesoKg;
  const [fuentes, setFuentes] = useState<{ vatios: FuenteVatios; cadencia: FuenteCadencia }>(() => {
    try {
      return { vatios: 'auto', cadencia: 'auto', ...JSON.parse(leerLocal(CLAVE_FUENTES) ?? '{}') };
    } catch {
      return { vatios: 'auto', cadencia: 'auto' };
    }
  });
  useEffect(() => guardarLocal(CLAVE_FUENTES, JSON.stringify(fuentes)), [fuentes]);

  // ---- Valores que se muestran (con prioridad entre fuentes) ----
  const fresco = (l?: Lectura) => (l && ahora - l.t < FRESCURA_MS ? l.v : undefined);

  const velocidadCsc = fresco(datos.csc.velocidad);
  const potEstimada =
    velocidadCsc !== undefined ? potenciaDeAjustes(velocidadCsc, ajustes) : undefined;
  const vatiosPm: [string, number | undefined] = ['Potenciómetro', fresco(datos.pm.potencia)];
  const vatiosRodillo: [string, number | undefined] = ['Rodillo FTMS', fresco(datos.ftms.potencia)];
  const potReal = primero(
    fuentes.vatios === 'rodillo' ? [vatiosRodillo, vatiosPm] : fuentes.vatios === 'pedales' ? [vatiosPm] : [vatiosPm, vatiosRodillo],
  );
  const potenciaSensores = potReal.valor !== undefined ? potReal : { valor: potEstimada, fuente: 'Sensor velocidad' };
  // Modo demostración: vatios simulados cuando no hay ningún sensor de potencia
  const velocidadCinta = fresco(datos.cinta.velocidad);
  const usarDemo = demoVatios !== null && (corre ? velocidadCinta === undefined : potenciaSensores.valor === undefined);
  const potencia = usarDemo ? { valor: demoVatios ?? 0, fuente: 'Simulación' } : potenciaSensores;
  const esEstimada = !usarDemo && potReal.valor === undefined && potEstimada !== undefined;

  // Hay rodillos que no miden la cadencia (p. ej. el Van Rysel D100) y la mandan siempre a 0:
  // si a la vez hay vatios, ese 0 no vale y se busca en los pedales o el sensor
  const cadRodillo = fresco(datos.ftms.cadencia);
  const cadRodilloValida = cadRodillo === 0 && (fresco(datos.ftms.potencia) ?? 0) > 30 ? undefined : cadRodillo;
  const candidatosCadencia: Record<'pedales' | 'sensor' | 'rodillo', [string, number | undefined]> = {
    pedales: ['Potenciómetro', fresco(datos.pm.cadencia)],
    sensor: ['Sensor cadencia', fresco(datos.csc.cadencia)],
    rodillo: ['Rodillo FTMS', cadRodilloValida],
  };
  const cadenciaSensores = primero(
    fuentes.cadencia === 'auto'
      ? [candidatosCadencia.pedales, candidatosCadencia.sensor, candidatosCadencia.rodillo]
      : // La elegida primero; si no llega, las demás
        [candidatosCadencia[fuentes.cadencia], ...Object.values(candidatosCadencia)],
  );
  const cadencia =
    usarDemo && cadenciaSensores.valor === undefined
      ? { valor: demoVatios! > 0 ? 85 : 0, fuente: 'Simulación' }
      : cadenciaSensores;
  // Corriendo manda la cinta y nada más: ni pendiente, ni peso, ni geles, ni zapatillas cambian la velocidad
  const velocidad = corre ? { valor: velocidadCinta ?? (usarDemo ? demoKmh : undefined), fuente: usarDemo ? 'Simulación' : 'Cinta' } : primero([
    ['Rodillo FTMS', fresco(datos.ftms.velocidad)],
    ['Sensor velocidad', velocidadCsc],
  ]);
  const pulso = primero([
    ['Pulsómetro', fresco(datos.hr.pulso)],
    corre ? ['Cinta', fresco(datos.cinta.pulso)] : ['Rodillo FTMS', fresco(datos.ftms.pulso)],
  ]);

  // Reloj para descartar datos viejos aunque no llegue nada nuevo
  useEffect(() => {
    const id = intervalo(() => setAhora(Date.now()), 1000);
    return () => quitarIntervalo(id);
  }, []);

  // ---- Grabación (1 muestra por segundo) ----
  const actualRef = useRef<ValoresActuales>({ potenciaEsEstimada: false });
  actualRef.current = {
    potencia: corre ? undefined : potencia.valor,
    cadencia: corre ? undefined : cadencia.valor,
    velocidad: velocidad.valor,
    pulso: pulso.valor,
    potenciaEsEstimada: esEstimada && !corre,
  };
  // En el recorrido, la velocidad es la virtual (sale de los vatios y la pendiente)
  const leerActual = (): ValoresActuales =>
    enRecorridoRef.current ? { ...actualRef.current, velocidad: velVirtualRef.current } : actualRef.current;
  const adelantoRef = useRef(0);
  const grabacion = useGrabacion(
    leerActual,
    () => pendienteRef.current,
    () => adelantoRef.current,
    () => ({ pesoKg: perfil.pesoKg, edad: perfil.edad, sexo: perfil.sexo, corre }),
    () => ({ ftp: perfil.ftp, objetivo: objetivoRef.current }),
  );

  // ---- Punto del circuito ----
  // La grabación cuenta los metros rodados de verdad (TCX, Strava); el punto del circuito
  // puede ir adelantado para aparecer junto a un amigo que empezó antes.
  const [adelanto, setAdelanto] = useState(0);
  adelantoRef.current = adelanto;
  const distanciaRef = useRef(0);
  /**
   * «Siempre juntos»: si otro del grupo marca el ritmo, mi punto del circuito y mi velocidad en
   * pantalla son los suyos (lo grabado, el TCX y Strava siguen siendo lo que pedaleo yo).
   */
  const pegadoRef = useRef<{ s: number; v: number; uid: string } | null>(null);
  distanciaRef.current = pegadoRef.current ? pegadoRef.current.s : Math.max(0, adelanto + grabacion.distanciaM);
  /** Coloca mi ciclista en el punto `s` del circuito (sin tocar lo grabado). */
  const ponerEnPunto = (s: number) => {
    const destino = Math.max(0, s);
    distanciaRef.current = destino;
    setAdelanto(destino - grabacion.distanciaM);
  };
  // Para el bucle de la física (que se crea una vez): siempre con la distancia grabada de ahora
  const ponerEnPuntoRef = useRef(ponerEnPunto);
  ponerEnPuntoRef.current = ponerEnPunto;

  // La distancia se actualiza una vez por segundo; entre medias se estima con la velocidad
  // (hace falta precisión de metros para saber si vas a rueda)
  const marcaDistRef = useRef({ s: 0, t: 0 });
  const posicionAhora = () => {
    const m = marcaDistRef.current;
    if (m.s !== distanciaRef.current) {
      m.s = distanciaRef.current;
      m.t = performance.now();
      return m.s;
    }
    return m.s + (velVirtualRef.current / 3.6) * Math.min(1.5, (performance.now() - m.t) / 1000);
  };

  // ---- Quedada: me he soltado del grupo / sin rebufo mientras vamos todos juntos ----
  const sueltoQuedadaRef = useRef(false);
  const sinRebufoRef = useRef(false);

  // ---- «Siempre juntos» con un amigo: grupo (uid del amigo) y lo exigente que es mi entreno ----
  const [juntosCon, setJuntosCon] = useState<string | null>(null);
  const juntosRef = useRef<string | null>(null);
  juntosRef.current = juntosCon;
  const exigeRef = useRef(0);

  // ---- Salida en grupo (multijugador con Firebase) ----
  const salida = useSalida(
    () => ({
      vatios: actualRef.current.potencia,
      // Pegado a quien marca el ritmo, los demás me ven a su velocidad (si no, me verían frenar)
      velocidad: pegadoRef.current ? pegadoRef.current.v * 3.6 : leerActual().velocidad,
      cadencia: actualRef.current.cadencia,
      distancia: enRecorridoRef.current ? posicionAhora() : distanciaRef.current,
      juntos: enRecorridoRef.current && !correRef.current ? juntosRef.current : null,
      exige: exigeRef.current,
      // Quedada: lo que iría yo solo (para saber quién tira) y si me he soltado del grupo
      vp: enRecorridoRef.current ? velVirtualRef.current : undefined,
      // Corriendo, siempre suelto: ni arrastro al grupo de bicis ni me arrastra
      suelto: sueltoQuedadaRef.current || correRef.current,
      corre: correRef.current,
      // Para que los amigos puedan unirse a mi entreno («🏋️ Su entreno»)
      en: enRecorridoRef.current ? (entrenoActivoRef.current?.entreno.nombre ?? null) : null,
    }),
    perfil.avatar,
  );

  // ---- Objetivo del entrenamiento guiado (W) ----
  const objetivoPct = entrenoActivo ? potenciaEn(entrenoActivo.tramos, grabacion.segundos - entrenoActivo.inicioS) : undefined;
  // Intensidad: % de los vatios programados, para subirlos o bajarlos sin cancelar el entreno
  const [intensidad, setIntensidad] = useState(100);
  // Horquilla (W) en las partes duras de cualquier entreno: el objetivo oscila y la media se mantiene
  const [horquilla, setHorquillaEstado] = useState(leerHorquilla);
  const setHorquilla = (h: number) => {
    setHorquillaEstado(h);
    try {
      localStorage.setItem(CLAVE_HORQUILLA, String(h));
    } catch {
      // no es grave
    }
  };
  // Los mismos tramos (mismos tiempos), con la horquilla puesta donde toca
  const tramosEntreno = useMemo(
    () => (entrenoActivo ? desplegar(entrenoActivo.entreno.bloques, horquilla) : []),
    [entrenoActivo?.entreno, horquilla],
  );
  const segEntreno = entrenoActivo ? grabacion.segundos - entrenoActivo.inicioS : 0;
  const tramoHorquilla = entrenoActivo ? tramoEn(tramosEntreno, segEntreno) : undefined;
  const oscilacion = tramoHorquilla ? oscilacionW(tramoHorquilla, segEntreno - tramoHorquilla.inicio) : 0;
  const objetivoW =
    objetivoPct !== undefined ? Math.round((objetivoPct * perfil.ftp * intensidad) / 10000 + oscilacion) : undefined;
  // Exigencia del entreno para «siempre juntos»: su IF (de su TSS y su duración) por la intensidad
  exigeRef.current =
    entrenoActivo && entrenoActivo.total > 0
      ? Math.sqrt(tss(entrenoActivo.tramos) / 100 / (entrenoActivo.total / 3600)) * (intensidad / 100)
      : 0;
  const objetivoRef = useRef<number | undefined>(undefined);
  objetivoRef.current = objetivoW;
  const entrenoActivoRef = useRef<EntrenoActivo | null>(null);
  entrenoActivoRef.current = entrenoActivo;
  const segundosRef = useRef(0);
  segundosRef.current = grabacion.segundos;
  // Lo de esta sesión que solo cuenta para los logros (va al resumen al terminar)
  const logrosSesionRef = useRef(sesionLogrosVacia());
  // Entrenamiento guiado hecho hasta el final
  useEffect(() => {
    const a = entrenoActivo;
    if (a && grabacion.segundos - a.inicioS >= a.total && !logrosSesionRef.current.completados.includes(a.entreno.id)) {
      logrosSesionRef.current.completados.push(a.entreno.id);
      if (a.entreno.origen === 'tricoach') logrosSesionRef.current.tricoach = (logrosSesionRef.current.tricoach ?? 0) + 1;
    }
  }, [grabacion.segundos, entrenoActivo]);

  // ---- Física del recorrido y control del rodillo (10 veces por segundo) ----
  const corriendoRef = useRef(false);
  corriendoRef.current = grabacion.corriendo;

  // ---- Pausa y arranque automáticos: sin pedalear unos segundos se pausa y al volver sigue ----
  const [autoPausa, setAutoPausa] = useState(() => leerLocal(CLAVE_AUTOPAUSA) !== 'no');
  useEffect(() => guardarLocal(CLAVE_AUTOPAUSA, autoPausa ? 'si' : 'no'), [autoPausa]);
  const pausadoSoloRef = useRef(false);
  const grabacionRef = useRef(grabacion);
  grabacionRef.current = grabacion;
  useEffect(() => {
    if (!enRecorrido || !autoPausa) return;
    let quieto = 0;
    const id = intervalo(() => {
      const g = grabacionRef.current;
      const w = actualRef.current.potencia ?? 0;
      const cad = actualRef.current.cadencia ?? 0;
      const kmh = actualRef.current.velocidad ?? 0;
      if (g.corriendo) {
        pausadoSoloRef.current = false;
        // Bajando se puede ir sin pedalear: solo cuenta si la bici casi se ha parado
        const bajando = (pendienteRef.current ?? 0) < -2;
        const parado = correRef.current ? kmh < 0.5 : w < 15 && cad < 10 && (!bajando || velVirtualRef.current < 5) && !pegadoRef.current;
        quieto = parado ? quieto + 1 : 0;
        if (quieto >= 5) {
          quieto = 0;
          g.pausar();
          pausadoSoloRef.current = true;
        }
      } else if (pausadoSoloRef.current && g.hayDatos && (correRef.current ? kmh > 1 : w > 40)) {
        pausadoSoloRef.current = false;
        g.iniciar();
      }
    }, 1000);
    return () => quitarIntervalo(id);
  }, [enRecorrido, autoPausa]);
  // ---- Aviso «no llegan vatios»: rodando 30 s seguidos sin ningún dato de potencia ----
  // (Paco, 29-12: 25 minutos sin vatios del rodillo yendo pegado a un amigo; no se le grababa
  // distancia y no se daba cuenta porque su ciclista avanzaba con el grupo)
  const [sinVatios, setSinVatios] = useState(false);
  useEffect(() => {
    if (!enRecorrido) {
      setSinVatios(false);
      return;
    }
    let sinDatos = 0;
    const id = intervalo(() => {
      // También si la pausa automática la ha parado (sin vatios cree que no pedaleo)
      const rodando = (grabacionRef.current.corriendo || pausadoSoloRef.current) && !correRef.current;
      sinDatos = rodando && actualRef.current.potencia === undefined ? sinDatos + 1 : 0;
      setSinVatios(sinDatos >= 30);
    }, 1000);
    return () => quitarIntervalo(id);
  }, [enRecorrido]);
  const sinVatiosAntesRef = useRef(false);
  useEffect(() => {
    if (sinVatios && !sinVatiosAntesRef.current)
      setLog((l) => [{ id: ++contadorLog, hora: new Date().toLocaleTimeString('es-ES'), texto: 'Aviso: 30 s sin vatios del rodillo ni del potenciómetro', tipo: 'error' as TipoLog }, ...l].slice(0, 300));
    sinVatiosAntesRef.current = sinVatios;
  }, [sinVatios]);
  const pesoRef = useRef(perfil.pesoKg);
  pesoRef.current = perfil.pesoKg;
  // Aerodinámica y peso de la bici según el equipo elegido (bici, casco y ruedas)
  const equipoRef = useRef(equipoAvatar(perfil.avatar));
  equipoRef.current = equipoAvatar(perfil.avatar);
  // Rebufo: los demás ciclistas y la hora del servidor, para saber a qué distancia van ahora
  const otrosRef = useRef<Ciclista[]>([]);
  otrosRef.current = salida.ciclistas.filter((c) => c.uid !== salida.miUid);
  const desfaseRef = useRef(0);
  desfaseRef.current = salida.desfaseServidor;
  /** Ahorro de aire actual por ir a rueda (0 … 0,3) y segundos acumulados a rueda. */
  const rebufoRef = useRef(0);
  const segundosRuedaRef = useRef(0);
  // RideCoins: segundos rodando con amigos y nutrición tomada en esta sesión
  const segundosAmigoRef = useRef(0);
  const nutricionSesionRef = useRef<IdNutricion[]>([]);
  /** Nutrición en efecto: qué es y hasta cuándo (ms). */
  const [efecto, setEfecto] = useState<{ id: IdNutricion; hasta: number } | null>(null);
  const efectoRef = useRef(efecto);
  efectoRef.current = efecto;
  const ruedaAlEntrarRef = useRef(0);
  // Bots a vatios fijos (solo en esta pantalla): se mueven en el mismo bucle que tu física
  const botsRef = useRef<Bot[]>([]);
  const [, setVersionBots] = useState(0);
  const anadirBot = (vatios: number) => {
    botsRef.current = [
      ...botsRef.current,
      crearBot(vatios, posicionAhora(), actualRef.current.potencia ?? 0, velVirtualRef.current / 3.6),
    ];
    setVersionBots((v) => v + 1);
  };
  /** Añade una grupeta de 5 cerca de ti: si es más rápida que tú, por detrás; si no, por delante. */
  const anadirGrupeta = (vatios: number) => {
    const detras = vatios >= (actualRef.current.potencia ?? 0);
    const s = posicionAhora() + (detras ? -60 : 80);
    botsRef.current = [...botsRef.current, ...crearGrupeta(vatios, s, velVirtualRef.current / 3.6)];
    setVersionBots((v) => v + 1);
  };
  /** Pone 3 acompañantes a tu ritmo (sustituyen a los que hubiera), con o sin rebufo. */
  const anadirAcompanantes = (rebufo: boolean) => {
    botsRef.current = [
      ...botsRef.current.filter((b) => !b.acompana),
      ...crearAcompanantes(rebufo, posicionAhora(), actualRef.current.potencia ?? 0, velVirtualRef.current / 3.6),
    ];
    setVersionBots((v) => v + 1);
  };
  /** Pone el grupo de triatlón a 15 m por delante (sustituye al que hubiera) a esos vatios. */
  const anadirTriatlon = (vatios: number) => {
    botsRef.current = [
      ...botsRef.current.filter((b) => !b.triatlon),
      ...crearGrupoTriatlon(vatios, posicionAhora(), velVirtualRef.current / 3.6, {
        cda: equipoRef.current.cda,
        masaKg: pesoRef.current + equipoRef.current.pesoBiciKg,
      }),
    ];
    setVersionBots((v) => v + 1);
  };
  /** Cambia los vatios del grupo de triatlón sin moverlo de donde va. */
  const vatiosTriatlon = (vatios: number) => {
    for (const b of botsRef.current) if (b.triatlon) b.vatios = vatios;
    setVersionBots((v) => v + 1);
  };
  /** Quita un bot suelto o una grupeta entera (por su id), o todos. */
  /** Pone o quita a Pogačar o a Sanders (un toque): sale 150 m detrás y te adelanta a 400 W. */
  const alternarEstrella = (id: IdEstrella) => {
    const esta = botsRef.current.some((b) => b.estrella?.id === id);
    botsRef.current = esta
      ? botsRef.current.filter((b) => b.estrella?.id !== id)
      : [...botsRef.current, crearEstrella(id, posicionAhora(), velVirtualRef.current / 3.6)];
    setVersionBots((v) => v + 1);
  };
  const quitarBot = (id?: string) => {
    botsRef.current = id ? botsRef.current.filter((b) => b.id !== id && b.grupo !== id) : [];
    setVersionBots((v) => v + 1);
  };
  // Grupetas por el circuito (casilla del inicio): al entrar, 3 grupos a tu ritmo repartidos por la vuelta
  const [grupetasAlEmpezar, setGrupetasAlEmpezar] = useState(() => leerLocal(CLAVE_GRUPETAS) !== 'no');
  useEffect(() => guardarLocal(CLAVE_GRUPETAS, grupetasAlEmpezar ? 'si' : 'no'), [grupetasAlEmpezar]);
  useEffect(() => {
    // Con nombre se entra en la salida en grupo: allí las grupetas son compartidas (ver más abajo)
    if (!enRecorrido || !grupetasAlEmpezar || nombreVisible) return;
    const inicio = distanciaRef.current;
    botsRef.current = RITMOS_GRUPETA.flatMap(({ pct }, i) =>
      // Repartidas por la vuelta: a un 20 %, 50 % y 80 % de distancia por delante
      crearGrupeta(vatiosGrupeta(perfil.ftp, pct), inicio + LONGITUD_VUELTA_M * (0.2 + 0.3 * i), 0),
    );
    setVersionBots((v) => v + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enRecorrido]);
  useEffect(() => {
    if (!enRecorrido) return;
    rebufoRef.current = 0;
    segundosRuedaRef.current = ruedaAlEntrarRef.current;
    ruedaAlEntrarRef.current = 0;
    let anterior = performance.now();
    let rebufoEnviado = 0;
    let marchaEnviada = 0;
    let pendienteEnviada: number | null = null;
    let potenciaEnviada: number | null = null;
    // Orden en curso al rodillo: no se amontonan otras mientras tanto
    let enVuelo = false;
    let ultimoEnvio = 0;
    // Protección del ERG («espiral de la muerte»): si se deja de pedalear o la cadencia cae mucho,
    // el rodillo frena cada vez más para sacar los vatios y acaba bloqueado. Entonces se le pide
    // poco y, al volver a pedalear, se sube poco a poco hasta el objetivo
    let ergBajado = true;
    let flojoDesde = 0;
    let recuperaDesde = 0;
    let rampaDesde = -1e9;
    const avisar = (texto: string) =>
      setLog((l) => [{ id: ++contadorLog, hora: new Date().toLocaleTimeString('es-ES'), texto, tipo: 'info' as TipoLog }, ...l].slice(0, 300));
    const id = intervalo(() => {
      const t = performance.now();
      const dt = Math.min(0.5, (t - anterior) / 1000);
      anterior = t;
      const f = fisicaRef.current;
      f.masaKg = pesoRef.current + equipoRef.current.pesoBiciKg;
      f.subida = equipoRef.current.subida;
      // «Siempre juntos»: si otro marca el ritmo, voy en su mismo punto (estimado ahora mismo)
      const lider = liderJuntosRef.current;
      if (lider && corriendoRef.current) {
        const edad = Math.min(2, Math.max(0, (Date.now() + desfaseRef.current - lider.t) / 1000));
        const v = (lider.velocidad ?? 0) / 3.6;
        const s = (lider.distancia ?? 0) + v * edad;
        pegadoRef.current = { s, v, uid: lider.uid };
        distanciaRef.current = s;
      } else if (pegadoRef.current) {
        // Me suelto (o ahora marco yo el ritmo): sigo desde donde iba
        const s = pegadoRef.current.s;
        pegadoRef.current = null;
        ponerEnPuntoRef.current(s);
      }
      // ¿Voy a rueda de alguien? Se estima dónde está cada uno ahora mismo
      let objetivoRebufo = 0;
      if (botsRef.current.length) {
        // Las grupetas compartidas avanzan siempre (van a su ritmo aunque tú pares); las tuyas, solo si ruedas
        const compartidas = botsRef.current.filter((b) => b.sim || b.lider?.sim);
        const mias = botsRef.current.filter((b) => !b.sim && !b.lider?.sim && !b.remoto);
        const ahoraSrv = Date.now() + desfaseRef.current;
        if (compartidas.length) avanzarBots(compartidas, dt, [], ahoraSrv);
        // Los del anfitrión van donde dice él (aunque yo pare)
        moverBotsRemotos(botsRef.current, dt, ahoraSrv);
        if (corriendoRef.current && mias.length) {
          // Pogačar y Sanders: cada 10 minutos rodando vuelven a salir por detrás para pasarte
          recolocarEstrellas(mias, posicionAhora(), f.v, dt);
          avanzarBots(mias, dt, [posicionAhora()], ahoraSrv);
        }
        colocarAcompanantes(botsRef.current, posicionAhora(), actualRef.current.potencia ?? 0, f.v, t / 1000);
      }
      if (corriendoRef.current && f.v > 2) {
        const yo = posicionAhora();
        const ahoraSrv = Date.now() + desfaseRef.current;
        const huecos = otrosRef.current
          .filter((c) => (c.velocidad ?? 0) > 7 && !c.corre)
          .map((c) => {
            const edad = Math.min(2, Math.max(0, (ahoraSrv - c.t) / 1000));
            const pos = (c.distancia ?? 0) + ((c.velocidad ?? 0) / 3.6) * edad;
            // En el mismo punto del circuito aunque vaya una vuelta por delante o por detrás
            let h = (pos - yo) % LONGITUD_VUELTA_M;
            if (h > LONGITUD_VUELTA_M / 2) h -= LONGITUD_VUELTA_M;
            if (h < -LONGITUD_VUELTA_M / 2) h += LONGITUD_VUELTA_M;
            return h;
          });
        objetivoRebufo = ahorroRebufo([
          ...huecos,
          ...huecosBots(
            botsRef.current.filter((b) => b.fisica.v > 2),
            yo,
          ),
        ]);
      }
      // Quedada, todos juntos: vamos pegados, así que el rebufo no cuenta (tampoco para saber quién tira)
      if (sinRebufoRef.current || correRef.current) objetivoRebufo = 0;
      // Suavizado: el rebufo entra y sale en ~1 s, sin parpadeos
      rebufoRef.current += (objetivoRebufo - rebufoRef.current) * Math.min(1, dt * 2);
      if (rebufoRef.current < 0.005) rebufoRef.current = 0;
      if (rebufoRef.current > 0.05) segundosRuedaRef.current += dt;
      if (corriendoRef.current && f.v > 2 && otrosRef.current.some((c) => (c.velocidad ?? 0) > 7)) segundosAmigoRef.current += dt;
      f.cda = equipoRef.current.cda * (1 - rebufoRef.current);
      const grado = pendienteRuta(distanciaRef.current);
      // La pendiente del recorrido alimenta el desnivel acumulado de la grabación
      pendienteRef.current = grado;
      // Corriendo: exactamente la velocidad de la cinta, también cuesta arriba
      if (corriendoRef.current && correRef.current) f.v = (actualRef.current.velocidad ?? 0) / 3.6;
      else if (corriendoRef.current) f.actualizar(actualRef.current.potencia ?? 0, grado, dt);
      else f.detener();
      // Nutrición en efecto: con los mismos vatios se avanza un poco más rápido (también cuenta en
      // la distancia y la velocidad media que se graban y se suben a Strava)
      const ef = efectoRef.current;
      const mejora = !correRef.current && ef && Date.now() < ef.hasta ? nutricionPorId(ef.id).mejora : 0;
      velVirtualRef.current = f.v * 3.6 * (1 + mejora);
      // Pegado a otro, los tramos cronometrados no cuentan (el tiempo sería el suyo)
      const eventosCrono = cronoRef.current.actualizar(posicionAhora(), t, corriendoRef.current && !pegadoRef.current && !correRef.current);
      if (eventosCrono.length) alEventosCronoRef.current(eventosCrono);

      // Corriendo no se manda nada a ningún aparato
      if (correRef.current) return;
      const rodillo = rodilloAnt.tieneControl ? rodilloAnt : sensores.ftms;
      if (!rodillo.tieneControl) {
        // Sin conexión (p. ej. el iPad se quedó colgado unos segundos y el rodillo se reconectó):
        // al volver hay que mandarle otra vez lo que toca, aunque no haya cambiado
        potenciaEnviada = null;
        pendienteEnviada = null;
        return;
      }
      // Si el rodillo no confirma una orden, se repite en el siguiente ciclo
      if (enVuelo) return;
      const vigilar = (p: Promise<boolean>, deshacer: () => void) => {
        enVuelo = true;
        void p
          .then((ok) => {
            if (!ok) deshacer();
          })
          .finally(() => (enVuelo = false));
      };
      const activo = entrenoActivoRef.current;
      const libre = activo ? tramoEn(activo.tramos, segundosRef.current - activo.inicioS)?.libre === true : false;
      if (activo && !libre) {
        // Entrenamiento guiado: modo ERG (potencia fija), como mucho un envío por segundo
        pendienteEnviada = null;
        const objetivo = objetivoRef.current;
        let w = objetivo;
        if (objetivo !== undefined) {
          const bajo = Math.min(objetivo, Math.max(60, Math.round((objetivo * 0.4) / 5) * 5));
          const cad = actualRef.current.cadencia;
          const pot = actualRef.current.potencia ?? 0;
          // Sin sensor de cadencia (rodillos que no la miden) se mira por los vatios
          // Con cadencia baja solo si además los vatios ya no llegan (a punto de bloquearse): una
          // lectura suelta de cadencia baja con los vatios bien no es el bloqueo, y bajar el ERG ahí
          // hace que los vatios suban y bajen sin motivo
          const flojo =
            !corriendoRef.current ||
            (cad !== undefined ? cad < 45 && pot < objetivo * 0.7 : pot < Math.min(60, objetivo * 0.4));
          const pedalea = corriendoRef.current && (cad !== undefined ? cad >= 60 : pot >= bajo * 0.8);
          if (!ergBajado) {
            flojoDesde = flojo ? flojoDesde || t : 0;
            if (flojo && (!corriendoRef.current || t - flojoDesde > 2500)) {
              ergBajado = true;
              recuperaDesde = 0;
              if (corriendoRef.current) avisar(`ERG: cadencia muy baja, se baja a ${bajo} W para que no se bloquee el rodillo`);
            }
          } else {
            recuperaDesde = pedalea ? recuperaDesde || t : 0;
            if (pedalea && t - recuperaDesde > 1500) {
              ergBajado = false;
              flojoDesde = 0;
              rampaDesde = t;
            }
          }
          // Al recuperar, sube hasta el objetivo en 8 s (en pasos de 5 W)
          const rampa = (t - rampaDesde) / 8000;
          w = ergBajado ? bajo : rampa < 1 ? Math.round((bajo + (objetivo - bajo) * rampa) / 5) * 5 : objetivo;
        }
        // Además, cada 15 s se repite la potencia por si el rodillo la perdió sin avisar
        if (w !== undefined && (w !== potenciaEnviada || t - ultimoEnvio > 15000) && t - ultimoEnvio > 1000) {
          potenciaEnviada = w;
          ultimoEnvio = t;
          vigilar(rodillo.fijarPotencia(w), () => {
            if (potenciaEnviada === w) potenciaEnviada = null;
          });
        }
      } else if (cambiosRef.current && actualRef.current.cadencia !== undefined) {
        // Cambios virtuales: el rodillo pide los vatios que costaría esa marcha a esa cadencia
        // en esta pendiente (con el rebufo ya en el aire). Al cambiar de marcha se envía enseguida.
        pendienteEnviada = null;
        const cad = actualRef.current.cadencia;
        const w = cad < 20 ? 0 : Math.round(Math.max(25, Math.min(1500, potenciaMarcha(cad, marchaRef.current, grado, f.masaKg, f.cda))));
        const cambioMarcha = marchaRef.current !== marchaEnviada;
        if (
          (cambioMarcha && t - ultimoEnvio > 250) ||
          (potenciaEnviada === null || Math.abs(w - potenciaEnviada) >= 3) && t - ultimoEnvio > 1000
        ) {
          potenciaEnviada = w;
          marchaEnviada = marchaRef.current;
          ultimoEnvio = t;
          vigilar(rodillo.fijarPotencia(w), () => {
            if (potenciaEnviada === w) potenciaEnviada = null;
          });
        }
      } else {
        // Rodar libre (o tramo «a tope» de un test): el rodillo se endurece con la pendiente
        // y se ablanda a rueda (cambios de 0,5 % o 5 % de aire, máx. cada 2 s)
        potenciaEnviada = null;
        const redondeada = Math.round(grado * 2) / 2;
        const rebufo = Math.round(rebufoRef.current * 20) / 20;
        if ((redondeada !== pendienteEnviada || rebufo !== rebufoEnviado) && t - ultimoEnvio > 2000) {
          pendienteEnviada = redondeada;
          rebufoEnviado = rebufo;
          ultimoEnvio = t;
          vigilar(rodillo.fijarPendiente(redondeada, rebufo), () => {
            if (pendienteEnviada === redondeada) pendienteEnviada = null;
          });
        }
      }
    }, 100);
    return () => {
      quitarIntervalo(id);
      pendienteRef.current = null;
      velVirtualRef.current = 0;
      rebufoRef.current = 0;
      fisicaRef.current.detener();
      cronoRef.current.cancelar();
      setTramosActivos([]);
      botsRef.current = [];
    };
  }, [enRecorrido, sensores]);

  // ---- «Siempre juntos»: quién está en mi grupo y quién marca el ritmo ----
  // El grupo se llama como el amigo al que se unió el primero; él entra solo en cuanto alguien
  // se le une. Marca el ritmo el del entreno más exigente (a igualdad, ese amigo); los demás van
  // pegados a él.
  const soltadoRef = useRef(false);
  useEffect(() => {
    if (!enRecorrido || corre || juntosCon || soltadoRef.current || !salida.miUid || salida.quedada) return;
    if (salida.ciclistas.some((c) => c.uid !== salida.miUid && c.juntos === salida.miUid)) setJuntosCon(salida.miUid);
  }, [enRecorrido, juntosCon, salida.ciclistas, salida.miUid]);
  useEffect(() => {
    if (enRecorrido) return;
    setJuntosCon(null);
    soltadoRef.current = false;
  }, [enRecorrido]);
  const miembrosJuntos =
    juntosCon && !corre && salida.estado === 'dentro'
      ? salida.ciclistas.filter((c) => (c.uid === salida.miUid ? true : c.juntos === juntosCon && !c.corre))
      : [];
  // Sin el amigo que da nombre al grupo (se ha soltado o se ha ido) no hay grupo
  const grupoActivo = !!juntosCon && miembrosJuntos.some((c) => c.uid === juntosCon) && miembrosJuntos.length > 1;
  const exigeDe = (c: Ciclista) => (c.uid === salida.miUid ? exigeRef.current : (c.exige ?? 0));
  const marcaRitmo = grupoActivo
    ? [...miembrosJuntos].sort(
        (a, b) => exigeDe(b) - exigeDe(a) || Number(b.uid === juntosCon) - Number(a.uid === juntosCon) || a.uid.localeCompare(b.uid),
      )[0]
    : null;

  // ---- Quedada: todos juntos por defecto; el anfitrión suelta el grupo, reagrupa y abre los suministros ----
  // Cada circuito es una quedada. El anfitrión es quien creó la salida programada o, si no, el primero
  // que llegó; si se va, pasa al siguiente. Con alguien más en el circuito, vamos todos juntos: tira
  // el que iría más rápido él solo (su `vp`) y los demás van pegados a él, cada uno con sus vatios.
  const quedada = enRecorrido && salida.estado === 'dentro' ? salida.quedada : null;
  const presentes = enRecorrido && salida.estado === 'dentro' ? salida.ciclistas : [];
  const hayOtros = presentes.some((c) => c.uid !== salida.miUid);
  const enQuedada = !!quedada && hayOtros;
  const hayOtrosRef = useRef(false);
  hayOtrosRef.current = hayOtros;
  const soyAnfitrion = !!quedada && quedada.anfitrion === salida.miUid;
  const [sueltoQuedada, setSueltoQuedada] = useState(false);
  sueltoQuedadaRef.current = enQuedada && sueltoQuedada;
  const juntosQuedada = enQuedada && quedada!.modo === 'juntos' && !sueltoQuedada && !corre;
  const miembrosQuedada = juntosQuedada ? presentes.filter((c) => c.uid === salida.miUid || (!c.suelto && !c.corre)) : [];
  // Quién tira: el de más `vp` (todos lo calculan con los mismos datos publicados, así que coinciden)
  const liderQuedada =
    miembrosQuedada.length > 1
      ? [...miembrosQuedada].sort((a, b) => (b.vp ?? b.velocidad ?? 0) - (a.vp ?? a.velocidad ?? 0) || a.uid.localeCompare(b.uid))[0]
      : null;
  sinRebufoRef.current = miembrosQuedada.length > 1;
  // Si se sale de la quedada (o del recorrido), dejo de estar suelto
  useEffect(() => {
    if (!enQuedada) setSueltoQuedada(false);
  }, [enQuedada]);
  // Anfitrión: si no hay o se ha ido, lo coge el que toca (uno solo: el de uid menor de los presentes;
  // el creador de la salida programada lo coge siempre). Si estoy solo, empieza una quedada nueva.
  const creadorProgramadaRef = useRef(false);
  const intentoAnfitrionRef = useRef(0);
  // Al entrar, unos segundos de espera antes de decidir nada: si no, la lista de la sala aún no ha
  // llegado, parece que estoy solo y le quito el mando (y reinicio la quedada) al que ya estaba
  const dentroDesdeRef = useRef(0);
  useEffect(() => {
    dentroDesdeRef.current = salida.estado === 'dentro' ? Date.now() : 0;
  }, [salida.estado]);
  // Hasta cuándo fui anfitrión «de verdad» (no heredado). Si se me corta internet un momento, otro coge el
  // mando para que el grupo no se quede sin él; al volver (antes de 5 min) lo recupero. Quien lo heredó
  // no lo reclama después (si no, se lo pasarían el uno al otro).
  const anfitrionHastaRef = useRef(0);
  const heredadoRef = useRef(false);
  if (salida.estado === 'fuera') {
    anfitrionHastaRef.current = 0;
    heredadoRef.current = false;
  } else if (soyAnfitrion && salida.estado === 'dentro' && !heredadoRef.current) anfitrionHastaRef.current = Date.now();
  // Lo que se decide debe mantenerse unos segundos: un corte de conexión de un momento no cambia nada
  const decisionAnfitrionRef = useRef<{ clave: string; desde: number } | null>(null);
  // El anfitrión manda y no cambia solo: si se va de la sala (un corte), se le esperan 3 minutos antes
  // de que otro coja el mando. Al cambiar de circuito, el grupo va con él: él llega «trayendo el grupo»
  // y coge el mando de la sala nueva; los que le siguen esperan a que llegue sin cogerlo ellos.
  const ausenteRef = useRef<{ uid: string; desde: number } | null>(null);
  const traigoGrupoRef = useRef<{ hasta: number; modo: 'juntos' | 'libre'; suministros: boolean } | null>(null);
  const esperoAnfitrionRef = useRef<{ uid: string; hasta: number } | null>(null);
  useEffect(() => {
    const yo = salida.miUid;
    if (!enRecorrido || salida.estado !== 'dentro' || !yo) return;
    const ids = salida.ciclistas.map((c) => c.uid);
    if (!ids.includes(yo) || Date.now() - intentoAnfitrionRef.current < 5000) return;
    if (!dentroDesdeRef.current || Date.now() - dentroDesdeRef.current < 4000) return;
    const q = salida.quedada;
    const solo = ids.every((u) => u === yo);
    const ahora = Date.now();
    const anfitrionAqui = !!q && ids.includes(q.anfitrion);
    if (q && !anfitrionAqui) {
      if (ausenteRef.current?.uid !== q.anfitrion) ausenteRef.current = { uid: q.anfitrion, desde: ahora };
    } else ausenteRef.current = null;
    const ausenteLargo = !!q && !anfitrionAqui && ahora - (ausenteRef.current?.desde ?? ahora) > 3 * 60000;
    const traigo = traigoGrupoRef.current && ahora < traigoGrupoRef.current.hasta ? traigoGrupoRef.current : null;
    const espero = esperoAnfitrionRef.current && ahora < esperoAnfitrionRef.current.hasta ? esperoAnfitrionRef.current : null;
    let nueva: boolean | null = null;
    let heredo = false;
    let base: { modo: 'juntos' | 'libre'; suministros: boolean } | undefined;
    if (traigo && q?.anfitrion !== yo && !anfitrionAqui) {
      // Llego de otro circuito con mi grupo: el mando de aquí es mío (sin esperar)
      nueva = false;
      base = traigo;
    } else if (creadorProgramadaRef.current && q?.anfitrion !== yo) nueva = !q || solo;
    else if (!q || !anfitrionAqui) {
      if (espero) nueva = null; // mi anfitrión viene de camino
      else if (solo) nueva = true;
      else if ((!q || ausenteLargo) && [...ids].sort()[0] === yo) {
        nueva = false;
        heredo = !!q && q.anfitrion !== yo;
      }
    } else if (solo && (q.modo !== 'juntos' || q.suministros)) nueva = true; // solo en el circuito: quedada nueva
    else if (q.anfitrion !== yo && anfitrionHastaRef.current && Date.now() - anfitrionHastaRef.current < 5 * 60000)
      nueva = false; // volví tras un corte: recupero el mando (sin reiniciar la quedada)
    if (nueva === null) {
      decisionAnfitrionRef.current = null;
      return;
    }
    // Salvo el creador de la salida programada y quien llega con su grupo, se espera a que dure 6 s
    const clave = `${nueva}|${q?.anfitrion ?? ''}`;
    if (!creadorProgramadaRef.current && !base) {
      const d = decisionAnfitrionRef.current;
      if (!d || d.clave !== clave) {
        decisionAnfitrionRef.current = { clave, desde: Date.now() };
        return;
      }
      if (Date.now() - d.desde < 6000) return;
    }
    decisionAnfitrionRef.current = null;
    heredadoRef.current = heredo;
    intentoAnfitrionRef.current = Date.now();
    creadorProgramadaRef.current = false;
    if (base) traigoGrupoRef.current = null;
    void salida.serAnfitrion(nueva, base);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enRecorrido, salida.estado, salida.miUid, salida.quedada, salida.ciclistas]);
  const soyAnfitrionRef = useRef(false);
  soyAnfitrionRef.current = soyAnfitrion && enQuedada;
  const quedadaRef = useRef(quedada);
  quedadaRef.current = quedada;
  // El anfitrión se va a otro circuito: los que no se han soltado van con él (en su mismo punto)
  const vaVistoRef = useRef<number | null>(null);
  useEffect(() => {
    if (salida.estado !== 'dentro') vaVistoRef.current = null;
  }, [salida.estado]);
  useEffect(() => {
    const q = quedada;
    if (!q) return;
    const t = q.va?.t ?? 0;
    // Lo que ya estaba al entrar en la sala no cuenta
    if (vaVistoRef.current === null) {
      vaVistoRef.current = t;
      return;
    }
    if (t === vaVistoRef.current || !q.va) return;
    vaVistoRef.current = t;
    if (q.anfitrion === salida.miUid || sueltoQuedada || corre || q.va.c === circuitoId || !CIRCUITOS.some((c) => c.id === q.va!.c)) return;
    esperoAnfitrionRef.current = { uid: q.anfitrion, hasta: Date.now() + 30000 };
    // Donde estará él ahora (con lo que ha avanzado desde que lo anunció)
    const pasado = Math.max(0, Math.min(10, (Date.now() - q.va.t) / 1000));
    const punto = q.va.s + (velVirtualRef.current / 3.6) * pasado;
    setAvisoQuedada(`🔀 Vamos con ${q.nombre} a ${circuitoPorId(q.va.c).nombre}`);
    pasarACircuito(q.va.c, punto);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!quedada, quedada?.va?.t]);
  /** Paso el mando de la quedada a otro (y no lo reclamo después). */
  const pasarMando = (uid: string, nombre: string) => {
    anfitrionHastaRef.current = 0;
    heredadoRef.current = true;
    void salida.pasarMando(uid, nombre).then((ok) => ok && setAvisoQuedada(`👑 Ahora manda ${nombre}`));
  };
  // Avisos para todos: carrera libre, reagrupados y suministros
  const [avisoQuedada, setAvisoQuedada] = useState<string | null>(null);
  useEffect(() => {
    if (!avisoQuedada) return;
    const id = setTimeout(() => setAvisoQuedada(null), 7000);
    return () => clearTimeout(id);
  }, [avisoQuedada]);
  const vistoQuedadaRef = useRef<{ cambio: number; suministros: boolean; modo: string } | null>(null);
  useEffect(() => {
    const q = quedada;
    if (!q) {
      vistoQuedadaRef.current = null;
      return;
    }
    const antes = vistoQuedadaRef.current;
    vistoQuedadaRef.current = { cambio: q.cambio, suministros: q.suministros, modo: q.modo };
    if (!antes) return; // al entrar no se anuncia lo que ya estaba
    if (q.cambio !== antes.cambio) {
      if (q.modo === 'juntos') {
        // Reagrupados: todos al punto que marcó el anfitrión (el de cabeza) y nadie suelto
        setSueltoQuedada(false);
        if (q.s > 0 && !corre) ponerEnPunto(q.s);
        if (antes.modo === 'libre' || q.s > 0) setAvisoQuedada(`🤝 ¡Reagrupados! Todos juntos otra vez (${q.nombre})`);
      } else setAvisoQuedada(`🏁 ¡Carrera libre! Lo ha soltado ${q.nombre}: cada uno con sus vatios y a rueda`);
    } else if (q.suministros !== antes.suministros)
      setAvisoQuedada(q.suministros ? `🍬 ¡Suministros permitidos! (${q.nombre})` : `🚫 Suministros cerrados (${q.nombre})`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quedada?.cambio, quedada?.suministros, quedada?.modo]);
  /** Geles, guayaba y paradas: libres si no estoy en una quedada; en una, solo en carrera libre con suministros. */
  const suministrosOk = !enQuedada || (quedada!.modo === 'libre' && quedada!.suministros);
  const suministrosOkRef = useRef(suministrosOk);
  suministrosOkRef.current = suministrosOk;
  const reagruparQuedada = () => {
    // Todos al punto del que va en cabeza
    const ahoraSrv = Date.now() + salida.desfaseServidor;
    const cabeza = Math.max(
      posicionAhora(),
      ...presentes.map((c) => (c.distancia ?? 0) + ((c.velocidad ?? 0) / 3.6) * Math.min(2, Math.max(0, (ahoraSrv - c.t) / 1000))),
    );
    void salida.cambiarQuedada({ modo: 'juntos', s: cabeza });
  };

  const liderJuntosRef = useRef<Ciclista | null>(null);
  liderJuntosRef.current = enQuedada
    ? liderQuedada && liderQuedada.uid !== salida.miUid
      ? liderQuedada
      : null
    : marcaRitmo && marcaRitmo.uid !== salida.miUid
      ? marcaRitmo
      : null;
  /** Me suelto del grupo (sigo rodando desde donde estoy). */
  const soltarJuntos = () => {
    soltadoRef.current = true;
    setJuntosCon(null);
  };
  const companerosJuntos = new Set(
    enQuedada ? (miembrosQuedada.length > 1 ? miembrosQuedada.map((c) => c.uid) : []) : grupoActivo ? miembrosJuntos.map((c) => c.uid) : [],
  );

  // Otros ciclistas de la salida, con su avatar (o uno fijo si no lo comparten)
  const otrosCiclistas: OtroCiclista[] = salida.ciclistas
    .filter((c) => c.uid !== salida.miUid)
    .map((c) => ({
      uid: c.uid,
      nombre: c.nombre,
      nivel: typeof c.nivel === 'number' ? c.nivel : undefined,
      avatar: c.corre ? { ...(salida.avatares[c.uid] ?? avatarPorDefecto(c.uid)), corre: true } : (salida.avatares[c.uid] ?? avatarPorDefecto(c.uid)),
      distancia: c.distancia ?? 0,
      velocidad: c.velocidad ?? 0,
      // Sin cadencia (rodillo que no la mide, p. ej. Van Rysel D100) se anima a 85 rpm mientras dé vatios
      cadencia: c.cadencia || ((c.vatios ?? 0) > 20 && (c.velocidad ?? 0) > 3 ? 85 : 0),
      vatios: c.vatios,
      emoji: salida.emojis[c.uid]?.e,
      pegado: companerosJuntos.has(c.uid),
    }));
  // Con quién coincido en la sesión (para los resúmenes)
  const companerosRef = useRef(new Set<string>());
  const nombresOtros = otrosCiclistas.map((o) => o.nombre).join('|');
  useEffect(() => {
    if (enRecorrido) for (const o of otrosCiclistas) if (o.nombre) companerosRef.current.add(o.nombre);
    if (enRecorrido) logrosSesionRef.current.maxGrupo = Math.max(logrosSesionRef.current.maxGrupo, otrosCiclistas.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nombresOtros, enRecorrido]);
  // Mi emoji: se ve sobre mi ciclista unos segundos (al momento, sin esperar a Firebase)
  const [miEmoji, setMiEmoji] = useState<string | null>(null);
  const quitarEmojiRef = useRef<ReturnType<typeof setTimeout>>();
  const lanzarEmoji = (e: string) => {
    void salida.enviarEmoji(e);
    setMiEmoji(e);
    clearTimeout(quitarEmojiRef.current);
    quitarEmojiRef.current = setTimeout(() => setMiEmoji(null), EMOJI_MS);
  };

  // Cambios con el teclado (flechas ↑/↓ o +/−) mientras se rueda, salvo al escribir en el chat
  useEffect(() => {
    if (!enRecorrido || !cambiosVirtuales) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowUp' || e.key === '+') cambiarMarcha(1);
      else if (e.key === 'ArrowDown' || e.key === '-') cambiarMarcha(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [enRecorrido, cambiosVirtuales]);

  // ---- Segmentos, metas volantes, récords y fantasma ----
  const cronoRef = useRef(new CronoSegmentos());
  const [tramosActivos, setTramosActivos] = useState<TramoActivo[]>([]);
  const [resultado, setResultado] = useState<ResultadoSegmento | null>(null);
  const [fantasmaDatos, setFantasmaDatos] = useState(() => leerFantasma());
  const [fantasmaActivo, setFantasmaActivo] = useState(false);
  // Cada circuito tiene su fantasma
  useEffect(() => setFantasmaDatos(leerFantasma()), [circuitoId]);
  // Las metas volantes solo cuentan en la salida en grupo con algún amigo rodando
  const enGrupoRef = useRef(false);
  enGrupoRef.current = salida.estado === 'dentro' && otrosCiclistas.length > 0;
  const alEventosCronoRef = useRef<(e: EventoCrono[]) => void>(() => undefined);
  alEventosCronoRef.current = (eventos) => {
    for (const e of eventos) {
      const seg = e.tramo.segmento;
      if (seg.tipo === 'meta' && e.tipo !== 'cancelado' && !enGrupoRef.current) continue;
      if (e.tipo === 'inicio') {
        setTramosActivos((l) => [...l.filter((x) => x.segmento.id !== seg.id), e.tramo]);
        continue;
      }
      setTramosActivos((l) => l.filter((x) => x.segmento.id !== seg.id));
      if (e.tipo === 'cancelado') continue;
      terminarSegmento(seg, e.ms, e.muestras);
    }
  };

  /** Al cruzar el final de un segmento: récord personal, fantasma, tabla del grupo y chat. */
  const terminarSegmento = (seg: Segmento, ms: number, muestras?: [number, number][]) => {
    const anterior = apuntarMarca(seg.id, ms);
    const esRecord = anterior === undefined || ms < anterior;
    const ls = logrosSesionRef.current;
    if (anterior !== undefined && ms < anterior) ls.records++;
    if (seg.tipo === 'vuelta') ls.vueltas[circuitoId] = (ls.vueltas[circuitoId] ?? 0) + 1;
    if (seg.tipo === 'vuelta' && esRecord && muestras) {
      guardarFantasma(muestras);
      setFantasmaDatos(muestras);
    }
    const id = Date.now();
    setResultado({ id, segmento: seg, ms, anterior, esRecord, tabla: null, miUid: null, sinReglas: false });
    const conDecimas = seg.tipo === 'meta';
    if (salida.estado === 'dentro') {
      if (seg.tipo === 'meta') void salida.enviarMensaje(`🏁 ${seg.nombre}: ${textoTiempo(ms, true)}`);
      else if (esRecord && anterior !== undefined)
        void salida.enviarMensaje(`🏆 Nuevo récord en «${seg.nombre}»: ${textoTiempo(ms, conDecimas)}`);
    }
    // Tabla del grupo (se sube mi marca si es mi mejor)
    void (async () => {
      let sinReglas = false;
      try {
        await subirMarca(seg.id, ms, nombreVisible || 'Ciclista');
      } catch {
        sinReglas = true;
      }
      try {
        const { tabla, miUid } = await tablaGrupo(seg.id);
        setResultado((r) => (r && r.id === id ? { ...r, tabla, miUid, sinReglas } : r));
      } catch {
        setResultado((r) => (r && r.id === id ? { ...r, sinReglas: true } : r));
      }
    })();
  };
  // Solo en desarrollo (npm run dev): atajos para probar segmentos sin pedalear 17 km
  if (import.meta.env.DEV) Object.assign(window, { __ponerEnPunto: ponerEnPunto, __terminarSegmento: terminarSegmento });

  // El resultado se ve un rato y se va solo
  useEffect(() => {
    if (!resultado) return;
    const id = setTimeout(() => setResultado((r) => (r?.id === resultado.id ? null : r)), 14000);
    return () => clearTimeout(id);
  }, [resultado?.id]);

  // Fantasma: repite mi mejor vuelta desde que empiezo la vuelta actual
  const vueltaEnMarcha = tramosActivos.find((t) => t.segmento.tipo === 'vuelta');
  let fantasma: OtroCiclista | null = null;
  let diferenciaFantasma: number | null = null;
  if (fantasmaActivo && fantasmaDatos && vueltaEnMarcha && enRecorrido) {
    const transcurrido = performance.now() - vueltaEnMarcha.desdeT;
    const pos = posicionEn(fantasmaDatos, transcurrido);
    if (pos !== null) {
      const dentroDeUnSegundo = posicionEn(fantasmaDatos, transcurrido + 1000) ?? pos;
      fantasma = {
        uid: 'fantasma',
        fantasma: true,
        nombre: '👻 Tu mejor vuelta',
        avatar: perfil.avatar,
        distancia: vueltaEnMarcha.desdeS + pos,
        velocidad: Math.max(0, dentroDeUnSegundo - pos) * 3.6,
        cadencia: 85,
      };
    }
    const tFantasma = tiempoEn(fantasmaDatos, posicionAhora() - vueltaEnMarcha.desdeS);
    if (tFantasma !== null) diferenciaFantasma = transcurrido - tFantasma;
  }

  // ---- Rodar con los amigos ----
  // Nombre con el que te ven (el guardado o, si no hay, el de la cuenta)
  // Va en el perfil (apodo), que se sincroniza con la cuenta: se cambia en un aparato y sale igual en todos
  const nombreSalida = perfil.apodo ?? '';
  const setNombreSalida = (n: string) => {
    const apodo = n.trim().slice(0, 30);
    guardarNombre(apodo);
    if (apodo !== (perfilRef.current.apodo ?? '')) cambiarPerfil({ ...perfilRef.current, apodo, apodoT: Date.now() });
  };
  // Lo que llega de otro aparato también se apunta en este (copia de siempre, por si acaso)
  useEffect(() => {
    if (perfil.apodo) guardarNombre(perfil.apodo);
  }, [perfil.apodo]);
  const nombreVisible = nombreSalida.trim() || usuario?.nombre || '';
  // En el inicio se ve quién está rodando ahora mismo (sin unirse)
  const conectados = useConectados(pantalla === 'inicio' && !enRecorrido, SALAS);
  const programadas = useProgramadas(pantalla === 'inicio' && !enRecorrido);

  // ---- Rankings: publico mis totales de siempre ----
  useEffect(() => {
    if (!nombreVisible) return;
    let cancelado = false;
    listarEntrenos()
      .then((lista) => {
        const t = calcularTotales(lista);
        // Sin sesiones se publica 0 (p. ej. quien borra su única sesión de prueba), pero solo con la
        // nube ya sincronizada: un navegador que perdió lo guardado no debe dejar su ranking a cero
        if (cancelado || !usuario || cuentaDuena() !== usuario.uid) return;
        if (t.sesiones > 0 || t.correr > 0 || sync.tipo === 'ok') return publicarTotales(nombreVisible, t);
      })
      .catch(() => undefined); // sin conexión o sin las reglas nuevas: se intenta la próxima vez
    return () => {
      cancelado = true;
    };
  }, [versionHistorial, nombreVisible, usuario?.uid, sync.tipo]);

  // ---- Ficha para el panel del administrador (solo con cuenta) ----
  // Al volver a una pantalla también se publica, por si se acaba de conectar Strava en Ajustes
  useEffect(() => {
    if (!usuario) return;
    listarEntrenos()
      .then((lista) => {
        // Lo de este navegador es de otra cuenta (se está vaciando): no se publica
        if (cuentaDuena() !== usuario.uid) return;
        const t = calcularTotales(lista);
        return publicarFicha(usuario.uid, {
          nombre: nombreVisible || usuario.nombre,
          sesiones: t.sesiones,
          metros: t.metros,
          strava: estadoStravaAqui(),
          stravaAtleta: leerConexion()?.atleta,
          stravaId: leerConexion()?.atletaId,
        });
      })
      .catch(() => undefined); // sin las reglas nuevas: se intenta la próxima vez
  }, [versionHistorial, nombreVisible, usuario?.uid, pantalla]);
  // Cuenta recién creada: aviso por correo al administrador (lo manda el Worker)
  useEffect(() => {
    if (!usuario) return;
    // Unos segundos de margen: al crear la cuenta con correo, el nombre se guarda justo después
    const id = setTimeout(() => void avisarAltaSiNueva(URL_INTERMEDIARIO).catch(() => undefined), 5000);
    return () => clearTimeout(id);
  }, [usuario?.uid]);
  const [soyAdmin, setSoyAdmin] = useState(false);
  // Administrador: cuántas cuentas se han creado desde que abrió su panel (sale en el botón 🛡️)
  const [altasNuevas, setAltasNuevas] = useState(0);
  useEffect(() => {
    if (!soyAdmin) return;
    void leerFichas()
      .then((r) => setAltasNuevas(cuentasNuevas(r.fichas, adminVistoEn()).length))
      .catch(() => undefined);
  }, [soyAdmin]);
  useEffect(() => {
    setSoyAdmin(false);
    if (usuario) void esAdmin(usuario.uid).then(setSoyAdmin);
  }, [usuario?.uid]);
  /**
   * «Cerrar sesión» sin perder nada y sin dejar datos para la siguiente cuenta: primero se comprueba que
   * todo lo de este navegador está en la nube (si no hay conexión, no se cierra) y luego se vacía lo
   * personal de este navegador y se recarga. La próxima cuenta recupera lo suyo desde la nube.
   */
  const cerrarSesionSegura = async () => {
    if (!usuario) return;
    if (leerSesionEnCurso()) {
      throw new Error('Tienes una sesión a medias guardada. Entra en el recorrido para terminarla (o descartarla) antes de cerrar sesión.');
    }
    if (cuentaDuena() === usuario.uid) {
      const sinRed = () => new Error('No se ha podido guardar todo en la nube (¿sin internet?). Conéctate y vuelve a probar: así no se pierde nada.');
      if (navigator.onLine === false) throw sinRed();
      try {
        const { fb } = await cargarFirebase();
        const nube = new Nube(fb, usuario.uid);
        const perfilT = primeraSyncHecha.current ? leerPerfilT() : perfilTAlAbrir.current;
        // Sin conexión, Firebase espera en vez de fallar: como mucho 25 s
        await Promise.race([
          (async () => {
            await nube.sincronizar({ perfil: perfilRef.current, perfilT, propios: propiosRef.current });
            const aqui = (await listarEntrenos()).map((g) => g.id);
            const enNube = (await fb.get(fb.ref(fb.db, `usuarios/${usuario.uid}/historial`))).val() ?? {};
            if (aqui.some((id) => !enNube[id])) throw new Error('faltan sesiones');
          })(),
          new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), 25000)),
        ]);
      } catch {
        throw sinRed();
      }
    }
    desactivarEspejo();
    await cerrarSesion();
    await vaciarDatosPersonales();
    apuntarCuentaDuena(null);
    location.reload();
  };

  // Cuenta borrada por el administrador (cuentas de prueba): se avisa y se cierra la sesión
  useEffect(() => {
    if (!usuario) return;
    void cuentaBloqueada(usuario.uid).then((si) => {
      if (!si) return;
      window.alert('Esta cuenta de RideCrew se ha borrado. Crea una cuenta nueva con otro correo para seguir.');
      void cerrarSesion();
    });
  }, [usuario?.uid]);


  // Estar en el recorrido = estar en la salida: así los amigos te ven siempre.
  // Al salir del recorrido se deja la salida y se vuelve al km 0 del circuito.
  useEffect(() => {
    if (enRecorrido && salida.estado === 'fuera' && nombreVisible) void salida.unirse(nombreVisible, CIRCUITO.sala);
    if (!enRecorrido) {
      setAdelanto(0);
      if (salida.estado !== 'fuera') void salida.salir();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enRecorrido]);

  // ---- 🎙️ Voz con los amigos de la salida (micro abierto) ----
  const vozRef = useRef<Voz | null>(null);
  const [voz, setVoz] = useState<EstadoVoz>(ESTADO_VOZ_APAGADA);
  /** Quiere la voz encendida: al cambiar de circuito (otra sala) se vuelve a conectar sola. */
  const vozQueridaRef = useRef(false);
  /** El micro abierto se guarda al cambiar de circuito (en el iPad, volver a pedirlo sin un toque falla). */
  const reservaMicroRef = useRef<ReservaMicro>({ micro: null, ctx: null });
  /** En el ordenador y Android: ¿el micro ya está bloqueado? (el botón lo dice antes de tocarlo) */
  const [microBloqueado, setMicroBloqueado] = useState(false);
  useEffect(() => (enRecorrido ? vigilarMicroBloqueado(setMicroBloqueado) : undefined), [enRecorrido]);
  /** Firebase ya cargado (la salida lo carga): así el micro se pide en el mismo toque del botón. */
  const fbVozRef = useRef<typeof import('./multijugador/firebase') | null>(null);
  useEffect(() => {
    if (salida.estado === 'dentro') void import('./multijugador/firebase').then((m) => (fbVozRef.current = m));
  }, [salida.estado]);
  const encenderVoz = () => {
    const fb = fbVozRef.current;
    if (!fb || salida.estado !== 'dentro' || !salida.miUid || vozRef.current) return;
    vozQueridaRef.current = true;
    vozSalaRef.current = CIRCUITO.sala;
    const v = new Voz(
      canalFirebase(fb, CIRCUITO.sala, salida.miUid),
      salida.miUid,
      nombreVisible || 'Ciclista',
      setVoz,
      undefined,
      reservaMicroRef.current,
    );
    vozRef.current = v;
    void v.encender().then(() => {
      // Sin permiso del micro o sin reglas: se queda apagada (con el aviso)
      if (vozRef.current === v && !v.encendida) vozRef.current = null;
    });
  };
  const apagarVoz = (querida = false) => {
    vozQueridaRef.current = querida;
    const v = vozRef.current;
    vozRef.current = null;
    // Si se va a volver a conectar sola (cambio de circuito), el micro se queda abierto
    const reserva = reservaMicroRef.current;
    if (v) void v.apagar(querida).then(() => !querida && soltarReserva(reserva));
    else if (!querida) soltarReserva(reserva);
  };
  // Fuera del recorrido se cuelga. Al cambiar de circuito o con un corte de internet NO: la voz va
  // directa entre aparatos y sigue; al entrar en la sala nueva solo cambia por dónde se encuentran
  // (antes se colgaba y se volvía a llamar, y a veces tardaba minutos en volver)
  const vozSalaRef = useRef<string | null>(null);
  useEffect(() => {
    if (!enRecorrido) {
      if (vozRef.current) apagarVoz(false);
      else soltarReserva(reservaMicroRef.current);
      vozSalaRef.current = null;
      return;
    }
    if (salida.estado !== 'dentro' || !salida.miUid) return;
    const v = vozRef.current;
    const fb = fbVozRef.current;
    if (v && fb) {
      if (vozSalaRef.current !== CIRCUITO.sala) void v.cambiarCanal(canalFirebase(fb, CIRCUITO.sala, salida.miUid));
      else v.reanunciar();
      vozSalaRef.current = CIRCUITO.sala;
    } else if (vozQueridaRef.current && !v) encenderVoz();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salida.estado, enRecorrido]);

  // ---- 📻 Radio por estilos y DJ automático ----
  const radioRef = useRef<Radio | null>(null);
  const [radio, setRadio] = useState<EstadoRadio>(RADIO_APAGADA);
  const [dj, setDj] = useState(() => leerLocal('rodillos.radioDj') === 'si');
  useEffect(() => guardarLocal('rodillos.radioDj', dj ? 'si' : 'no'), [dj]);
  /** La emisora que eligió el ciclista (a la que vuelve el DJ al aflojar). */
  const emisoraBaseRef = useRef<IdEmisora>('rock');
  const djRef = useRef(new DjAutomatico());
  const radioDe = () => (radioRef.current ??= new Radio(setRadio));
  const ponerEmisora = (id: IdEmisora) => {
    emisoraBaseRef.current = id;
    djRef.current.modo = 'base';
    void radioDe().poner(id);
  };
  const apagarRadio = () => radioRef.current?.apagar();
  // El DJ, una vez por segundo: % del FTP que toca en el entreno o que llevas rodando libre
  const intensidadDjRef = useRef(0);
  useEffect(() => {
    if (!enRecorrido || !dj || !radio.emisora) return;
    const id = intervalo(() => {
      const ftp = perfil.ftp || 200;
      const w = objetivoRef.current ?? actualRef.current.potencia;
      if (w === undefined || !corriendoRef.current) return;
      // Rodando libre, media de unos 10 s para que un acelerón suelto no cambie la música
      intensidadDjRef.current += (w / ftp - intensidadDjRef.current) * (objetivoRef.current !== undefined ? 1 : 0.1);
      const toca = djRef.current.decidir(intensidadDjRef.current, emisoraBaseRef.current, Date.now());
      if (toca && toca !== radioRef.current?.emisora) void radioRef.current?.poner(toca);
    }, 1000);
    return () => quitarIntervalo(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enRecorrido, dj, radio.emisora !== null, perfil.ftp]);
  // Al salir del recorrido se apaga
  useEffect(() => {
    if (!enRecorrido) radioRef.current?.apagar();
  }, [enRecorrido]);
  // Sin DJ, de vuelta a tu emisora si estaba en la de las series
  useEffect(() => {
    if (!dj && djRef.current.modo === 'cana') {
      djRef.current.modo = 'base';
      if (radioRef.current?.emisora) void radioRef.current.poner(emisoraBaseRef.current);
    }
  }, [dj]);
  // Cuando habla un amigo por el micro, la radio baja (en iPhone/iPad no se puede)
  const hablaAlguien = voz.otros.some((o) => o.hablando);
  useEffect(() => radioRef.current?.agachar(hablaAlguien), [hablaAlguien]);

  // Amigo junto al que aparecer al entrar (se elige en el inicio)
  const juntoARef = useRef<string | null>(null);
  useEffect(() => {
    const uid = juntoARef.current;
    if (!uid || !enRecorrido || salida.estado !== 'dentro' || !salida.miUid) return;
    // Esperar a que llegue la lista de la sala (incluye mi propio nodo)
    if (!salida.ciclistas.some((c) => c.uid === salida.miUid)) return;
    juntoARef.current = null;
    const amigo = salida.ciclistas.find((c) => c.uid === uid);
    if (amigo) ponerEnPunto(amigo.distancia ?? 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enRecorrido, salida.estado, salida.ciclistas, salida.miUid]);

  // ---- Grupetas compartidas en la salida en grupo ----
  // El primero que entra con la casilla marcada las crea con su FTP; los demás ven las mismas.
  const decididoGrupetasRef = useRef(false);
  const fichaSala = salida.grupetas.ficha;
  const ficha = fichaSala && Date.now() + salida.desfaseServidor - fichaSala.t0 < GRUPETAS_CADUCAN_MS ? fichaSala : null;
  useEffect(() => {
    if (!enRecorrido) decididoGrupetasRef.current = false;
  }, [enRecorrido]);
  useEffect(() => {
    if (!enRecorrido || salida.estado !== 'dentro' || !salida.grupetas.leida || !salida.miUid) return;
    if (!salida.ciclistas.some((c) => c.uid === salida.miUid)) return; // aún no ha llegado la lista
    if (decididoGrupetasRef.current) return;
    decididoGrupetasRef.current = true;
    const hayMasGente = otrosCiclistas.length > 0;
    // Solo en la salida, o sin grupetas creadas: las creo yo si tengo la casilla marcada (con más gente,
    // solo el anfitrión: si no, cada uno pondría las suyas y saldrían repetidas)
    if ((!hayMasGente || (!ficha && soyAnfitrionRef.current)) && grupetasAlEmpezar) {
      const inicio = posicionAhora();
      const lista = RITMOS_GRUPETA.map(({ pct }, i) => ({
        vatios: vatiosGrupeta(perfil.ftp, pct),
        s0: inicio + LONGITUD_VUELTA_M * (0.2 + 0.3 * i),
      }));
      void salida.publicarGrupetas(lista).then((ok) => {
        // Sin las reglas nuevas no se puede compartir: grupetas solo para mí
        if (!ok) {
          botsRef.current = [
            ...botsRef.current.filter((b) => !b.grupo || b.acompana || b.triatlon),
            ...lista.flatMap((g) => crearGrupeta(g.vatios, g.s0, 0)),
          ];
          setVersionBots((v) => v + 1);
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enRecorrido, salida.estado, salida.grupetas.leida, salida.ciclistas, salida.miUid]);
  // Cada vez que cambia la ficha de la salida, todos ponen las mismas grupetas
  useEffect(() => {
    if (!enRecorrido || salida.estado !== 'dentro') return;
    // Con más gente, solo las grupetas compartidas de la sala (las mías propias saldrían repetidas)
    const sinCompartidas = botsRef.current.filter(
      (b) => !b.sim && !b.lider?.sim && (otrosCiclistas.length === 0 || !b.grupo || b.acompana || b.triatlon),
    );
    // Solo si hay más gente rodando o si yo las quiero (si voy solo y sin la casilla, nada de grupetas viejas)
    const mostrar = ficha && (otrosCiclistas.length > 0 || grupetasAlEmpezar);
    botsRef.current = mostrar ? [...sinCompartidas, ...grupetasCompartidas(ficha.lista, ficha.t0)] : sinCompartidas;
    setVersionBots((v) => v + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ficha?.t0, ficha?.autor, enRecorrido, salida.estado, otrosCiclistas.length > 0]);

  /** Unirse a la salida desde el recorrido (si al entrar no había nombre o falló la conexión). */
  const unirseDesdeRecorrido = () => {
    let nombre = nombreVisible;
    if (!nombre) nombre = window.prompt('¿Con qué nombre te verán tus amigos?')?.trim().slice(0, 30) ?? '';
    if (!nombre) return;
    setNombreSalida(nombre);
    void salida.unirse(nombre, CIRCUITO.sala);
  };

  // Avisar antes de cerrar la página si hay un entrenamiento sin guardar
  const hayDatosRef = useRef(false);
  hayDatosRef.current = grabacion.hayDatos;
  useEffect(() => {
    const aviso = (e: BeforeUnloadEvent) => {
      if (!hayDatosRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, []);

  // ---- Compartir entrenamientos con el grupo ----
  const compartirEntreno = async (e: Entrenamiento) => {
    let autor = nombreVisible;
    if (!autor) autor = window.prompt('¿Con qué nombre verán tus amigos este entrenamiento?')?.trim().slice(0, 30) ?? '';
    if (!autor) throw new Error('Hace falta un nombre para compartirlo.');
    if (!nombreSalida.trim()) {
      setNombreSalida(autor);
    }
    await compartidos.compartir(e, autor);
  };
  /** Al guardar mis entrenamientos, los compartidos se actualizan también para el grupo. */
  const guardarPropiosCompartidos = (lista: Entrenamiento[]) => {
    const antes = new Map(propios.map((e) => [e.id, e]));
    cambiarPropios(lista);
    for (const e of lista)
      if (compartidos.misCompartidos.has(e.id) && antes.get(e.id) !== e) void compartirEntreno(e).catch(() => {});
    for (const e of propios)
      if (compartidos.misCompartidos.has(e.id) && !lista.some((x) => x.id === e.id))
        void compartidos.dejarDeCompartir(e).catch(() => {});
  };
  /** Copia de un entrenamiento de un amigo en «mis entrenamientos». */
  const guardarCopia = (e: Entrenamiento) => {
    const { deAmigo, ...resto } = e;
    const copia: Entrenamiento = {
      ...resto,
      id: `propio-${Date.now()}`,
      propio: true,
      descripcion: [e.descripcion, deAmigo ? `(De ${deAmigo.autor})` : ''].filter(Boolean).join(' '),
    };
    cambiarPropios([...propios, copia]);
  };

  // ---- Empezar, terminar y salir ----
  // Lo hecho en la sesión actual: nombres de los entrenamientos (para el título en Strava)
  // y el último test (para proponer el FTP aunque después se siga rodando)
  const sesionRef = useRef<{ nombres: string[]; test?: Entrenamiento }>({ nombres: [] });
  const apuntarEnSesion = (e: Entrenamiento) => {
    sesionRef.current.nombres.push(e.nombre);
    if (e.estimaFtp || e.categoria === 'test') sesionRef.current.test = e;
  };

  const rodarLibre = () => {
    mantenerPantallaEncendida(); // dentro del clic: el navegador lo exige
    sesionRef.current = { nombres: [] };
    companerosRef.current = new Set();
    logrosSesionRef.current = sesionLogrosVacia();
    cambiosCircuitoRef.current = [[Date.now(), CIRCUITO.id]];
    cortesRef.current = [];
    bloquesRef.current = [];
    setCircuitoSiguiente(null);
    setEntrenoActivo(null);
    setSiguiendo(null);
    setTerminado(null);
    setEnRecorrido(true);
  };

  /** Rodar libre apareciendo junto a un amigo que ya está en el recorrido. */
  const rodarJuntoA = (uid: string, sala: string | undefined, modo: ModoJunto = 'lado') => {
    // Al circuito del amigo y a su lado
    const circ = CIRCUITOS.find((c) => c.sala === sala);
    if (circ) elegirCircuito(circ.id);
    juntoARef.current = uid;
    rodarLibre();
    // «Siempre juntos»: me uno a su grupo (después de rodarLibre, que deja todo como al entrar)
    soltadoRef.current = false;
    setJuntosCon(modo === 'juntos' ? uid : null);
    // «Su entreno»: hago su mismo entreno, en el mismo punto y enganchado al suyo
    const amigo = conectados.ciclistas.find((c) => c.uid === uid);
    setSiguiendo(modo === 'entreno' && !corre ? { uid, nombre: amigo?.nombre ?? 'tu amigo' } : null);
  };

  // ---- Cambiar de circuito sobre la marcha (al cruzar la meta) ----
  const [circuitoSiguiente, setCircuitoSiguiente] = useState<string | null>(null);
  const cambiosCircuitoRef = useRef<[number, string][]>([]);
  const vueltaCambioRef = useRef(0);
  const elegirSiguienteCircuito = (id: string | null) => {
    vueltaCambioRef.current = Math.floor(distanciaRef.current / LONGITUD_VUELTA_M);
    // Sin haber empezado a grabar (p. ej. te has equivocado de circuito) se cambia ya, sin esperar a la meta
    if (!grabacion.hayDatos && id && id !== circuitoId) {
      vueltaCambioRef.current = -1;
      cambiosCircuitoRef.current = [];
    }
    setCircuitoSiguiente(id === circuitoId ? null : id);
  };
  useEffect(() => {
    if (!enRecorrido || !circuitoSiguiente) return;
    const vuelta = Math.floor(distanciaRef.current / LONGITUD_VUELTA_M);
    if (vuelta <= vueltaCambioRef.current) return;
    // Meta cruzada: al circuito nuevo, en su salida (más lo que ya se ha pasado de la línea)
    const sobra = distanciaRef.current - vuelta * LONGITUD_VUELTA_M;
    const id = circuitoSiguiente;
    setCircuitoSiguiente(null);
    pasarACircuito(id, sobra);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grabacion.distanciaM, enRecorrido, circuitoSiguiente]);

  /**
   * Pasa a otro circuito en el punto `sobra` de su vuelta (en su meta o al girar en un cruce): lo
   * grabado sigue en la misma actividad; los tramos, el fantasma y las grupetas empiezan de nuevo.
   */
  const pasarACircuito = (id: string, sobra: number) => {
    // Soy el anfitrión de una quedada: aviso al grupo (en la sala que dejo) para que venga conmigo
    if (soyAnfitrionRef.current && quedadaRef.current) {
      void salida.anunciarCambioCircuito(id, sobra);
      traigoGrupoRef.current = { hasta: Date.now() + 60000, modo: quedadaRef.current.modo, suministros: quedadaRef.current.suministros };
    }
    elegirCircuito(id);
    inicioCircuitoRef.current = { id, s: sobra };
    setAdelanto(sobra - grabacion.distanciaM);
    cronoRef.current.cancelar();
    setTramosActivos([]);
    botsRef.current = [
      // Los acompañantes se vienen contigo al circuito nuevo
      ...botsRef.current.filter((b) => b.acompana),
      ...(grupetasAlEmpezar && salida.estado === 'fuera'
        ? RITMOS_GRUPETA.flatMap(({ pct }, i) =>
            crearGrupeta(vatiosGrupeta(perfil.ftp, pct), sobra + LONGITUD_VUELTA_M * (0.2 + 0.3 * i), 0),
          )
        : []),
    ];
    setVersionBots((v) => v + 1);
    decididoGrupetasRef.current = false;
    setFantasmaActivo(false);
    cambiosCircuitoRef.current.push([Date.now(), id]);
    // A la salida en grupo del circuito nuevo
    if (salida.estado !== 'fuera') {
      void salida.salir().then(() => {
        if (nombreVisible) void salida.unirse(nombreVisible, circuitoPorId(id).sala);
      });
    }
  };

  // ---- Cruces: a 600 m de uno se puede elegir girar a otro circuito ----
  /** Dónde (m) se entró en el circuito actual: para contar las vueltas del velódromo. */
  const inicioCircuitoRef = useRef<{ id: string; s: number } | null>(null);
  const [eleccionCruce, setEleccionCruce] = useState<{ km: number; lado: 'izquierda' | 'derecha' } | null>(null);
  const enLaVuelta = ((distanciaRef.current % LONGITUD_VUELTA_M) + LONGITUD_VUELTA_M) % LONGITUD_VUELTA_M;
  // Velódromo: sus salidas solo se abren cada N vueltas (contadas desde que se entra en él)
  const cadaVueltas = circuitoPorId(circuitoId).salidaCadaVueltas ?? 0;
  if (!enRecorrido) inicioCircuitoRef.current = null;
  else if (inicioCircuitoRef.current?.id !== circuitoId) inicioCircuitoRef.current = { id: circuitoId, s: distanciaRef.current };
  const vueltasDentro = (s: number) => (s - (inicioCircuitoRef.current?.s ?? 0)) / LONGITUD_VUELTA_M + 0.05;
  const salidaAbierta = (metros: number) => {
    if (!cadaVueltas) return true;
    const v = Math.floor(vueltasDentro(distanciaRef.current + metros));
    return v >= cadaVueltas && v % cadaVueltas === 0;
  };
  /** Velódromo: vueltas dadas y cuántas faltan para que se abra la salida (0: abierta en esta). */
  const infoVelodromo = cadaVueltas && enRecorrido
    ? (() => {
        const hechas = Math.max(0, Math.floor(vueltasDentro(distanciaRef.current)));
        const faltan = hechas >= cadaVueltas && hechas % cadaVueltas === 0 ? 0 : cadaVueltas - (hechas % cadaVueltas);
        return { hechas, faltan };
      })()
    : null;
  // Pegado a otro («siempre juntos») no se gira: el ritmo y el camino los marca él. El anfitrión de la
  // quedada sí (aunque vaya pegado): el grupo se viene con él
  const proximoCruce = pegadoRef.current && !soyAnfitrionRef.current
    ? null
    : (CRUCES[circuitoId] ?? [])
        .map((c) => ({ cruce: c, metros: c.km * 1000 - enLaVuelta }))
        .find((c) => c.metros > 0 && c.metros <= 600 && salidaAbierta(c.metros)) ?? null;
  // ---- Sitios para parar (gasolinera, cafetería, bar, fisio): aviso a 600 m, «Parar» o «Seguir» ----
  // Tú sigues pedaleando: solo tu ciclista se echa al arcén, entra y vuelve donde le toca
  const [pararEn, setPararEn] = useState<number | null>(null);
  /** Sitio al que se dijo «Seguir»: su aviso se quita (hasta la vuelta siguiente). */
  const [seguidoEn, setSeguidoEn] = useState<number | null>(null);
  const [dentroParada, setDentroParada] = useState<{ km: number; desde: number } | null>(null);
  const proximaParada =
    pegadoRef.current || dentroParada || !enRecorrido || !suministrosOk
      ? null
      : ((PARADAS[circuitoId] ?? [])
          .map((p) => ({ parada: p, metros: p.km * 1000 - enLaVuelta }))
          .find((x) => x.metros > -30 && x.metros <= AVISO_PARADA_M) ?? null);
  // Pasado el sitio al que se dijo «Seguir», su aviso vuelve a valer para la vuelta siguiente
  useEffect(() => {
    if (seguidoEn !== null && proximaParada?.parada.km !== seguidoEn) setSeguidoEn(null);
  });
  // Al llegar al sitio elegido, se entra; si se pasa de largo (o deja de tocar), se olvida
  useEffect(() => {
    if (pararEn === null) return;
    if (!proximaParada || proximaParada.parada.km !== pararEn) {
      setPararEn(null);
      return;
    }
    if (proximaParada.metros <= 12) {
      setDentroParada({ km: pararEn, desde: Date.now() });
      setPararEn(null);
    }
  });
  // Dentro como mucho 40 s: si no se elige nada, se sale solo
  useEffect(() => {
    if (!dentroParada) return;
    const id = setTimeout(() => setDentroParada(null), 40_000);
    return () => clearTimeout(id);
  }, [dentroParada]);
  useEffect(() => {
    if (!enRecorrido) {
      setPararEn(null);
      setDentroParada(null);
    }
  }, [enRecorrido]);
  const paradaDentro = dentroParada ? (PARADAS[circuitoId] ?? []).find((p) => p.km === dentroParada.km) ?? null : null;

  // Giro en curso: a 40 m del cruce elegido, el 3D empieza a preparar la curva por el ramal
  const [giroCruce, setGiroCruce] = useState<{ s: number; lado: 1 | -1; destino: string; km: number } | null>(null);
  // Al llegar al circuito nuevo, su escena aparece con un fundido (el nombre del circuito)
  const [llegadaCruce, setLlegadaCruce] = useState<string | null>(null);
  useEffect(() => {
    if (!llegadaCruce) return;
    const id = setTimeout(() => setLlegadaCruce(null), 8000);
    return () => clearTimeout(id);
  }, [llegadaCruce]);
  useEffect(() => {
    if (!eleccionCruce) {
      if (giroCruce) setGiroCruce(null);
      return;
    }
    if (giroCruce?.km === eleccionCruce.km || !proximoCruce || proximoCruce.cruce.km !== eleccionCruce.km) return;
    if (proximoCruce.metros > 40) return;
    const destino = proximoCruce.cruce[eleccionCruce.lado];
    if (!destino) return;
    setGiroCruce({
      s: distanciaRef.current + proximoCruce.metros,
      lado: eleccionCruce.lado === 'derecha' ? 1 : -1,
      destino: circuitoPorId(destino.circuito).nombre,
      km: eleccionCruce.km,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eleccionCruce, proximoCruce?.metros]);
  useEffect(() => {
    if (!enRecorrido || !eleccionCruce) return;
    const pasado = enLaVuelta - eleccionCruce.km * 1000;
    // Se cambia de circuito al final del ramal (el 3D ya ha hecho la curva y el fundido a negro)
    if (pasado < 0 || (pasado < CRUCE_CAMBIO_M && giroCruce)) return;
    const elegido = eleccionCruce;
    setEleccionCruce(null);
    setGiroCruce(null);
    const salidaCruce = (CRUCES[circuitoId] ?? []).find((c) => c.km === elegido.km)?.[elegido.lado];
    // Se gira solo si se acaba de pasar el cruce (si no, p. ej. tras un salto, se olvida la elección)
    if (salidaCruce && pasado < 150) {
      setLlegadaCruce(circuitoPorId(salidaCruce.circuito).nombre);
      pasarACircuito(salidaCruce.circuito, salidaCruce.km * 1000 + pasado);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grabacion.distanciaM, enRecorrido]);

  /** Entrar a una salida programada: a su circuito y, si ya hay alguien rodando, a su lado. */
  const entrarProgramada = (circuito: string) => {
    const circ = circuitoPorId(circuito);
    // Si la salida programada que empieza ahora la creé yo, soy el anfitrión de la quedada
    const ahora = Date.now();
    creadorProgramadaRef.current = programadas.lista.some(
      (p) => p.circuito === circ.id && p.autorUid === programadas.miUid && ahora > p.hora - 15 * 60000 && ahora < p.hora + 2 * 3600000,
    );
    const alguien = conectados.ciclistas.find((c) => c.sala === circ.sala);
    if (alguien) rodarJuntoA(alguien.uid, circ.sala);
    else {
      elegirCircuito(circ.id);
      rodarLibre();
    }
  };

  // Dónde empieza cada intervalo (segundos de la grabación): serán las vueltas en Strava
  const cortesRef = useRef<number[]>([]);
  // Bloques principales (los de trabajo y los largos) para sus medias en el resumen
  const bloquesRef = useRef<[number, number, number][]>([]);
  /** Desde `desde` (s) manda este entrenamiento: se quitan los cortes de lo que ya no se hará. */
  const apuntarCortes = (desde: number, tramos: Tramo[] | null) => {
    const quedan = cortesRef.current.filter((k) => k < desde);
    quedan.push(desde);
    if (tramos) {
      for (const t of tramos) quedan.push(desde + t.inicio);
      quedan.push(desde + duracionTotal(tramos));
    }
    cortesRef.current = quedan;
    // Lo que no se llegó a hacer, fuera; el bloque a medias, hasta aquí
    const bloques = bloquesRef.current
      .filter(([inicio]) => inicio < desde)
      .map(([inicio, duracion, w]): [number, number, number] => [inicio, Math.min(duracion, desde - inicio), w]);
    if (tramos) {
      // Principales: los que van cerca del más duro del entreno (también las series en rampa, por
      // su media: p. ej. «Tempo alto progresivo», del 84 al 90 %), los constantes de 10′ o más y los
      // libres (tests); fuera calentamiento, vuelta a la calma y recuperaciones
      const media = (t: Tramo) => (t.desde + t.hasta) / 2;
      const maximo = Math.max(0, ...tramos.filter((t) => !t.libre).map(media));
      // Rampas que no cuentan: la primera y la última (calentamiento y vuelta a la calma) y las que
      // empiezan o acaban muy por debajo del más duro
      const rampaFuera = (t: Tramo, i: number) =>
        t.desde !== t.hasta && (i === 0 || i === tramos.length - 1 || Math.min(t.desde, t.hasta) < maximo * 0.85);
      for (const [i, t] of tramos.entries()) {
        const principal = t.libre
          ? t.duracion >= 60
          : (!rampaFuera(t, i) && media(t) >= maximo * 0.85) || (t.desde === t.hasta && t.duracion >= 600);
        if (principal && t.duracion >= 30)
          bloques.push([desde + t.inicio, t.duracion, t.libre ? 0 : Math.round((media(t) * perfil.ftp) / 100)]);
      }
    }
    bloquesRef.current = bloques.slice(0, 60);
  };

  /** «✏️ Modificar antes de empezar»: entreno abierto en el editor rápido. */
  const [modificando, setModificando] = useState<Entrenamiento | null>(null);
  const empezarEntreno = (e: Entrenamiento) => {
    if (corre) {
      window.alert('Los entrenamientos guiados van por vatios y son para la bici. Para hacer uno, elige «🚴 Bici» arriba, en el inicio.');
      return;
    }
    const tramos = desplegar(e.bloques);
    trazaRef.current = [];
    mantenerPantallaEncendida();
    cortesRef.current = [];
    bloquesRef.current = [];
    apuntarCortes(0, tramos);
    sesionRef.current = { nombres: [] };
    companerosRef.current = new Set();
    logrosSesionRef.current = sesionLogrosVacia();
    cambiosCircuitoRef.current = [[Date.now(), CIRCUITO.id]];
    setCircuitoSiguiente(null);
    apuntarEnSesion(e);
    setSiguiendo(null);
    setEntrenoActivo({ entreno: e, tramos, total: duracionTotal(tramos), inicioS: 0 });
    setIntensidad(100);
    setTerminado(null);
    setEnRecorrido(true);
  };

  /** Otro entrenamiento dentro de la misma sesión (todo acaba en una sola actividad). */
  const encadenarEntreno = (e: Entrenamiento) => {
    const tramos = desplegar(e.bloques);
    trazaRef.current = [];
    apuntarEnSesion(e);
    setSiguiendo(null);
    setEntrenoActivo({ entreno: e, tramos, total: duracionTotal(tramos), inicioS: grabacion.segundos });
    setIntensidad(100);
    apuntarCortes(grabacion.segundos, tramos);
  };

  /**
   * Salta al segundo `fin` del entreno (el final del calentamiento o del bloque en curso), sin
   * cambiar el entreno. Las vueltas y los bloques ya hechos se quedan (el que estaba a medias, hasta
   * aquí); los que faltan se adelantan.
   */
  const saltarHasta = (fin: number) => {
    const a = entrenoActivo;
    if (!a) return;
    // Enganchado al entreno de un amigo: manda él (si no, el salto se desharía al momento)
    if (siguiendo) {
      setAvisoQuedada(`🏋️ Los bloques los mueve ${siguiendo.nombre} (el que marca el entreno)`);
      return;
    }
    const ahoraS = grabacion.segundos;
    if (fin <= 0 || ahoraS - a.inicioS >= fin) return;
    const inicio = ahoraS - fin;
    const adelanto = a.inicioS - inicio;
    setEntrenoActivo({ ...a, inicioS: inicio });
    cortesRef.current = [
      ...cortesRef.current.filter((k) => k < ahoraS),
      ahoraS,
      ...a.tramos.filter((t) => t.inicio > fin).map((t) => inicio + t.inicio),
      inicio + a.total,
    ];
    bloquesRef.current = bloquesRef.current.flatMap(([i, d, w]): [number, number, number][] =>
      i >= ahoraS ? [[i - adelanto, d, w]] : i + d > ahoraS ? (ahoraS - i >= 30 ? [[i, ahoraS - i, w]] : []) : [[i, d, w]],
    );
  };
  const saltarCalentamiento = () => entrenoActivo && saltarHasta(finCalentamiento(entrenoActivo.tramos));
  /**
   * ⏮ Bloque atrás: vuelve al principio del bloque anterior (en la recuperación tras el 4.º de un 4×12,
   * repite el de 12′: un 5.º sin cambiar de entreno). Lo hecho se queda; el entreno se alarga.
   */
  const bloqueAtras = () => {
    const a = entrenoActivo;
    if (!a) return;
    if (siguiendo) {
      setAvisoQuedada(`🏋️ Los bloques los mueve ${siguiendo.nombre} (el que marca el entreno)`);
      return;
    }
    const ahora = grabacion.segundos;
    const t = ahora - a.inicioS;
    const k = a.tramos.findIndex((x) => t >= x.inicio && t < x.inicio + x.duracion);
    const destino = k > 0 ? a.tramos[k - 1].inicio : 0;
    const inicio = ahora - destino;
    const cortesAntes = cortesRef.current.filter((c) => c < ahora);
    const bloquesAntes = bloquesRef.current.flatMap(([i, d, w]): [number, number, number][] =>
      i + d <= ahora ? [[i, d, w]] : i < ahora && ahora - i >= 30 ? [[i, ahora - i, w]] : [],
    );
    apuntarCortes(inicio, a.tramos);
    cortesRef.current = [...cortesAntes, ahora, ...cortesRef.current.filter((c) => c > ahora)];
    bloquesRef.current = [...bloquesAntes, ...bloquesRef.current.filter(([i]) => i >= ahora)];
    setEntrenoActivo({ ...a, inicioS: inicio });
  };
  /** Pasa al bloque siguiente (una serie que se hace eterna o un descanso demasiado largo). */
  const saltarBloque = () => {
    const a = entrenoActivo;
    if (!a) return;
    const t = grabacion.segundos - a.inicioS;
    const actual = a.tramos.find((x) => t >= x.inicio && t < x.inicio + x.duracion);
    if (actual) saltarHasta(actual.inicio + actual.duracion);
  };

  // Vatios y pulso de cada segundo del entreno guiado, para dibujarlos sobre su gráfica
  const trazaRef = useRef<{ t: number; w?: number; hr?: number }[]>([]);
  useEffect(() => {
    const a = entrenoActivo;
    if (!a || !grabacion.corriendo) return;
    trazaRef.current.push({ t: grabacion.segundos - a.inicioS, w: actualRef.current.potencia, hr: actualRef.current.pulso });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grabacion.segundos]);

  /** Al acabar un entrenamiento, seguir rodando libre (el rodillo vuelve a seguir la pendiente). */
  const seguirLibre = () => {
    setSiguiendo(null);
    apuntarCortes(grabacion.segundos, null);
    setEntrenoActivo(null);
  };

  // ---- 🏋️ «Su entreno»: el mismo entreno que un amigo, a la vez (cada uno a su FTP) ----
  // Quien hace un entreno lo publica en la sala (`entrenos/{uid}`: el entreno, el segundo en el que va,
  // si avanza y la intensidad); quien se une lo carga en ese mismo punto y lo va siguiendo: si el amigo
  // pausa o salta un bloque, se ajusta igual; si yo pauso, al seguir vuelvo a engancharme a él.
  const [siguiendo, setSiguiendo] = useState<{ uid: string; nombre: string } | null>(null);
  // Un «tic» por segundo en el recorrido (la grabación no avanza en pausa y hay que seguir al amigo)
  const [relojSeguir, setRelojSeguir] = useState(0);
  useEffect(() => {
    if (!enRecorrido) return;
    const id = intervalo(() => setRelojSeguir((n) => n + 1), 1000);
    return () => quitarIntervalo(id);
  }, [enRecorrido]);
  const [entrenoLider, setEntrenoLider] = useState<EntrenoPublicado | null>(null);
  /** Si ya llegó su entreno alguna vez (para saber cuándo lo ha dejado). */
  const recibidoLiderRef = useRef(false);
  /** Desde cuándo no llega su entreno (0: sí llega) y si ya lo he estado siguiendo. */
  const nuloDesdeRef = useRef(0);
  const seguirDesdeRef = useRef(false);
  useEffect(() => {
    nuloDesdeRef.current = 0;
    seguirDesdeRef.current = false;
  }, [siguiendo?.uid]);
  useEffect(() => {
    setEntrenoLider(null);
    recibidoLiderRef.current = false;
    if (!siguiendo || !enRecorrido || salida.estado !== 'dentro') return;
    return salida.escucharEntreno(siguiendo.uid, setEntrenoLider);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siguiendo?.uid, enRecorrido, salida.estado]);

  /** Segundo del entreno en el que va ahora el amigo (con lo que ha avanzado desde el último dato). */
  const posicionLider = (e: EntrenoPublicado) =>
    e.pos + (e.corre ? Math.max(0, Math.min(60, (Date.now() + salida.desfaseServidor - e.t) / 1000)) : 0);

  /** Carga su entreno (o vuelve a engancharme a él) cada segundo. */
  useEffect(() => {
    if (!siguiendo || !enRecorrido) return;
    const e = entrenoLider;
    if (!e) {
      // Lo ha terminado o se ha ido: sigo yo con el entreno donde estaba (tras 45 s: al cambiar de
      // circuito hay un momento en que no está en ninguna sala)
      if (recibidoLiderRef.current || seguirDesdeRef.current) {
        nuloDesdeRef.current ||= Date.now();
        if (Date.now() - nuloDesdeRef.current > 45000) {
          setAvisoQuedada(`🏋️ ${siguiendo.nombre} ya no está con el entreno: sigues tú solo`);
          setSiguiendo(null);
        }
      }
      return;
    }
    nuloDesdeRef.current = 0;
    recibidoLiderRef.current = true;
    const ahora = grabacion.segundos;
    const posL = posicionLider(e);
    const a = entrenoActivoRef.current;
    if (!a || a.entreno.id !== e.id) {
      let def: unknown = null;
      try {
        def = JSON.parse(e.def);
      } catch {
        def = null;
      }
      const ent = validar(def);
      if (!ent) {
        setAvisoQuedada(`No se pudo cargar el entreno de ${siguiendo.nombre}`);
        setSiguiendo(null);
        return;
      }
      const entreno: Entrenamiento = { ...ent, id: e.id };
      const tramos = desplegar(entreno.bloques);
      const inicio = Math.round(ahora - posL);
      // Las vueltas y bloques desde ahora (lo que hizo él antes de unirme no cuenta como mío)
      const cortesAntes = cortesRef.current.filter((k) => k < ahora);
      const bloquesAntes = bloquesRef.current.filter(([i, d]) => i + d <= ahora);
      apuntarCortes(inicio, tramos);
      cortesRef.current = [...cortesAntes, ahora, ...cortesRef.current.filter((k) => k > ahora)];
      bloquesRef.current = [...bloquesAntes, ...bloquesRef.current.filter(([i]) => i >= ahora)];
      trazaRef.current = [];
      apuntarEnSesion(entreno);
      setEntrenoActivo({ entreno, tramos, total: duracionTotal(tramos), inicioS: inicio });
      // Cada uno lleva su propia intensidad: al unirme empiezo al 100 % (la de él no me afecta)
      setIntensidad(100);
      seguirDesdeRef.current = true;
      setAvisoQuedada(`🏋️ Entreno de ${siguiendo.nombre}: «${entreno.nombre}», a la vez y a tu FTP`);
      return;
    }
    seguirDesdeRef.current = true;
    // Mismo entreno: si nos hemos separado más de 2 s (pausa, bloque saltado…), me engancho otra vez
    if (Math.abs(ahora - a.inicioS - posL) > 2) setEntrenoActivo({ ...a, inicioS: Math.round(ahora - posL) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siguiendo, enRecorrido, entrenoLider, grabacion.segundos, relojSeguir]);

  // Publicar mi entreno en la sala (para que se unan a él): al cambiar algo y cada 30 s
  const publicadoRef = useRef<{ clave: string; pos: number; t: number } | null>(null);
  useEffect(() => {
    if (!enRecorrido || salida.estado !== 'dentro') {
      publicadoRef.current = null;
      return;
    }
    const a = entrenoActivo;
    if (!a) {
      if (publicadoRef.current) void salida.publicarEntreno(null);
      publicadoRef.current = null;
      return;
    }
    const pos = grabacion.segundos - a.inicioS;
    const corre = grabacion.corriendo;
    const clave = `${a.entreno.id}|${corre}|${intensidad}`;
    const p = publicadoRef.current;
    const ahora = Date.now();
    // Donde me verían los demás con el último dato publicado
    const esperada = p ? p.pos + (corre ? (ahora - p.t) / 1000 : 0) : 0;
    if (p && p.clave === clave && Math.abs(esperada - pos) < 3 && ahora - p.t < 30000) return;
    publicadoRef.current = { clave, pos, t: ahora };
    void salida.publicarEntreno({
      def: JSON.stringify(a.entreno),
      id: a.entreno.id || a.entreno.nombre,
      pos,
      corre,
      int: intensidad,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enRecorrido, salida.estado, entrenoActivo, grabacion.segundos, grabacion.corriendo, intensidad, relojSeguir]);

  // ---- 🤖 Bots del anfitrión ----
  // Si voy con alguien (hago su entreno, «siempre juntos» o la quedada que lleva él), veo sus bots y no
  // pongo los míos, hasta que me suelte o se vaya. Si no voy con nadie, publico los míos cada 3 s para
  // que los vea quien vaya conmigo.
  const jefeBotsUid = (() => {
    if (!enRecorrido || salida.estado !== 'dentro') return null;
    const yo = salida.miUid;
    const c = siguiendo?.uid ?? juntosCon ?? (juntosQuedada && quedada && quedada.anfitrion !== yo ? quedada.anfitrion : null);
    return c && c !== yo && presentes.some((p) => p.uid === c) ? c : null;
  })();
  const jefeBotsNombre = jefeBotsUid ? (presentes.find((p) => p.uid === jefeBotsUid)?.nombre ?? 'tu amigo') : null;
  useEffect(() => {
    if (!jefeBotsUid) return;
    // Mis bots fuera (las grupetas compartidas de la sala se quedan) y, en su lugar, los suyos
    botsRef.current = botsRef.current.filter((b) => b.sim || b.lider?.sim);
    setVersionBots((v) => v + 1);
    const dejar = salida.escucharBots(jefeBotsUid, (x) => {
      const remotos = botsDelAnfitrion(
        botsRef.current.filter((b) => b.remoto),
        x,
      );
      botsRef.current = [...botsRef.current.filter((b) => !b.remoto), ...remotos];
      setVersionBots((v) => v + 1);
    });
    return () => {
      dejar();
      botsRef.current = botsRef.current.filter((b) => !b.remoto);
      setVersionBots((v) => v + 1);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jefeBotsUid, circuitoId]);
  useEffect(() => {
    if (!enRecorrido || salida.estado !== 'dentro' || jefeBotsUid) {
      void salida.publicarBots(null);
      return;
    }
    const publicar = () => {
      const mios = botsRef.current.filter((b) => !b.sim && !b.lider?.sim && !b.remoto);
      void salida.publicarBots(mios.length && hayOtrosRef.current ? fichaBotsAnfitrion(mios, botsRef.current) : null);
    };
    publicar();
    const id = intervalo(publicar, 3000);
    return () => quitarIntervalo(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enRecorrido, salida.estado, jefeBotsUid, circuitoId]);

  /** Guarda la sesión y vuelve al inicio con el resumen. */
  const terminar = async (escena: EscenaFinal | null = null) => {
    const activo = entrenoActivo;
    const sesion = sesionRef.current;
    sesionRef.current = { nombres: [] };
    const entreno = grabacion.finalizar();
    borrarSesionEnCurso();
    if (entreno) {
      entreno.resumen.circuito = circuitoId;
      if (corre) entreno.resumen.deporte = 'correr';
      if (cambiosCircuitoRef.current.length > 1) entreno.resumen.circuitos = cambiosCircuitoRef.current;
      const vueltas = muestrasDeCortes(entreno.muestras, cortesRef.current);
      if (vueltas.length) entreno.resumen.vueltas = vueltas;
      if (bloquesRef.current.length) entreno.resumen.bloques = bloquesRef.current;
      if (companerosRef.current.size) entreno.resumen.companeros = [...companerosRef.current].slice(0, 20);
      const ls = logrosSesionRef.current;
      if (ls.completados.length) entreno.resumen.entrenosCompletados = [...ls.completados];
      if (ls.tricoach) entreno.resumen.tricoach = ls.tricoach;
      if (Object.keys(ls.vueltas).length) entreno.resumen.vueltasCircuito = { ...ls.vueltas };
      if (ls.records) entreno.resumen.recordsMejorados = ls.records;
      if (ls.maxGrupo) entreno.resumen.maxGrupo = ls.maxGrupo;
      const cadencia = mejorHoraCadencia(entreno.muestras);
      if (cadencia) entreno.resumen.mejorHoraCadencia = Math.round(cadencia * 10) / 10;
      if (nutricionSesionRef.current.length) entreno.resumen.nutricion = [...nutricionSesionRef.current];
      const mejores = mejoresVatios(entreno.muestras);
      if (mejores.length) entreno.resumen.mejores = mejores.map((m): [number, number] => [m.s, m.w]);
      entreno.resumen.ftp = perfil.ftp;
    }
    const segundosConAmigo = segundosAmigoRef.current;
    const completados = logrosSesionRef.current.completados.length;
    segundosAmigoRef.current = 0;
    nutricionSesionRef.current = [];
    setEfecto(null);
    // Tiempo a rueda (rebufo): al resumen y, si voy en grupo, al chat para que lo vean todos
    const rueda = Math.round(segundosRuedaRef.current);
    if (entreno && rueda >= 1) {
      entreno.resumen.segundosRueda = rueda;
      if (salida.estado === 'dentro') {
        const { pct, titulo } = tituloRueda(rueda, entreno.resumen.duracionS);
        void salida.enviarMensaje(
          `🏁 He terminado: ${(entreno.resumen.distanciaM / 1000).toFixed(1).replace('.', ',')} km y ${formatearTiempo(rueda)} a rueda (${Math.round(pct)} %). ${titulo}`,
        );
      }
    }
    soltarPantalla();
    setEnRecorrido(false);
    setEntrenoActivo(null);
    setPantalla('inicio');
    if (!entreno) return;
    // Los tests creados por el usuario usan el cálculo del test de rampa
    const test = activo?.entreno.categoria === 'test' || activo?.entreno.estimaFtp ? activo.entreno : sesion.test;
    const est =
      test?.estimaFtp ??
      (test?.categoria === 'test' ? { ventanaS: 60, factor: 0.75, texto: '75 % de tu mejor minuto' } : undefined);
    const w = est ? Math.round(mejorMedia(entreno, est.ventanaS) * est.factor) : 0;
    // Sin test: si el 95 % de tu mejor 20′ de hoy supera tu FTP, se sugiere subirlo
    const mejor20 = entreno.resumen.mejores?.find(([seg]) => seg === 1200)?.[1] ?? 0;
    const ftpPor20 = Math.round(mejor20 * 0.95);
    const ftpSugerido =
      est && w > 0
        ? { w, texto: est.texto }
        : ftpPor20 > perfil.ftp
          ? { w: ftpPor20, texto: '95 % de tu mejor media de 20′ de hoy: puede que tu FTP haya subido' }
          : undefined;
    const nombreEntreno = sesion.nombres.length ? [...new Set(sesion.nombres)].join(' + ') : undefined;
    if (nombreEntreno) entreno.resumen.nombre = nombreEntreno.slice(0, 120);
    const tss = tssDe(entreno.muestras, perfil.ftp);
    if (tss !== undefined) entreno.resumen.tss = tss;
    // RideCoins de la sesión (ya fuera del recorrido: leer el historial tarda un momento)
    const anteriores = await listarEntrenos().catch(() => []);
    const monedas = calcularMonedas(entreno.muestras, entreno.inicio, {
      ftp: perfil.ftp,
      entrenosCompletados: completados,
      segundosConAmigo,
      anteriores,
      corre,
    });
    // Huella del análisis de pulso, para compararla con la próxima vez que se haga lo mismo
    const huella = analizarFc(entreno.muestras, entreno.resumen.bloques, anteriores)?.huella;
    if (huella)
      entreno.resumen.fc = {
        clave: huella.clave,
        ef: Math.round(huella.ef * 1000) / 1000,
        ...(huella.otras ? { otras: huella.otras.map((o) => ({ clave: o.clave, ef: Math.round(o.ef * 1000) / 1000 })) } : {}),
      };
    entreno.resumen.monedas = monedas.total;
    if (monedas.detalle.length) entreno.resumen.monedasDetalle = monedas.detalle;
    setTerminado({ entreno, error: null, ftpSugerido, nombreEntreno, escena });
    try {
      await guardarEntreno(entreno);
      setVersionHistorial((v) => v + 1);
    } catch (e) {
      setTerminado({ entreno, error: e instanceof Error ? e.message : String(e), ftpSugerido, nombreEntreno, escena });
    }
  };

  // ---- Guardado automático: si la web se cierra a mitad de sesión, se puede retomar ----
  const [sesionPendiente, setSesionPendiente] = useState<SesionEnCurso | null>(leerSesionEnCurso);
  const guardarSesionRef = useRef(() => {});
  guardarSesionRef.current = () => {
    const g = grabacion.instantanea();
    if (!g) return;
    const activo = entrenoActivoRef.current;
    guardarSesionEnCurso({
      guardada: Date.now(),
      grabacion: g,
      circuito: circuitoId,
      adelanto: adelantoRef.current,
      cortes: cortesRef.current,
      bloques: bloquesRef.current,
      cambiosCircuito: cambiosCircuitoRef.current,
      nombres: sesionRef.current.nombres,
      companeros: [...companerosRef.current],
      segundosRueda: segundosRuedaRef.current,
      logros: logrosSesionRef.current,
      entreno: activo ? { entreno: activo.entreno, inicioS: activo.inicioS, intensidad } : undefined,
    });
  };
  useEffect(() => {
    if (!enRecorrido) return;
    const guardar = () => guardarSesionRef.current();
    // Cada 10 s y, sobre todo, en cuanto la web pasa a segundo plano (notificación, otra app…)
    const id = intervalo(guardar, 10000);
    const alOcultar = () => {
      if (document.visibilityState === 'hidden') guardar();
    };
    document.addEventListener('visibilitychange', alOcultar);
    window.addEventListener('pagehide', guardar);
    return () => {
      quitarIntervalo(id);
      document.removeEventListener('visibilitychange', alOcultar);
      window.removeEventListener('pagehide', guardar);
    };
  }, [enRecorrido]);

  /** Vuelve al recorrido con la sesión guardada, en pausa, donde se quedó. */
  const retomarSesion = () => {
    const p = sesionPendiente;
    if (!p) return;
    setSesionPendiente(null);
    mantenerPantallaEncendida();
    elegirCircuito(p.circuito);
    grabacion.restaurar(p.grabacion);
    setAdelanto(p.adelanto);
    cortesRef.current = p.cortes ?? [];
    bloquesRef.current = p.bloques ?? [];
    cambiosCircuitoRef.current = p.cambiosCircuito?.length ? p.cambiosCircuito : [[Date.now(), p.circuito]];
    sesionRef.current = { nombres: p.nombres ?? [] };
    companerosRef.current = new Set(p.companeros ?? []);
    logrosSesionRef.current = { ...sesionLogrosVacia(), ...p.logros };
    ruedaAlEntrarRef.current = p.segundosRueda ?? 0;
    setCircuitoSiguiente(null);
    if (p.entreno) {
      const tramos = desplegar(p.entreno.entreno.bloques);
      setEntrenoActivo({ entreno: p.entreno.entreno, tramos, total: duracionTotal(tramos), inicioS: p.entreno.inicioS });
      setIntensidad(p.entreno.intensidad ?? 100);
    } else setEntrenoActivo(null);
    setTerminado(null);
    setEnRecorrido(true);
  };
  const descartarSesionPendiente = () => {
    if (!window.confirm('¿Borrar la sesión sin terminar? Se perderá lo grabado.')) return;
    borrarSesionEnCurso();
    setSesionPendiente(null);
  };

  /** Sale del recorrido; si hay algo grabado, pregunta antes de descartarlo. */
  // Con algo grabado, «Salir» pregunta: guardar y salir, salir sin guardar o seguir rodando
  // (Daniel, 30-12: le dio a Salir en vez de Terminar y perdió el entreno)
  const [preguntaSalir, setPreguntaSalir] = useState(false);
  const salirRecorrido = () => {
    if (grabacion.hayDatos) {
      setPreguntaSalir(true);
      return;
    }
    salirSinGuardar();
  };
  const salirSinGuardar = () => {
    setPreguntaSalir(false);
    if (grabacion.hayDatos) {
      // Se queda una copia 12 h: en el inicio sale «Tienes un entrenamiento sin terminar» por si fue sin querer
      guardarSesionRef.current();
      setSesionPendiente(leerSesionEnCurso());
    } else borrarSesionEnCurso();
    grabacion.descartar();
    soltarPantalla();
    setEnRecorrido(false);
    setEntrenoActivo(null);
  };

  // ---- Avisos de compatibilidad ----
  const sinBluetooth = !bluetoothDisponible();
  const sinHttps = typeof window !== 'undefined' && !window.isSecureContext;
  const hayErg = sensores.ftms.tieneControl || rodilloAnt.tieneControl;

  const tarjetas: { fuente: Fuente; titulo: string; detalle: string }[] = corre ? [
    { fuente: 'cinta', titulo: 'Cinta de correr', detalle: 'Cintas con Bluetooth FTMS (las que van con Zwift, Kinomap o MyWhoosh). Cierra antes la app de la cinta' },
    { fuente: 'hr', titulo: 'Pulsómetro', detalle: 'Heart Rate · servicio 0x180D' },
  ] : [
    { fuente: 'ftms', titulo: 'Rodillo inteligente', detalle: 'FTMS o Tacx FE-C (Flow, Vortex, Neo…)' },
    { fuente: 'pm', titulo: 'Potenciómetro', detalle: 'Pedales o bielas con potencia (Favero, Garmin…): dan vatios y cadencia' },
    // Los pedales con potenciómetro no salen aquí (no se anuncian como sensor de cadencia): van en «Potenciómetro»
    { fuente: 'csc', titulo: 'Sensor velocidad/cadencia', detalle: 'Sensor suelto de cadencia o velocidad. ¿Pedales con potencia? Conéctalos en «Potenciómetro»' },
    { fuente: 'hr', titulo: 'Pulsómetro', detalle: 'Heart Rate · servicio 0x180D' },
  ];

  const volver = () => setPantalla('inicio');
  // Corriendo, el mismo personaje sin bici
  const avatarRecorrido = useMemo(() => (corre ? { ...perfil.avatar, corre: true } : perfil.avatar), [perfil.avatar, corre]);

  // ---- RideCoins: saldo (lo ganado en el historial menos lo gastado), tienda y nutrición ----
  const [ganadas, setGanadas] = useState(0);
  // Sesiones guardadas (null: aún no se sabe): sin ninguna, sale el asistente de primera vez
  const [numSesiones, setNumSesiones] = useState<number | null>(null);
  const [verAsistente, setVerAsistente] = useState(() => !asistenteVisto());
  useEffect(() => {
    let vivo = true;
    listarEntrenos()
      .then((lista) => {
        if (!vivo) return;
        setGanadas(monedasGanadas(lista));
        setNumSesiones(lista.length);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [versionHistorial, usuario?.uid]);
  // RideCoins que me ha regalado el administrador desde su panel (`regalos/{uid}`)
  const [regaloNube, setRegaloNube] = useState(0);
  useEffect(() => {
    setRegaloNube(0);
    if (!usuario) return;
    return escucharMisRegalos(usuario.uid, setRegaloNube);
  }, [usuario?.uid]);
  // Firebase gratis admite 100 conexiones a la vez: con la web en segundo plano 2 min y sin estar
  // rodando, se suelta la conexión; al volver (o al entrar a rodar) se retoma sola en un momento.
  const desconectadoRef = useRef(false);
  useEffect(() => {
    let id: ReturnType<typeof setTimeout> | undefined;
    const revisar = () => {
      clearTimeout(id);
      if (document.hidden && !enRecorrido) {
        id = setTimeout(() => {
          void cargarFirebase().then(({ fb }) => {
            fb.goOffline(fb.db);
            desconectadoRef.current = true;
          });
        }, 2 * 60 * 1000);
      } else if (desconectadoRef.current) {
        desconectadoRef.current = false;
        void cargarFirebase().then(({ fb }) => fb.goOnline(fb.db));
      }
    };
    revisar();
    document.addEventListener('visibilitychange', revisar);
    return () => {
      clearTimeout(id);
      document.removeEventListener('visibilitychange', revisar);
    };
  }, [enRecorrido]);
  // La conexión con Strava va con la cuenta: conectada en un aparato, conectada en todos
  useEffect(() => {
    if (!usuario) return;
    return sincronizarStravaConNube(usuario.uid);
  }, [usuario?.uid]);
  const saldo = Math.max(0, ganadas + (perfil.despensa?.regalo ?? 0) + regaloNube - (perfil.despensa?.gastado ?? 0));
  /** Solo el administrador: RideCoins de regalo para probar la tienda y las paradas. */
  const regalarmeMonedas = (n: number) => {
    const p = perfilRef.current;
    const d = normalizarDespensa(p.despensa);
    cambiarPerfil({ ...p, despensa: { ...d, regalo: (d.regalo ?? 0) + n } });
  };
  // Los primeros 10.000 de regalo se le ponen solos al administrador (después, con el botón de la tienda).
  // Tras sincronizar con la nube: si ya los tenía en otro aparato, la mezcla se queda con el mayor.
  // Mis mejores tiempos en las subidas: si el navegador los perdió, se recuperan de la tabla del grupo
  useEffect(() => {
    if (sync.tipo === 'ok') void recuperarMisMarcas();
  }, [sync.tipo]);
  useEffect(() => {
    if (soyAdmin && sync.tipo === 'ok' && !perfil.despensa?.regalo) regalarmeMonedas(10000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soyAdmin, sync.tipo]);
  const comprarNutricion = (id: IdNutricion) => {
    if (saldo < nutricionPorId(id).precio) return;
    cambiarPerfil({ ...perfil, despensa: comprar(perfil.despensa, id) });
  };
  /** Compra material (y, desde el editor, lo pone en el ciclista en el mismo cambio). */
  const comprarMaterialRef = useRef((_id: string, _avatar?: Partial<Avatar>) => {});
  comprarMaterialRef.current = (id: string, avatar?: Partial<Avatar>) => {
    const m = materialPorId(id);
    if (!m || saldo < m.precio) return;
    const p = perfilRef.current;
    cambiarPerfil({ ...p, avatar: { ...p.avatar, ...avatar }, despensa: comprarMaterial(p.despensa, id) });
  };
  const comprarEquipacionRef = useRef((_id: string) => {});
  comprarEquipacionRef.current = (id: string) => {
    const e = equipacionTiendaPorId(id);
    if (!e || saldo < e.precio) return;
    const p = perfilRef.current;
    cambiarPerfil({ ...p, avatar: { ...p.avatar, ...ponerEquipacion(id) }, despensa: comprarEquipacion(p.despensa, id) });
  };
  /** Ropa y zapatillas de correr: se compran (si hace falta) y se ponen. */
  const comprarCorrerRef = useRef((_id: string) => {});
  comprarCorrerRef.current = (id: string) => {
    const prenda = prendaCorrer(id);
    const p = perfilRef.current;
    if (!prenda || (!tieneCorrer(p.despensa, id) && saldo < prenda.precio)) return;
    cambiarPerfil({ ...p, avatar: { ...p.avatar, ...ponerCorrer(p.avatar, id) }, despensa: comprarCorrer(p.despensa, id) });
  };
  // Lo que ya se llevaba antes de existir la tienda se regala (sin gastar RideCoins). Con cuenta,
  // después de sincronizar: antes, el perfil podía ser el de por defecto (navegador sin datos)
  useEffect(() => {
    // Sin cuenta (pantalla de entrar) tampoco: cambiar aquí el perfil lo marcaría como «más nuevo» y, al
    // entrar, el perfil por defecto pisaría el de la nube (FTP, peso, ciclista…)
    if (!usuario || sync.tipo !== 'ok') return;
    const a = perfil.avatar;
    const usados = [`bici:${a.modelo}`, `ruedas:${a.ruedas}`, `casco:${a.cascoModelo}`];
    const d = regalarMaterial(perfil.despensa, usados);
    if ((d.material?.length ?? 0) !== (perfil.despensa?.material?.length ?? 0)) cambiarPerfil({ ...perfil, despensa: d });
    // Solo al abrir la web y al entrar con la cuenta (después, lo elegido ya se ha comprado)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario?.uid, sync.tipo]);
  const tomarNutricion = (n: Nutricion) => {
    if (existencias(perfil.despensa, n.id) <= 0 || pegadoRef.current || !suministrosOkRef.current) return;
    if (efecto && Date.now() < efecto.hasta) return;
    cambiarPerfil({ ...perfil, despensa: tomar(perfil.despensa, n.id) });
    nutricionSesionRef.current.push(n.id);
    setEfecto({ id: n.id, hasta: Date.now() + n.duracionS * 1000 });
  };
  /** En un sitio del recorrido: se compra y se toma en el acto (sustituye al efecto que hubiera). */
  const comprarEnParada = (n: Nutricion) => {
    if (saldo < n.precio || pegadoRef.current || !suministrosOkRef.current) return;
    cambiarPerfil({ ...perfil, despensa: tomar(comprar(perfil.despensa, n.id), n.id) });
    nutricionSesionRef.current.push(n.id);
    setEfecto({ id: n.id, hasta: Date.now() + n.duracionS * 1000 });
    setDentroParada(null);
  };
  // El efecto se acaba solo (el reloj `ahora` repinta cada segundo)
  const efectoActivo =
    efecto && ahora < efecto.hasta ? { n: nutricionPorId(efecto.id), restanteS: Math.ceil((efecto.hasta - ahora) / 1000) } : null;
  // Cada pantalla se abre desde arriba (si no, al cambiar se quedaba a media página)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pantalla]);
  const instalacion = useInstalar();

  const cabecera = (
      <header className="barra-superior">
        <button className="marca" onClick={volver}>
          <span className="marca-icono" aria-hidden>
            RC
          </span>
          <span className="marca-texto">
            <span className="marca-nombre">
              <span className="marca-ride">Ride</span>Crew
            </span>
            <span className="marca-by">by TriCoach</span>
          </span>
        </button>
        <div className="barra-acciones">
          {usuario && soyAdmin && (
            <button
              className={`boton-secundario boton-admin${pantalla === 'admin' ? ' en-pantalla' : ''}`}
              onClick={() => setPantalla('admin')}
              title={altasNuevas ? `Panel del administrador: ${altasNuevas} cuentas nuevas` : 'Panel del administrador'}
            >
              🛡️
              {altasNuevas > 0 && <span className="globo-nuevas">{altasNuevas}</span>}
            </button>
          )}
          {usuario && (
            <button
              className={`boton-secundario boton-cuenta${pantalla === 'cuenta' ? ' en-pantalla' : ''}`}
              onClick={() => setPantalla('cuenta')}
              title={`Sesión iniciada: ${usuario.email}`}
            >
              👤 {usuario.nombre.split(' ')[0]}
            </button>
          )}
          {instalacion.disponible && (
            <button
              className="boton-secundario boton-instalar"
              onClick={() => void instalacion.instalar()}
              title="Crea un acceso directo en el escritorio y abre RideCrew en su propia ventana"
            >
              ⬇️ Instalar RideCrew
            </button>
          )}
          {usuario && (
            <button className={`boton-secundario${pantalla === 'ajustes' ? ' en-pantalla' : ''}`} onClick={() => setPantalla('ajustes')}>
              ⚙️ Ajustes
            </button>
          )}
        </div>
      </header>
  );
  const avisoBluetooth = (sinBluetooth || sinHttps) && (
    <div className="banner-error">
      {sinHttps
        ? 'Web Bluetooth necesita que la página se abra por HTTPS (o desde localhost).'
        : 'Este navegador no soporta Web Bluetooth. Usa Chrome en PC/Mac/Android o Bluefy en iPad/iPhone.'}
    </div>
  );

  // Sin cuenta no se puede usar la web: solo se ve la pantalla para entrar o crear la cuenta
  // (en desarrollo, `?sincuenta` la salta para probar pantallas sin Firebase; no existe en la web publicada)
  const pruebaSinCuenta = import.meta.env.DEV && new URLSearchParams(location.search).has('sincuenta');
  if (!usuario && !pruebaSinCuenta) {
    return (
      <div className="app">
        {cabecera}
        {avisoBluetooth}
        {cargandoCuenta ? (
          <section className="pantalla">
            <p className="detalle">Comprobando la sesión…</p>
          </section>
        ) : (
          <PantallaCuenta usuario={null} cargando={false} sync={sync} onRefrescar={() => void refrescarUsuario()} onVolver={volver} obligatoria />
        )}
      </div>
    );
  }

  return (
    <div className="app">
      {cabecera}
      {avisoBluetooth}

      {/* ================= INICIO ================= */}
      {modificando && (
        <ModificarEntreno
          entreno={modificando}
          ftp={perfil.ftp}
          onCerrar={() => setModificando(null)}
          onGuardarMio={(e) => guardarPropiosCompartidos([...propios, e])}
          onEmpezar={(e) => {
            setModificando(null);
            empezarEntreno(e);
          }}
        />
      )}
      {pantalla === 'inicio' && (
        <>
          {sesionPendiente && !enRecorrido && (
            <section className="aviso-retomar">
              <span>
                <strong>⏯️ Tienes un entrenamiento sin terminar</strong>
                {formatearTiempo(Math.round(sesionPendiente.grabacion.acumuladoMs / 1000))} ·{' '}
                {(sesionPendiente.grabacion.distancia / 1000).toFixed(1).replace('.', ',')} km
                {sesionPendiente.entreno ? ` · ${sesionPendiente.entreno.entreno.nombre}` : ''}. Conecta el rodillo y
                retómalo donde lo dejaste.
              </span>
              <div className="aviso-retomar-botones">
                <button className="boton-principal" onClick={retomarSesion}>
                  Retomar
                </button>
                <button className="boton-secundario" onClick={descartarSesionPendiente}>
                  Descartar
                </button>
              </div>
            </section>
          )}
          {terminado && (
            <ResumenEntreno
              entreno={terminado.entreno}
              errorGuardado={terminado.error}
              ftpSugerido={terminado.ftpSugerido}
              ftpActual={perfil.ftp}
              nombreEntreno={terminado.nombreEntreno}
              onAceptarFtp={(w) => cambiarPerfil({ ...perfil, ftp: w })}
              onCerrar={() => setTerminado(null)}
              escena={terminado.escena}
              colores={{ maillot: perfil.avatar.maillot, piel: perfil.avatar.piel, pelo: perfil.avatar.colorPelo }}
            />
          )}

          {!cargandoCuenta && !usuario && (
            <section className="aviso-cuenta">
              <span>
                <strong>Crea tu cuenta gratis</strong> y tendrás tu historial, tu ciclista y tu FTP en todos tus dispositivos.
              </span>
              <button className="boton-principal" onClick={() => setPantalla('cuenta')}>
                Entrar o crear cuenta
              </button>
            </section>
          )}
          {/* Con cuenta, primero se mira la nube: si el navegador perdió lo guardado, tus datos vuelven solos */}
          {usuario && sync.tipo === 'sincronizando' && numSesiones === 0 && (
            <p className="aviso-recuperando" role="status">
              ☁️ Recuperando tus datos de la nube…
            </p>
          )}
          {/* El único sitio donde se elige deporte: dispositivos, ropa y vestuario lo siguen */}
          <div className="selector-deporte" role="group" aria-label="¿Bici o correr?">
            <button className={corre ? '' : 'activo'} aria-pressed={!corre} onClick={() => setDeporte('bici')}>
              🚴 Bici
            </button>
            <button className={corre ? 'activo' : ''} aria-pressed={corre} onClick={() => setDeporte('correr')}>
              🏃 Correr
            </button>
          </div>
          {verAsistente && !corre && numSesiones === 0 && !enRecorrido && (!usuario || sync.tipo === 'ok' || sync.tipo === 'error') && (
            <AsistenteInicio
              conexiones={
                <div className="rejilla-conexion">
                  {tarjetas
                    .filter((t) => t.fuente === 'ftms' || t.fuente === 'pm')
                    .map(({ fuente, titulo, detalle }) => (
                      <TarjetaConexion
                        key={fuente}
                        titulo={titulo}
                        detalle={detalle}
                        info={conexiones[fuente]}
                        deshabilitado={sinBluetooth}
                        recordado={sensores[fuente].recordado}
                        onConectarRecordado={() => void sensores[fuente].conectar(true)}
                        onConectar={() => void sensores[fuente].conectar()}
                        onDesconectar={() => sensores[fuente].desconectar()}
                        onBuscarTodos={() => void sensores[fuente].conectar(false, true)}
                      />
                    ))}
                </div>
              }
              rodilloListo={potenciaSensores.valor !== undefined}
              perfil={perfil}
              onCambiarPerfil={cambiarPerfil}
              onRodarLibre={() => {
                setVerAsistente(false);
                rodarLibre();
              }}
              onTest={() => {
                setVerAsistente(false);
                const test = CATALOGO.find((e) => e.id === 'test-rampa');
                if (test) empezarEntreno(test);
              }}
              onEntrenoCorto={() => {
                setVerAsistente(false);
                const corto = CATALOGO.find((e) => e.categoria === 'rapido');
                if (corto) empezarEntreno(corto);
              }}
              onCerrar={() => setVerAsistente(false)}
            />
          )}
          <section className="inicio-cabecera">
            <div className="tarjeta-ciclista">
              <Suspense fallback={<div className="vista-previa-avatar pequena cargando">Cargando…</div>}>
                {/* Mientras se rueda no se dibuja: serían dos escenas 3D a la vez (en iPad no hay memoria) */}
                {enRecorrido ? (
                  <div className="vista-previa-avatar pequena" />
                ) : (
                  <VistaPreviaAvatar avatar={avatarRecorrido} className="pequena" />
                )}
              </Suspense>
              <div className="tarjeta-ciclista-datos">
                <h2>{corre ? 'Tu corredor' : 'Tu ciclista'}</h2>
                <p className="detalle">
                  {corre ? '' : `FTP ${perfil.ftp} W · `}{perfil.pesoKg} kg
                </p>
                <button className="boton-principal" onClick={() => setPantalla('avatar')}>
                  Personalizar
                </button>
              </div>
            </div>
            <ResumenAcumulado version={versionHistorial} onVerHistorial={() => setPantalla('historial')} />
          </section>

          <PanelSalida
            conectados={conectados.ciclistas}
            error={conectados.error}
            nombre={nombreVisible}
            onCambiarNombre={setNombreSalida}
            onRodarJunto={rodarJuntoA}
          />

          <PanelProgramadas
            lista={programadas.lista}
            miUid={programadas.miUid}
            error={programadas.error}
            nombre={nombreVisible}
            circuitoPorDefecto={circuitoId}
            rodandoEnSala={(sala) => conectados.ciclistas.filter((c) => c.sala === sala).length}
            onCrear={(d) => programadas.crear({ ...d, nombre: nombreVisible })}
            onApuntarme={(id, si) => programadas.apuntarme(id, nombreVisible, si)}
            onBorrar={programadas.borrar}
            onEntrar={entrarProgramada}
          />

          <HoyTeToca version={versionHistorial} onEmpezar={empezarEntreno} onModificar={setModificando} onVerCalendario={() => setPantalla('calendario')} />

          <CircuitoElegido elegido={circuitoId} grupetas={grupetasAlEmpezar} onCambiar={() => setPantalla('circuitos')} />

          <div className="fila-ayuda-inicio">{!verAsistente && <Ayuda clave="inicio" />}</div>
          <section className="acciones-principales">
            <button className="accion accion-libre" onClick={rodarLibre}>
              <span className="accion-icono" aria-hidden>{corre ? '🏃' : '🏞️'}</span>
              <strong>{corre ? 'Correr libre' : 'Rodar libre'}</strong>
              <span>
                {circuitoPorId(circuitoId).nombre}, {longitudDe(circuitoPorId(circuitoId)) / 1000} km:{' '}
                {corre ? 'corres a la velocidad que marque tu cinta' : 'el rodillo se endurece con las subidas'}
              </span>
            </button>
            {/* Los entrenos guiados van por vatios: solo en bici */}
            {!corre && <button className="accion accion-entrenos" onClick={() => setPantalla('entrenamientos')}>
              <span className="accion-icono" aria-hidden>📈</span>
              <strong>Entrenamientos</strong>
              <span>Sesiones guiadas en modo ERG por categorías</span>
            </button>}
            {!corre && <button className="accion accion-crear" onClick={() => setPantalla('crear')}>
              <span className="accion-icono" aria-hidden>✏️</span>
              <strong>Crea tus entrenamientos</strong>
              <span>Diseña tus propias series</span>
            </button>}
            <button className="accion accion-tienda" onClick={() => setPantalla('tienda')}>
              <span className="accion-icono" aria-hidden><Moneda /></span>
              <strong>Tienda · {saldo.toLocaleString('es-ES')} RideCoins</strong>
              <span>Gana RideCoins rodando y cámbialos por geles, ruedas, cascos, bicis más rápidas y equipaciones</span>
            </button>
            <button className="accion accion-rankings" onClick={() => setPantalla('rankings')}>
              <span className="accion-icono" aria-hidden>🏆</span>
              <strong>Rankings</strong>
              <span>Quién suma más km, horas y desnivel, y los récords de cada subida</span>
            </button>
            <button className="accion accion-resumenes" onClick={() => setPantalla('resumenes')}>
              <span className="accion-icono" aria-hidden>📊</span>
              <strong>Resúmenes</strong>
              <span>Tu mes y tu año: totales, lo más destacado y para compartir</span>
            </button>
            <button className="accion accion-calendario" onClick={() => setPantalla('calendario')}>
              <span className="accion-icono" aria-hidden>📅</span>
              <strong>Calendario</strong>
              <span>Lo que has rodado cada día y planifica tu semana o tu mes</span>
            </button>
            <button className="accion accion-historial" onClick={() => setPantalla('historial')}>
              <span className="accion-icono" aria-hidden>🗂️</span>
              <strong>Historial</strong>
              <span>Todas tus sesiones y datos acumulados</span>
            </button>
          </section>

          <section className="panel">
            <div className="cabecera-panel">
              <h2>Dispositivos</h2>
              {/* Solo el administrador (y en desarrollo, para las pruebas) */}
              {(soyAdmin || import.meta.env.DEV) && (
                <label className="casilla">
                  <input
                    type="checkbox"
                    checked={demoVatios !== null}
                    onChange={(e) => setDemoVatios(e.target.checked ? 180 : null)}
                  />
                  Modo demostración (sin {corre ? 'cinta' : 'rodillo'})
                </label>
              )}
            </div>
            <div className="rejilla-conexion">
              {tarjetas.map(({ fuente, titulo, detalle }) => (
                <TarjetaConexion
                  key={fuente}
                  titulo={titulo}
                  detalle={detalle}
                  info={conexiones[fuente]}
                  deshabilitado={sinBluetooth}
                  recordado={sensores[fuente].recordado}
                  onConectarRecordado={() => void sensores[fuente].conectar(true)}
                  // Llamada directa en el clic: requestDevice exige gesto del usuario
                  onConectar={() => void sensores[fuente].conectar()}
                  onDesconectar={() => sensores[fuente].desconectar()}
                  onBuscarTodos={() => void sensores[fuente].conectar(false, true)}
                />
              ))}
            </div>
            {usbDisponible() && !corre && (
              <div className="rejilla-conexion">
                <TarjetaConexion
                  titulo="Rodillo ANT+ (adaptador USB)"
                  detalle="Para rodillos que solo se dejan controlar por ANT+ FE-C (p. ej. Elite B+). Cierra Zwift antes."
                  info={{
                    estado: conexionAnt.estado === 'buscando' ? 'conectando' : conexionAnt.estado,
                    nombre: conexionAnt.nombre,
                    error:
                      conexionAnt.error ??
                      (conexionAnt.estado === 'buscando' ? 'Adaptador listo: pedalea para que el rodillo se despierte…' : null),
                  }}
                  deshabilitado={false}
                  onConectar={() => void rodilloAnt.conectar()}
                  onDesconectar={() => rodilloAnt.desconectar()}
                />
              </div>
            )}
            {!corre && <div className="cambios-virtuales">
              <label className="casilla">
                <input
                  type="checkbox"
                  checked={cambiosVirtuales}
                  onChange={(e) => setCambiosVirtuales(e.target.checked)}
                />
                <span>
                  <strong>Cambios virtuales</strong> · para rodillos con un solo piñón (Zwift Cog): 24 marchas como en
                  Zwift. Se cambia con los mandos Zwift Click, con las flechas ↑/↓ o en la pantalla.
                </span>
              </label>
              {cambiosVirtuales && (
                <div className="rejilla-conexion">
                  <TarjetaConexion
                    titulo="Mando Zwift derecho"
                    detalle="Zwift Click: «+» sube marcha y «B» baja"
                    info={conexionMandos[0]}
                    deshabilitado={sinBluetooth}
                    onConectar={() => void mandos[0].conectar()}
                    onDesconectar={() => mandos[0].desconectar()}
                  />
                  <TarjetaConexion
                    titulo="Mando Zwift izquierdo (opcional)"
                    detalle="Zwift Click v2: «−» baja marcha. Necesita haberlo desbloqueado ese día abriendo Zwift."
                    info={conexionMandos[1]}
                    deshabilitado={sinBluetooth}
                    onConectar={() => void mandos[1].conectar()}
                    onDesconectar={() => mandos[1].desconectar()}
                  />
                </div>
              )}
              {cambiosVirtuales && (
                <p className="detalle">
                  Con el mando derecho basta: <strong>«+» sube</strong> y <strong>«B» baja</strong>. El izquierdo («−»)
                  solo funciona si ese día has abierto Zwift un momento para desbloquearlo. Los cambios virtuales
                  necesitan un rodillo inteligente que mida la cadencia; en los entrenamientos ERG no hacen nada.
                </p>
              )}
            </div>}
            <div className="rejilla-metricas compacta">
              {!corre && <Metrica
                etiqueta="Vatios"
                valor={potencia.valor}
                unidad="W"
                fuente={potencia.valor !== undefined ? potencia.fuente : undefined}
                estimada={esEstimada}
              />}
              {!corre && <Metrica etiqueta="Cadencia" valor={cadencia.valor} unidad="rpm" fuente={cadencia.fuente} />}
              <Metrica etiqueta="Velocidad" valor={velocidad.valor} unidad="km/h" decimales={1} fuente={velocidad.fuente} />
              <Metrica etiqueta="Pulso" valor={pulso.valor} unidad="ppm" fuente={pulso.fuente} />
            </div>
          </section>

        </>
      )}

      {/* ================= OTRAS PANTALLAS ================= */}
      {pantalla === 'avatar' && (
        <EditorAvatar
          perfil={perfil}
          onCambiar={cambiarPerfil}
          avatarRechazado={salida.avatarRechazado}
          onVolver={volver}
          saldo={saldo}
          onComprarMaterial={(id, avatar) => comprarMaterialRef.current(id, avatar)}
          onComprarEquipacion={(id) => comprarEquipacionRef.current(id)}
          onComprarCorrer={(id) => comprarCorrerRef.current(id)}
          corre={corre}
          graficosNuevos={graficos === 'nuevos'}
          nombre={nombreVisible}
        />
      )}

      {pantalla === 'rankings' && <PantallaRankings onVolver={volver} />}
      {pantalla === 'admin' && soyAdmin && <PantallaAdmin onVolver={volver} onVisto={() => setAltasNuevas(0)} />}
      {pantalla === 'tienda' && (
        <PantallaTienda
          saldo={saldo}
          despensa={perfil.despensa}
          onRegalo={soyAdmin ? () => regalarmeMonedas(10000) : undefined}
          onComprar={comprarNutricion}
          onVolver={volver}
          avatar={perfil.avatar}
          onMaterial={(m) => {
            const poner: Partial<Avatar> =
              m.tipo === 'bici'
                ? { modelo: m.valor as Avatar['modelo'] }
                : m.tipo === 'ruedas'
                  ? { ruedas: m.valor as Avatar['ruedas'] }
                  : { cascoModelo: m.valor as Avatar['cascoModelo'] };
            if (tieneMaterial(perfil.despensa, m.tipo, m.valor)) {
              cambiarPerfil({ ...perfil, avatar: { ...perfil.avatar, ...poner } });
              return;
            }
            if (!window.confirm(`¿Comprar ${m.nombre} por ${m.precio} RideCoins? Te lo pones ya y es tuyo para siempre.`)) return;
            comprarMaterialRef.current(m.id, poner);
          }}
          onCorrer={(p) => {
            if (!tieneCorrer(perfil.despensa, p.id) && !window.confirm(`¿Comprar ${p.nombre} por ${p.precio} RideCoins? Te lo pones ya y es tuyo para siempre.`)) return;
            comprarCorrerRef.current(p.id);
          }}
          onEquipacion={(e) => {
            if (tieneEquipacion(perfil.despensa, e.id)) {
              cambiarPerfil({ ...perfil, avatar: { ...perfil.avatar, ...ponerEquipacion(e.id) } });
              return;
            }
            if (!window.confirm(`¿Comprar la equipación «${e.nombre}» por ${e.precio} RideCoins? Te la pones ya y es tuya para siempre.`)) return;
            comprarEquipacionRef.current(e.id);
          }}
        />
      )}
      {pantalla === 'resumenes' && <PantallaResumenes onVolver={volver} />}
      {pantalla === 'circuitos' && (
        <PantallaCircuitos
          elegido={circuitoId}
          onElegir={elegirCircuito}
          grupetas={grupetasAlEmpezar}
          onGrupetas={setGrupetasAlEmpezar}
          ftp={perfil.ftp}
          onRodar={() => {
            setPantalla('inicio');
            rodarLibre();
          }}
          onVolver={volver}
        />
      )}

      {pantalla === 'entrenamientos' && avisoWW > 0 && (
        <div className="aviso aviso-strava" onClick={() => setAvisoWW(0)}>
          🛡️ {avisoWW === 1 ? 'Entreno de Weekend Warriors guardado' : `${avisoWW} entrenos de Weekend Warriors guardados`} en tus entrenamientos («Mío», empiezan por «WW ·»). Elige uno y ¡a rodar!
        </div>
      )}
      {pantalla === 'entrenamientos' && (
        <PantallaEntrenamientos
          deAmigos={compartidos.amigos}
          errorAmigos={compartidos.error}
          onGuardarCopia={guardarCopia}
          soyAdmin={soyAdmin}
          onBorrarCompartido={compartidos.borrar}
          onBorrarPropio={(e) => guardarPropiosCompartidos(propios.filter((x) => x.id !== e.id))}
          entrenamientos={todosLosEntrenos}
          ftp={perfil.ftp}
          onCambiarFtp={(ftp) => cambiarPerfil({ ...perfil, ftp })}
          hayErg={hayErg}
          onEmpezar={empezarEntreno}
          onModificar={setModificando}
          onVolver={volver}
          tricoach={tricoach}
          onCompartir={compartirEntreno}
          compartidosMios={compartidos.misCompartidos}
        />
      )}

      {pantalla === 'crear' && (
        <EditorEntrenamientos
          propios={propios}
          ftp={perfil.ftp}
          onGuardar={guardarPropiosCompartidos}
          compartidos={compartidos.misCompartidos}
          onCompartir={compartirEntreno}
          onDejarDeCompartir={compartidos.dejarDeCompartir}
          onProbar={empezarEntreno}
          onVolver={volver}
        />
      )}

      {pantalla === 'cuenta' && (
        <PantallaCuenta
          usuario={usuario}
          cargando={cargandoCuenta}
          sync={sync}
          onRefrescar={() => {
            void refrescarUsuario();
            if (usuario) void sincronizar(usuario.uid);
          }}
          onVolver={volver}
          onCerrarSesion={cerrarSesionSegura}
        />
      )}

      {pantalla === 'calendario' && (
        <PantallaCalendario
          version={versionHistorial}
          entrenamientos={todosLosEntrenos}
          tricoach={tricoach.entrenos}
          onEmpezar={empezarEntreno}
          onModificar={setModificando}
          onVolver={volver}
        />
      )}

      {pantalla === 'historial' && (
        <section className="pantalla">
          <div className="cabecera-pantalla">
            <button className="boton-volver" onClick={volver}>
              ← Inicio
            </button>
            <h2>Historial</h2>
            <Ayuda clave="historial" />
          </div>
          <Historial version={versionHistorial} onBorrado={() => setVersionHistorial((v) => v + 1)} />
        </section>
      )}

      {pantalla === 'ajustes' && (
        <section className="pantalla">
          <div className="cabecera-pantalla">
            <button className="boton-volver" onClick={volver}>
              ← Inicio
            </button>
            <h2>Ajustes</h2>
            <Ayuda clave="ajustes" />
          </div>
          {avisoStrava && (
            <div className="aviso aviso-strava" onClick={() => setAvisoStrava(null)}>
              {avisoStrava}
            </div>
          )}
          <PanelFtp perfil={perfil} onCambiar={cambiarPerfil} />
          <PanelStrava />
          <section className="panel">
            <h2>Gráficos del recorrido</h2>
            <label className="selector-calidad">
              Tipo
              <select
                value={graficos}
                onChange={(e) => {
                  const g = e.target.value as Graficos;
                  setGraficos(g);
                  guardarGraficos(g);
                }}
              >
                <option value="clasicos">Clásicos</option>
                <option value="nuevos">Nuevos (en pruebas)</option>
              </select>
            </label>
            <label className="selector-calidad">
              Calidad
              <select value={calidad} onChange={(e) => cambiarCalidad(e.target.value as Calidad)}>
                <option value="alta">Alta (ordenador)</option>
                <option value="media">Media (tablets y móviles)</option>
              </select>
            </label>
            <label className="selector-calidad">
              Cielo y luz
              <select
                value={eleccionCielo}
                onChange={(e) => {
                  const v = e.target.value as EleccionCielo;
                  setEleccionCielo(v);
                  guardarEleccionCielo(v);
                }}
              >
                <option value="auto">Según la hora ({CIELOS.find((c) => c.id === cieloSegunHora())?.nombre.toLowerCase()} ahora)</option>
                {CIELOS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
          </section>
          {conexiones.ftms.estado === 'conectado' && (
            <ControlesRodillo rodillo={sensores.ftms} rango={rango} onModo={(p) => (pendienteRef.current = p)} />
          )}
          <section className="panel">
            <h2>Pausa automática</h2>
            <label className="casilla">
              <input type="checkbox" checked={autoPausa} onChange={(e) => setAutoPausa(e.target.checked)} />
              Pausar la sesión si dejas de pedalear 5 segundos y seguir sola al volver a pedalear
            </label>
            <p className="detalle">
              Así, si paras a beber o a por algo, ese rato no baja tu velocidad media ni cuenta en Strava. En las
              bajadas solo se pausa si la bici casi se para.
            </p>
          </section>
          <section className="panel">
            <h2>Vatios y cadencia</h2>
            <p className="detalle">
              Si tienes varios sensores a la vez (p. ej. un rodillo Van Rysel D100, que no mide la cadencia, y unos
              pedales o bielas con potenciómetro), elige de dónde se coge cada dato. En automático, los vatios
              salen de los pedales si están conectados y la cadencia, de los pedales, el sensor o el rodillo.
            </p>
            <label className="selector-calidad">
              Vatios
              <select
                value={fuentes.vatios}
                onChange={(e) => setFuentes((f) => ({ ...f, vatios: e.target.value as FuenteVatios }))}
              >
                <option value="auto">Automático</option>
                <option value="rodillo">Del rodillo</option>
                <option value="pedales">De los pedales o bielas</option>
              </select>
            </label>
            <label className="selector-calidad">
              Cadencia
              <select
                value={fuentes.cadencia}
                onChange={(e) => setFuentes((f) => ({ ...f, cadencia: e.target.value as FuenteCadencia }))}
              >
                <option value="auto">Automático</option>
                <option value="pedales">De los pedales o bielas</option>
                <option value="sensor">Del sensor de cadencia</option>
                <option value="rodillo">Del rodillo</option>
              </select>
            </label>
          </section>
          <AjustesSensorCsc ajustes={ajustes} onCambiar={setAjustes} />
          <RegistroLog entradas={log} onLimpiar={() => setLog([])} />
          <Creditos />
        </section>
      )}

      {/* ================= RECORRIDO 3D ================= */}
      {enRecorrido && (
        <Suspense
          fallback={
            <div className="recorrido">
              <div className="recorrido-cargando">Cargando el recorrido…</div>
            </div>
          }
        >
          <VistaRecorrido
            key={circuitoId}
            circuito={{
              actual: circuitoId,
              siguiente: circuitoSiguiente,
              onElegir: elegirSiguienteCircuito,
              alMomento: !grabacion.hayDatos,
            }}
            fcMax={fcMaxima(perfil)}
            giro={giroCruce}
            llegadaCruce={llegadaCruce}
            parada={{
              aviso:
                proximaParada && proximaParada.metros > 12 && seguidoEn !== proximaParada.parada.km
                  ? {
                      ...INFO_PARADA[proximaParada.parada.tipo],
                      metros: proximaParada.metros,
                      parar: pararEn === proximaParada.parada.km,
                      onParar: (si: boolean) => {
                        setPararEn(si ? proximaParada.parada.km : null);
                        // «Seguir»: el aviso se quita del todo
                        if (!si) setSeguidoEn(proximaParada.parada.km);
                      },
                    }
                  : null,
              arcenKm: dentroParada?.km ?? (pararEn !== null && proximaParada && proximaParada.metros < 160 ? pararEn : null),
              dentro: paradaDentro
                ? {
                    ...INFO_PARADA[paradaDentro.tipo],
                    saldo,
                    menu: menuDe(paradaDentro.tipo),
                    onComprar: comprarEnParada,
                    onSalir: () => {
                      setPararEn(null);
                      setDentroParada(null);
                    },
                  }
                : null,
            }}
            velodromo={infoVelodromo}
            cruce={
              proximoCruce
                ? {
                    metros: proximoCruce.metros,
                    izquierda: proximoCruce.cruce.izquierda ? circuitoPorId(proximoCruce.cruce.izquierda.circuito).nombre : null,
                    derecha: proximoCruce.cruce.derecha ? circuitoPorId(proximoCruce.cruce.derecha.circuito).nombre : null,
                    eleccion: eleccionCruce?.km === proximoCruce.cruce.km ? eleccionCruce.lado : null,
                    onElegir: (lado) => setEleccionCruce(lado ? { km: proximoCruce.cruce.km, lado } : null),
                  }
                : null
            }
            avatar={avatarRecorrido}
            corre={corre}
            calidad={calidad}
            graficos={graficos}
            leerYo={() => ({
              distancia: distanciaRef.current,
              velocidad: pegadoRef.current ? pegadoRef.current.v * 3.6 : velVirtualRef.current,
              // Sin cadencia (rodillo que no la mide y sin sensor) se anima a una cadencia normal
              // mientras haya vatios, para que el ciclista no ruede con las piernas quietas
              cadencia:
                actualRef.current.cadencia ??
                ((actualRef.current.potencia ?? 0) > 0 && velVirtualRef.current > 3 ? 85 : 0),
              hayCadencia: actualRef.current.cadencia !== undefined,
              potencia: actualRef.current.potencia,
              potenciaEstimada: actualRef.current.potenciaEsEstimada,
              pulso: actualRef.current.pulso,
              rebufo: rebufoRef.current,
              segundosRueda: segundosRuedaRef.current,
              ftp: perfil.ftp,
            })}
            otros={[
              ...otrosCiclistas,
              ...botsRef.current.map((b) => ({
                uid: b.id,
                nombre: nombreBot(b),
                // El último del grupo de triatlón lleva el cartel con la distancia
                cartelDistancia: cartelBot(b, botsRef.current),
                carril: b.carril,
                avatar: b.avatar,
                distancia: b.s,
                velocidad: b.fisica.v * 3.6,
                // Parados (p. ej. los acompañantes cuando haces pausa) no pedalean
                cadencia: b.fisica.v > 1 ? 88 : 0,
                vatios: b.vatios,
              })),
              ...(fantasma ? [fantasma] : []),
            ]}
            bots={{
              // Cada grupeta aparece una vez (por su líder), con su id de grupo
              lista: [
                ...botsRef.current
                  .filter((b) => !b.lider && !b.acompana && !b.remoto)
                  .map((b) => ({
                    id: b.grupo ?? b.id,
                    vatios: b.vatios,
                    grupeta: !!b.grupo,
                    triatlon: !!b.triatlon,
                    ...(b.estrella ? { estrella: ESTRELLAS[b.estrella.id].boton } : {}),
                  })),
                ...botsRef.current
                  .filter((b) => b.acompana)
                  .slice(0, 1)
                  .map((b) => ({
                    id: GRUPO_ACOMPANANTES,
                    vatios: b.vatios,
                    grupeta: false,
                    acompanantes: b.acompana!.rebufo ? ('rebufo' as const) : ('compania' as const),
                  })),
              ],
              onAnadir: anadirBot,
              onAcompanantes: anadirAcompanantes,
              onTriatlon: anadirTriatlon,
              onVatiosTriatlon: vatiosTriatlon,
              vatiosTriatlonSugeridos: vatiosGrupeta(perfil.ftp, 80),
              onAnadirGrupeta: anadirGrupeta,
              ritmosGrupeta: RITMOS_GRUPETA.map((r) => ({ nombre: r.nombre, vatios: vatiosGrupeta(perfil.ftp, r.pct) })),
              onQuitar: quitarBot,
              estrellas: (Object.keys(ESTRELLAS) as IdEstrella[]).map((id) => ({
                id,
                boton: ESTRELLAS[id].boton,
                puesta: botsRef.current.some((b) => b.estrella?.id === id),
              })),
              onEstrella: alternarEstrella,
              bloqueados: jefeBotsNombre,
            }}
            segmentos={{
              activos: tramosActivos,
              resultado,
              onCerrarResultado: () => setResultado(null),
              enGrupo: salida.estado === 'dentro' && otrosCiclistas.length > 0,
            }}
            fantasma={{
              disponible: fantasmaDatos !== null,
              activo: fantasmaActivo,
              onAlternar: () => setFantasmaActivo((a) => !a),
              diferencia: diferenciaFantasma,
              esperando: fantasmaActivo && !vueltaEnMarcha,
            }}
            grabacion={grabacion}
            enSalida={salida.estado === 'dentro'}
            ftp={perfil.ftp}
            entrandoSalida={salida.estado === 'entrando'}
            errorSalida={salida.error}
            onUnirseSalida={unirseDesdeRecorrido}
            onJuntoA={ponerEnPunto}
            quedada={
              enQuedada
                ? {
                    anfitrion: quedada!.nombre,
                    soyAnfitrion,
                    modo: quedada!.modo,
                    suministros: quedada!.suministros,
                    onLibre: () => void salida.cambiarQuedada({ modo: 'libre' }),
                    onReagrupar: reagruparQuedada,
                    onSuministros: (si: boolean) => void salida.cambiarQuedada({ suministros: si }),
                    otros: presentes.filter((c) => c.uid !== salida.miUid).map((c) => ({ uid: c.uid, nombre: c.nombre })),
                    onPasarMando: pasarMando,
                  }
                : null
            }
            avisoQuedada={avisoQuedada}
            sinVatios={sinVatios}
            suEntreno={
              siguiendo
                ? { nombre: siguiendo.nombre, cargado: !!entrenoLider && entrenoActivo?.entreno.id === entrenoLider.id, onSoltar: () => setSiguiendo(null) }
                : null
            }
            juntos={
              enQuedada
                ? miembrosQuedada.length > 1
                  ? {
                      companeros: miembrosQuedada.filter((c) => c.uid !== salida.miUid).map((c) => c.nombre),
                      marcaRitmo: liderQuedada && liderQuedada.uid !== salida.miUid ? liderQuedada.nombre : null,
                      esperando: false,
                      onSoltar: () => setSueltoQuedada(true),
                    }
                  : null
                : juntosCon
                ? {
                    companeros: miembrosJuntos.filter((c) => c.uid !== salida.miUid).map((c) => c.nombre),
                    marcaRitmo: marcaRitmo && marcaRitmo.uid !== salida.miUid ? marcaRitmo.nombre : null,
                    esperando: !grupoActivo,
                    onSoltar: soltarJuntos,
                  }
                : null
            }
            emojis={{ mio: miEmoji, onEnviar: lanzarEmoji }}
            radio={{
              estado: radio,
              dj,
              onPoner: ponerEmisora,
              onOtra: () => radioRef.current?.otra(),
              onApagar: apagarRadio,
              onDj: setDj,
            }}
            voz={{
              estado: voz,
              disponible: salida.estado === 'dentro' && !!salida.miUid,
              bloqueado: microBloqueado,
              onEncender: encenderVoz,
              onApagar: () => apagarVoz(false),
              onSilenciar: (m: boolean) => vozRef.current?.silenciar(m),
            }}
            miNombre={nombreVisible}
            chat={{
              // Con el nivel de quien escribe, si está rodando y lo publica
              mensajes: salida.mensajes.map((m) => {
                const n = salida.ciclistas.find((c) => c.uid === m.uid)?.nivel;
                return typeof n === 'number' ? { ...m, nombre: conNivel(m.nombre, n) } : m;
              }),
              miUid: salida.miUid,
              rechazado: salida.chatRechazado,
              onEnviar: salida.enviarMensaje,
              onEnviarAudio: salida.enviarAudio,
            }}
            rodilloControlado={hayErg}
            demo={usarDemo ? (corre ? { vatios: demoKmh, onCambiar: setDemoKmh } : { vatios: demoVatios!, onCambiar: setDemoVatios }) : null}
            sensores={{
              lista: tarjetas.map(({ fuente, titulo, detalle }) => ({
                fuente,
                titulo,
                detalle,
                info: conexiones[fuente],
                recordado: sensores[fuente].recordado,
              })),
              deshabilitado: sinBluetooth,
              onConectar: (f, recordado) => void sensores[f as Fuente].conectar(recordado),
              onDesconectar: (f) => sensores[f as Fuente].desconectar(),
            }}
            marcha={
              cambiosVirtuales && !corre
                ? {
                    n: marcha,
                    total: MARCHAS.length,
                    onCambiar: cambiarMarcha,
                    // En un entrenamiento ERG manda el entrenamiento: la marcha no hace nada
                    activa: !(entrenoActivo && !tramoEn(entrenoActivo.tramos, grabacion.segundos - entrenoActivo.inicioS)?.libre),
                  }
                : null
            }
            palanca={
              palancaNovoForce(ajustes.presetId) !== null
                ? {
                    posicion: palancaNovoForce(ajustes.presetId)!,
                    onCambiar: (n) => setAjustes((a) => ({ ...a, presetId: presetNovoForce(n) })),
                  }
                : null
            }
            entreno={
              entrenoActivo
                ? {
                    ...entrenoActivo,
                    tramos: tramosEntreno,
                    segundos: grabacion.segundos - entrenoActivo.inicioS,
                    objetivoW,
                    horquilla,
                    onHorquilla: setHorquilla,
                    ftp: perfil.ftp,
                    erg: hayErg,
                    intensidad,
                    onIntensidad: (delta: number) => {
                      // Solo para mí: aunque haga el entreno de un amigo, a él no le cambia
                      setIntensidad(Math.max(50, Math.min(150, intensidad + delta)));
                    },
                    onBloqueAtras: bloqueAtras,
                    calentamientoS: finCalentamiento(entrenoActivo.tramos),
                    onSaltarCalentamiento: saltarCalentamiento,
                    onSaltarBloque: saltarBloque,
                    traza: trazaRef.current,
                    fcMax: fcMaxima(perfil),
                  }
                : null
            }
            entrenamientos={[...tricoach.entrenos, ...todosLosEntrenos]}
            onOtroEntreno={encadenarEntreno}
            onSeguirLibre={seguirLibre}
            onTerminar={(escena) => void terminar(escena)}
            nutricion={{
              despensa: NUTRICION_TIENDA.map((n) => ({ n, quedan: existencias(perfil.despensa, n.id) })),
              efecto: efectoActivo,
              bloqueada: pegadoRef.current
                ? 'Vas pegado al grupo: la nutrición no se nota.'
                : !suministrosOk
                  ? 'Quedada: los suministros están cerrados hasta que el anfitrión los permita en carrera libre.'
                  : null,
              tomadaEn: efecto ? efecto.hasta - nutricionPorId(efecto.id).duracionS * 1000 : null,
              onTomar: tomarNutricion,
            }}
            onSalir={salirRecorrido}
          />
        </Suspense>
      )}
      {enRecorrido && preguntaSalir && (
            <div className="fondo-modal" onClick={() => setPreguntaSalir(false)}>
              <div className="modal salir-recorrido" role="dialog" aria-modal="true" aria-label="Salir del recorrido" onClick={(e) => e.stopPropagation()}>
                <h3>¿Quieres guardar lo que llevas?</h3>
                <p>
                  Llevas {formatearTiempo(grabacion.segundos)} y {(grabacion.distanciaM / 1000).toFixed(1).replace('.', ',')} km grabados.
                </p>
                <button
                  className="boton-principal"
                  onClick={() => {
                    setPreguntaSalir(false);
                    void terminar(null);
                  }}
                >
                  💾 Guardar y salir
                </button>
                <small>Se guarda en tu historial y se sube a Strava, como con «Terminar».</small>
                <button className="boton-secundario" onClick={salirSinGuardar}>
                  Salir sin guardar
                </button>
                <small>Si te equivocas, en el inicio podrás recuperarlo durante 12 horas.</small>
                <button className="boton-secundario" onClick={() => setPreguntaSalir(false)}>
                  Seguir rodando
                </button>
              </div>
            </div>
      )}
    </div>
  );
}
