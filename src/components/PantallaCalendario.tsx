import { useEffect, useMemo, useState } from 'react';
import { Ayuda } from './Ayuda';
import { cargarEntreno, listarEntrenos } from '../entrenamiento/almacen';
import type { EntrenoGuardado } from '../entrenamiento/tipos';
import { tssDe } from '../entrenamiento/zonas';
import { cargarPerfil } from '../recorrido/avatar';
import { CATEGORIAS, desplegar, duracionTotal, formatoDuracion, tss as tssPlan, type Categoria, type Entrenamiento } from '../entrenamientos/tipos';
import { diaDe, moverProgramado, programar, quitarProgramado, usePlan, type Programado } from '../calendario/plan';
import { DetalleSesion } from './DetalleSesion';
import { GraficaEntrenamiento } from './GraficaEntrenamiento';

interface Props {
  version: number;
  entrenamientos: Entrenamiento[];
  /** Entrenos de la semana de TriCoach (con `fecha`). */
  tricoach: Entrenamiento[];
  onEmpezar: (e: Entrenamiento) => void;
  onModificar?: (e: Entrenamiento) => void;
  onVolver: () => void;
}

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const fechaLarga = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const hora = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });

/** «1h05» o «45′». */
function corto(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? `${h}h${String(m).padStart(2, '0')}` : `${m}′`;
}
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const km = (m: number) => (m / 1000).toFixed(1).replace('.', ',');
const deDia = (dia: string) => {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(a, m - 1, d);
};

// ---- TSS de las sesiones de antes (no lo guardaban): se calcula una vez y se guarda aquí ----
const CLAVE_TSS = 'rodillos.tssCache';
function leerCacheTss(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_TSS) || '{}') ?? {};
  } catch {
    return {};
  }
}

/** Sesiones guardadas (con el TSS de cada una, calculado si hace falta). */
function useSesiones(version: number) {
  const [sesiones, setSesiones] = useState<EntrenoGuardado[] | null>(null);
  const [tssCalc, setTssCalc] = useState<Record<string, number>>(leerCacheTss);
  useEffect(() => {
    let vivo = true;
    listarEntrenos()
      .then((l) => vivo && setSesiones(l))
      .catch(() => vivo && setSesiones([]));
    return () => {
      vivo = false;
    };
  }, [version]);
  useEffect(() => {
    if (!sesiones) return;
    const faltan = sesiones.filter((g) => g.resumen.tss === undefined && tssCalc[g.id] === undefined);
    if (!faltan.length) return;
    let vivo = true;
    void (async () => {
      const cache = leerCacheTss();
      for (const g of faltan) {
        try {
          const e = await cargarEntreno(g);
          cache[g.id] = tssDe(e.muestras, g.resumen.ftp ?? cargarPerfil().ftp) ?? 0;
        } catch {
          cache[g.id] = 0;
        }
      }
      try {
        localStorage.setItem(CLAVE_TSS, JSON.stringify(cache));
      } catch {
        // no es grave
      }
      if (vivo) setTssCalc({ ...cache });
    })();
    return () => {
      vivo = false;
    };
  }, [sesiones]); // eslint-disable-line react-hooks/exhaustive-deps
  const tssDeSesion = (g: EntrenoGuardado) => g.resumen.tss ?? (tssCalc[g.id] || undefined);
  return { sesiones, tssDeSesion };
}

/** ¿Esta sesión es la del entreno programado? (completado ese día, o con el mismo nombre). */
function cumple(p: Programado, g: EntrenoGuardado) {
  return diaDe(g.inicio) === p.dia && (g.resumen.entrenosCompletados?.includes(p.entreno.id) || g.resumen.nombre === p.entreno.nombre);
}

export function PantallaCalendario({ version, entrenamientos, tricoach, onEmpezar, onModificar, onVolver }: Props) {
  const hoy = diaDe(Date.now());
  const [mes, setMes] = useState(() => {
    const d = new Date();
    return { a: d.getFullYear(), m: d.getMonth() };
  });
  const [elegido, setElegido] = useState(hoy);
  const [eligiendo, setEligiendo] = useState(false);
  const [moviendo, setMoviendo] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const plan = usePlan();
  const { sesiones, tssDeSesion } = useSesiones(version);

  const porDia = useMemo(() => {
    const m = new Map<string, EntrenoGuardado[]>();
    for (const g of sesiones ?? []) {
      const d = diaDe(g.inicio);
      m.set(d, [...(m.get(d) ?? []), g]);
    }
    for (const l of m.values()) l.sort((a, b) => a.inicio - b.inicio);
    return m;
  }, [sesiones]);
  const planDia = (d: string) => plan.filter((p) => p.dia === d);
  const tricoachDia = (d: string) => tricoach.filter((e) => e.fecha === d && !plan.some((p) => p.dia === d && p.entreno.id === e.id));
  const hecho = (p: Programado) => (porDia.get(p.dia) ?? []).some((g) => cumple(p, g));

  // Semanas del mes (de lunes a domingo)
  const semanas = useMemo(() => {
    const primero = new Date(mes.a, mes.m, 1);
    const inicio = new Date(primero);
    inicio.setDate(1 - ((primero.getDay() + 6) % 7));
    const lista: string[][] = [];
    const d = new Date(inicio);
    do {
      const semana: string[] = [];
      for (let i = 0; i < 7; i++) {
        semana.push(diaDe(d));
        d.setDate(d.getDate() + 1);
      }
      lista.push(semana);
    } while (d.getMonth() === mes.m);
    return lista;
  }, [mes]);

  const cambiarMes = (n: number) => setMes(({ a, m }) => ({ a: a + Math.floor((m + n) / 12), m: (((m + n) % 12) + 12) % 12 }));
  const irAHoy = () => {
    const d = new Date();
    setMes({ a: d.getFullYear(), m: d.getMonth() });
    setElegido(hoy);
  };

  const totales = (dias: string[]) => {
    let s = 0;
    let m = 0;
    let t = 0;
    let n = 0;
    for (const d of dias)
      for (const g of porDia.get(d) ?? []) {
        s += g.resumen.duracionS;
        m += g.resumen.distanciaM;
        t += tssDeSesion(g) ?? 0;
        n++;
      }
    return { s, m, t, n };
  };
  const totalMes = totales(semanas.flat().filter((d) => deDia(d).getMonth() === mes.m));

  const sesionesElegido = porDia.get(elegido) ?? [];
  const planElegido = planDia(elegido);
  const tricoachElegido = tricoachDia(elegido);
  const futuroOHoy = elegido >= hoy;

  return (
    <section className="pantalla pantalla-calendario">
      <div className="cabecera-pantalla">
        <button className="boton-volver" onClick={onVolver}>
          ← Inicio
        </button>
        <h2>📅 Calendario</h2>
        <Ayuda clave="calendario" />
      </div>

      <div className="calendario-mandos">
        <button className="boton-icono" onClick={() => cambiarMes(-1)} aria-label="Mes anterior">
          ◀
        </button>
        <strong>
          {MESES[mes.m]} {mes.a}
        </strong>
        <button className="boton-icono" onClick={() => cambiarMes(1)} aria-label="Mes siguiente">
          ▶
        </button>
        <button className="boton-secundario boton-mini" onClick={irAHoy}>
          Hoy
        </button>
        <span className="calendario-total-mes">
          {totalMes.n} {totalMes.n === 1 ? 'sesión' : 'sesiones'} · {corto(totalMes.s)} · {km(totalMes.m)} km · TSS {totalMes.t}
        </span>
      </div>

      {moviendo && (
        <p className="aviso-mover">
          Toca el día al que quieres pasarlo.{' '}
          <button className="boton-secundario boton-mini" onClick={() => setMoviendo(null)}>
            Cancelar
          </button>
        </p>
      )}

      <div className="calendario-rejilla" role="grid">
        {DIAS.map((d) => (
          <div key={d} className="calendario-dia-semana">
            {d}
          </div>
        ))}
        <div className="calendario-dia-semana calendario-col-total">Semana</div>
        {semanas.map((semana) => {
          const tot = totales(semana);
          return [
            ...semana.map((d) => {
              const fuera = deDia(d).getMonth() !== mes.m;
              const ses = porDia.get(d) ?? [];
              const pl = planDia(d);
              const tc = tricoachDia(d);
              return (
                <button
                  key={d}
                  className={`calendario-dia${fuera ? ' fuera' : ''}${d === hoy ? ' hoy' : ''}${d === elegido ? ' elegido' : ''}`}
                  onClick={() => {
                    if (moviendo) {
                      if (d >= hoy) moverProgramado(moviendo, d);
                      setMoviendo(null);
                    }
                    setElegido(d);
                    setAbierta(null);
                  }}
                >
                  <span className="calendario-num">{deDia(d).getDate()}</span>
                  {ses.map((g) => (
                    <span key={g.id} className="chip-cal chip-hecho" title={g.resumen.nombre ?? 'Rodaje'}>
                      ✅ {corto(g.resumen.duracionS)}
                      {tssDeSesion(g) ? <small> · {tssDeSesion(g)}</small> : null}
                    </span>
                  ))}
                  {pl
                    .filter((p) => !hecho(p))
                    .map((p) => (
                      <span key={p.id} className={`chip-cal chip-plan${p.dia < hoy ? ' perdido' : ''}`} title={p.entreno.nombre}>
                        📌 {p.entreno.nombre}
                      </span>
                    ))}
                  {tc.map((e) => (
                    <span key={e.id} className="chip-cal chip-tricoach" title={e.nombre}>
                      🗓️ {e.nombre}
                    </span>
                  ))}
                </button>
              );
            }),
            <div key={`t-${semana[0]}`} className="calendario-total">
              {tot.n ? (
                <>
                  <strong>{corto(tot.s)}</strong>
                  <span>{km(tot.m)} km</span>
                  <span>TSS {tot.t}</span>
                </>
              ) : (
                <span className="calendario-total-vacio">—</span>
              )}
            </div>,
          ];
        })}
      </div>

      <div className="panel calendario-detalle">
        <div className="cabecera-panel">
          <h3>{elegido === hoy ? `Hoy, ${fechaLarga.format(deDia(elegido))}` : mayuscula(fechaLarga.format(deDia(elegido)))}</h3>
          {futuroOHoy && (
            <button className="boton-principal boton-mini" onClick={() => setEligiendo(true)}>
              + Programar entreno
            </button>
          )}
        </div>

        {sesionesElegido.length === 0 && planElegido.length === 0 && tricoachElegido.length === 0 && (
          <p className="vacio">{futuroOHoy ? 'Nada programado. Pulsa «+ Programar entreno» para planificar este día.' : 'No rodaste este día.'}</p>
        )}

        {sesionesElegido.map((g) => {
          const r = g.resumen;
          const t = tssDeSesion(g);
          return (
            <div key={g.id} className="cal-sesion">
              <div className="cal-sesion-titulo">
                <strong>✅ {r.nombre ?? 'Rodaje'}</strong>
                <span className="detalle">{hora.format(g.inicio)}</span>
              </div>
              <div className="cal-sesion-datos">
                <span>⏱️ {formatoDuracion(r.duracionS)}</span>
                <span>📏 {km(r.distanciaM)} km</span>
                {r.potenciaMedia !== undefined && <span>⚡ {Math.round(r.potenciaMedia)} W</span>}
                {r.pulsoMedio !== undefined && <span>❤️ {Math.round(r.pulsoMedio)} ppm</span>}
                {t !== undefined && <span>📈 TSS {t}</span>}
                {r.desnivelM > 0 && <span>⛰️ {Math.round(r.desnivelM)} m</span>}
                <span>🔥 {Math.round(r.kcal ?? r.kilojulios)} kcal</span>
              </div>
              <button className="boton-secundario boton-mini" onClick={() => setAbierta(abierta === g.id ? null : g.id)}>
                {abierta === g.id ? '▾' : '▸'} 📊 Zonas
              </button>
              {abierta === g.id && <DetalleSesion g={g} />}
            </div>
          );
        })}

        {planElegido.map((p) => {
          const tr = desplegar(p.entreno.bloques);
          const ok = hecho(p);
          return (
            <div key={p.id} className={`cal-plan${ok ? ' hecho' : ''}`}>
              <div className="cal-sesion-titulo">
                <strong>
                  {ok ? '✅' : '📌'} {p.entreno.nombre}
                </strong>
                <span className="detalle">
                  {formatoDuracion(duracionTotal(tr))} · TSS {tssPlan(tr)} {ok ? '· ¡Hecho!' : p.dia < hoy ? '· No se hizo' : ''}
                </span>
              </div>
              <GraficaEntrenamiento tramos={tr} alto={42} />
              <span className="acciones-fila">
                {!ok && elegido === hoy && (
                  <button className="boton-principal boton-mini" onClick={() => onEmpezar(p.entreno)}>
                    ▶ Empezar
                  </button>
                )}
                {!ok && elegido === hoy && onModificar && (
                  <button className="boton-secundario boton-mini" onClick={() => onModificar(p.entreno)}>
                    ✏️ Modificar
                  </button>
                )}
                {!ok && (
                  <button className="boton-secundario boton-mini" onClick={() => setMoviendo(p.id)}>
                    ↔ Cambiar de día
                  </button>
                )}
                <button
                  className="boton-secundario boton-mini boton-peligro"
                  onClick={() => {
                    if (window.confirm(`¿Quitar «${p.entreno.nombre}» de este día?`)) quitarProgramado(p.id);
                  }}
                >
                  Quitar
                </button>
              </span>
            </div>
          );
        })}

        {tricoachElegido.map((e) => {
          const tr = desplegar(e.bloques);
          return (
            <div key={e.id} className="cal-plan cal-tricoach">
              <div className="cal-sesion-titulo">
                <strong>🗓️ {e.nombre}</strong>
                <span className="detalle">
                  De tu entrenador en TriCoach · {formatoDuracion(duracionTotal(tr))} · TSS {tssPlan(tr)}
                </span>
              </div>
              <GraficaEntrenamiento tramos={tr} alto={42} />
              {elegido === hoy && (
                <span className="acciones-fila">
                  <button className="boton-principal boton-mini" onClick={() => onEmpezar(e)}>
                    ▶ Empezar
                  </button>
                  {onModificar && (
                    <button className="boton-secundario boton-mini" onClick={() => onModificar(e)}>
                      ✏️ Modificar
                    </button>
                  )}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {eligiendo && (
        <ElegirEntreno
          entrenamientos={entrenamientos}
          dia={elegido}
          onElegir={(e) => {
            programar(elegido, e);
            setEligiendo(false);
          }}
          onCerrar={() => setEligiendo(false)}
        />
      )}
    </section>
  );
}

/** Ventana para elegir qué entreno se programa (buscador y categorías). */
function ElegirEntreno({
  entrenamientos,
  dia,
  onElegir,
  onCerrar,
}: {
  entrenamientos: Entrenamiento[];
  dia: string;
  onElegir: (e: Entrenamiento) => void;
  onCerrar: () => void;
}) {
  const [buscar, setBuscar] = useState('');
  const [cat, setCat] = useState<Categoria | 'todas' | 'mios'>('todas');
  const lista = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return entrenamientos
      .filter((e) => (cat === 'todas' ? true : cat === 'mios' ? e.propio : e.categoria === cat))
      .filter((e) => !q || e.nombre.toLowerCase().includes(q) || e.descripcion.toLowerCase().includes(q))
      .slice(0, 150);
  }, [entrenamientos, buscar, cat]);
  return (
    <div className="fondo-modal" onClick={onCerrar}>
      <div className="modal elegir-entreno" onClick={(ev) => ev.stopPropagation()}>
        <div className="cabecera-panel">
          <h3>Programar para el {fechaLarga.format(deDia(dia))}</h3>
          <button className="boton-icono" onClick={onCerrar} aria-label="Cerrar">
            ✕
          </button>
        </div>
        <div className="elegir-filtros">
          <input type="search" placeholder="Buscar por nombre…" value={buscar} onChange={(ev) => setBuscar(ev.target.value)} />
          <select value={cat} onChange={(ev) => setCat(ev.target.value as Categoria | 'todas' | 'mios')}>
            <option value="todas">Todas las categorías</option>
            <option value="mios">Mis entrenos</option>
            {CATEGORIAS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>
        <ul className="elegir-lista">
          {lista.length === 0 && <li className="vacio">No hay ninguno con ese nombre.</li>}
          {lista.map((e) => {
            const tr = desplegar(e.bloques);
            const c = CATEGORIAS.find((x) => x.id === e.categoria);
            return (
              <li key={e.id}>
                <button onClick={() => onElegir(e)}>
                  <span className="elegir-nombre">
                    <strong>{e.nombre}</strong>
                    <small style={{ color: c?.color }}>
                      {c?.nombre}
                      {e.propio ? ' · Mío' : e.deAmigo ? ' · Compartido' : ''}
                    </small>
                  </span>
                  <span className="elegir-datos">
                    {formatoDuracion(duracionTotal(tr))} · TSS {tssPlan(tr)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** Aviso del inicio: los entrenos programados para hoy que aún no se han hecho. */
export function HoyTeToca({
  version,
  onEmpezar,
  onModificar,
  onVerCalendario,
}: {
  version: number;
  onEmpezar: (e: Entrenamiento) => void;
  onModificar?: (e: Entrenamiento) => void;
  onVerCalendario: () => void;
}) {
  const plan = usePlan();
  const hoy = diaDe(Date.now());
  const [hoySesiones, setHoySesiones] = useState<EntrenoGuardado[]>([]);
  useEffect(() => {
    let vivo = true;
    listarEntrenos()
      .then((l) => vivo && setHoySesiones(l.filter((g) => diaDe(g.inicio) === hoy)))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [version, hoy]);
  const pendientes = plan.filter((p) => p.dia === hoy && !hoySesiones.some((g) => cumple(p, g)));
  if (!pendientes.length) return null;
  return (
    <section className="hoy-te-toca">
      <span className="hoy-icono" aria-hidden>
        📅
      </span>
      <div className="hoy-texto">
        <strong>Hoy te toca</strong>
        {pendientes.map((p) => {
          const tr = desplegar(p.entreno.bloques);
          return (
            <div key={p.id} className="hoy-fila">
              <span>
                {p.entreno.nombre} <small>· {formatoDuracion(duracionTotal(tr))} · TSS {tssPlan(tr)}</small>
              </span>
              <span className="acciones-fila">
                <button className="boton-principal boton-mini" onClick={() => onEmpezar(p.entreno)}>
                  ▶ Empezar
                </button>
                {onModificar && (
                  <button className="boton-secundario boton-mini" onClick={() => onModificar(p.entreno)}>
                    ✏️ Modificar
                  </button>
                )}
              </span>
            </div>
          );
        })}
      </div>
      <button className="boton-secundario boton-mini" onClick={onVerCalendario}>
        Ver calendario
      </button>
    </section>
  );
}
