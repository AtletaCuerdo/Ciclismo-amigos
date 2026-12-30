/**
 * Graba el entrenamiento: una muestra por segundo mientras está en marcha,
 * con distancia (integrando la velocidad) y altitud virtual (según la pendiente
 * simulada en el rodillo, si la hay).
 *
 * El estado vive en una ref (se modifica cada segundo) y se fuerza el repintado.
 * El tiempo se calcula con la hora real, no contando ticks, para que no se
 * desvíe si el navegador ralentiza los temporizadores.
 */
import { intervalo, quitarIntervalo } from '../reloj';
import { useEffect, useReducer, useRef } from 'react';
import { nuevoId } from './almacen';
import { kcalSesion, type DatosCalorias } from './calorias';
import { FiltroPicos, type CorreccionPico, type ReferenciaPicos } from './filtroPicos';
import { calcularResumen } from './resumen';
import type { Entreno, Muestra } from './tipos';

export interface ValoresActuales {
  potencia?: number;
  cadencia?: number;
  velocidad?: number; // km/h
  pulso?: number;
  potenciaEsEstimada: boolean;
}

export interface Interno {
  corriendo: boolean;
  inicio: number | null;
  acumuladoMs: number; // tiempo en marcha de los tramos ya cerrados
  tramoDesde: number | null; // inicio del tramo en marcha actual
  ultimoTick: number | null;
  muestras: Muestra[];
  distancia: number; // m
  altitud: number; // m
  desnivel: number; // m
  sumaPotencia: number;
  muestrasPotencia: number;
  potenciaEstimada: boolean;
  sumaCadencia: number; // sin los ratos a 0 rpm, como Strava
  muestrasCadencia: number;
  sumaPulso: number;
  muestrasPulso: number;
}

const vacio = (): Interno => ({
  corriendo: false,
  inicio: null,
  acumuladoMs: 0,
  tramoDesde: null,
  ultimoTick: null,
  muestras: [],
  distancia: 0,
  altitud: 0,
  desnivel: 0,
  sumaPotencia: 0,
  muestrasPotencia: 0,
  potenciaEstimada: false,
  sumaCadencia: 0,
  muestrasCadencia: 0,
  sumaPulso: 0,
  muestrasPulso: 0,
});

/** Si pasa más tiempo entre dos ticks (pestaña en segundo plano…), no se inventa distancia. */
const MAX_DT_S = 5;

/**
 * `leerAdelanto`: metros que el punto del circuito va por delante de lo pedaleado (al aparecer
 * junto a un amigo); con él cada muestra guarda su punto del circuito.
 */
export function useGrabacion(
  leerActual: () => ValoresActuales,
  leerPendiente: () => number | null,
  leerAdelanto?: () => number,
  /** Peso, edad y sexo para las calorías. */
  leerDatosCalorias?: () => DatosCalorias,
  /** FTP y objetivo del entreno, para el filtro de picos imposibles (`filtroPicos.ts`). */
  leerReferenciaPicos?: () => ReferenciaPicos,
) {
  const g = useRef<Interno>(vacio());
  const filtro = useRef(new FiltroPicos());
  const leerReferenciaPicosRef = useRef(leerReferenciaPicos);
  leerReferenciaPicosRef.current = leerReferenciaPicos;
  /** Las lecturas cambiadas por el filtro: se ajusta la suma de vatios. */
  const ajustar = (s: Interno, cambios: CorreccionPico[]) => {
    for (const c of cambios) s.sumaPotencia += c.despues - c.antes;
  };
  const [, refrescar] = useReducer((x: number) => x + 1, 0);

  // Refs para usar siempre las funciones más recientes dentro del intervalo
  const leerActualRef = useRef(leerActual);
  leerActualRef.current = leerActual;
  const leerPendienteRef = useRef(leerPendiente);
  leerPendienteRef.current = leerPendiente;
  const leerAdelantoRef = useRef(leerAdelanto);
  leerAdelantoRef.current = leerAdelanto;

  useEffect(() => {
    const id = intervalo(() => {
      const s = g.current;
      if (!s.corriendo) return;
      const t = Date.now();
      const dt = Math.min(MAX_DT_S, Math.max(0, (t - (s.ultimoTick ?? t)) / 1000));
      s.ultimoTick = t;

      const a = leerActualRef.current();
      const avance = ((a.velocidad ?? 0) / 3.6) * dt; // metros en este intervalo
      s.distancia += avance;

      const pendiente = leerPendienteRef.current();
      if (pendiente !== null) {
        const subida = (avance * pendiente) / 100;
        s.altitud += subida;
        if (subida > 0) s.desnivel += subida;
      }

      const m: Muestra = { t, d: s.distancia, alt: s.altitud };
      const adelanto = leerAdelantoRef.current?.();
      if (adelanto !== undefined) m.s = Math.round((adelanto + s.distancia) * 10) / 10;
      if (a.potencia !== undefined) m.p = Math.max(0, a.potencia);
      if (a.cadencia !== undefined) m.c = a.cadencia;
      if (a.velocidad !== undefined) m.v = a.velocidad;
      if (a.pulso !== undefined) m.hr = a.pulso;
      s.muestras.push(m);

      if (m.c) {
        s.sumaCadencia += m.c;
        s.muestrasCadencia++;
      }
      if (m.hr) {
        s.sumaPulso += m.hr;
        s.muestrasPulso++;
      }
      if (m.p !== undefined) {
        s.sumaPotencia += m.p;
        s.muestrasPotencia++;
        if (a.potenciaEsEstimada) s.potenciaEstimada = true;
        // Lecturas falsas sueltas del rodillo (p. ej. 1613 W en un rodaje suave)
        const ref = leerReferenciaPicosRef.current?.();
        if (ref) ajustar(s, filtro.current.revisar(s.muestras, ref));
      }
      refrescar();
    }, 1000);
    return () => quitarIntervalo(id);
  }, []);

  const s = g.current;
  const segundos = Math.floor((s.acumuladoMs + (s.tramoDesde !== null ? Date.now() - s.tramoDesde : 0)) / 1000);

  const iniciar = () => {
    if (s.corriendo) return;
    const t = Date.now();
    if (s.inicio === null) s.inicio = t;
    s.tramoDesde = t;
    s.ultimoTick = t;
    s.corriendo = true;
    refrescar();
  };

  const pausar = () => {
    if (!s.corriendo || s.tramoDesde === null) return;
    s.acumuladoMs += Date.now() - s.tramoDesde;
    s.tramoDesde = null;
    s.ultimoTick = null;
    s.corriendo = false;
    refrescar();
  };

  /** Cierra el entrenamiento y lo devuelve (o null si no se grabó nada). */
  const finalizar = (): Entreno | null => {
    pausar();
    const actual = g.current;
    ajustar(actual, filtro.current.cerrar(actual.muestras));
    filtro.current = new FiltroPicos();
    g.current = vacio();
    refrescar();
    if (actual.muestras.length === 0 || actual.inicio === null) return null;
    return {
      id: nuevoId(),
      inicio: actual.inicio,
      resumen: calcularResumen(
        actual.muestras,
        Math.round(actual.acumuladoMs / 1000),
        actual.potenciaEstimada,
        leerDatosCalorias?.(),
      ),
      muestras: actual.muestras,
    };
  };

  const descartar = () => {
    filtro.current = new FiltroPicos();
    g.current = vacio();
    refrescar();
  };

  /** Copia de lo grabado hasta ahora, en pausa (para el guardado automático). */
  const instantanea = (): Interno | null => {
    const x = g.current;
    if (x.muestras.length === 0) return null;
    const enMarcha = x.tramoDesde !== null ? Date.now() - x.tramoDesde : 0;
    return { ...x, corriendo: false, tramoDesde: null, ultimoTick: null, acumuladoMs: x.acumuladoMs + enMarcha };
  };

  /** Vuelve a cargar una grabación guardada (queda en pausa: se sigue con «Seguir»). */
  const restaurar = (x: Interno) => {
    filtro.current = new FiltroPicos();
    g.current = { ...vacio(), ...x, corriendo: false, tramoDesde: null, ultimoTick: null };
    refrescar();
  };

  return {
    corriendo: s.corriendo,
    hayDatos: s.muestras.length > 0,
    segundos,
    distanciaM: s.distancia,
    desnivelM: s.desnivel,
    potenciaMedia: s.muestrasPotencia ? s.sumaPotencia / s.muestrasPotencia : undefined,
    velocidadMedia: segundos > 0 && s.distancia > 0 ? (s.distancia / segundos) * 3.6 : undefined,
    cadenciaMedia: s.muestrasCadencia ? s.sumaCadencia / s.muestrasCadencia : undefined,
    pulsoMedio: s.muestrasPulso ? s.sumaPulso / s.muestrasPulso : undefined,
    /** Una muestra por segundo: julios = suma de vatios. En bici, kcal gastadas ≈ kJ de trabajo. */
    kilojulios: s.sumaPotencia / 1000,
    /** Calorías hasta ahora (por pulso o por vatios, ver calorias.ts). */
    kcal: leerDatosCalorias ? kcalSesion(s.muestras, leerDatosCalorias()) : s.sumaPotencia / 1000,
    iniciar,
    pausar,
    finalizar,
    descartar,
    instantanea,
    restaurar,
  };
}
