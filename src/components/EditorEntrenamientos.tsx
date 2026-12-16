import { useMemo, useState } from 'react';
import { Ayuda } from './Ayuda';
import {
  CATEGORIAS,
  HORQUILLAS,
  desplegar,
  duracionTotal,
  formatoDuracion,
  tss,
  type Bloque,
  type Categoria,
  type Parte,
  type Entrenamiento,
} from '../entrenamientos/tipos';
import { GraficaEntrenamiento } from './GraficaEntrenamiento';
import { ImportarEntrenamientos } from './ImportarEntrenamientos';
import { EditorTexto } from './EditorTexto';
import { ZONAS_EDITOR, zonaEditorDe } from '../entrenamiento/zonas';

interface Props {
  propios: Entrenamiento[];
  /** FTP del ciclista (para pasar a % los archivos .erg, que vienen en vatios). */
  ftp: number;
  onGuardar: (lista: Entrenamiento[]) => void;
  onProbar: (e: Entrenamiento) => void;
  onVolver: () => void;
  /** Ids de mis entrenamientos compartidos con el grupo. */
  compartidos: Set<string>;
  onCompartir: (e: Entrenamiento) => Promise<void>;
  onDejarDeCompartir: (e: Entrenamiento) => Promise<void>;
}

const NUEVO = (): Entrenamiento => ({
  id: `propio-${Date.now()}`,
  nombre: 'Mi entrenamiento',
  categoria: 'endurance',
  descripcion: '',
  propio: true,
  bloques: [
    { tipo: 'rampa', duracionS: 600, desde: 50, hasta: 70 },
    { tipo: 'constante', duracionS: 1200, potencia: 75 },
    { tipo: 'rampa', duracionS: 300, desde: 65, hasta: 45 },
  ],
});

/** Campo numérico que admite escribirlo a medias (vacío, «1,») sin saltar. */
function Numero({ valor, onCambiar, min, max, sufijo }: { valor: number; onCambiar: (v: number) => void; min: number; max: number; sufijo: string }) {
  const [texto, setTexto] = useState(String(valor));
  return (
    <label className="numero">
      <input
        type="text"
        inputMode="decimal"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          const v = Number(e.target.value.replace(',', '.'));
          if (e.target.value !== '' && Number.isFinite(v) && v >= min && v <= max) onCambiar(v);
        }}
        onBlur={() => setTexto(String(valor))}
      />
      <span>{sufijo}</span>
    </label>
  );
}

/** Duración en minutos y segundos (así se pueden poner series de 30″, 45″, 1′30″…). */
function Duracion({ s, onCambiar, minS = 5 }: { s: number; onCambiar: (s: number) => void; minS?: number }) {
  const m = Math.floor(s / 60);
  const seg = Math.round(s % 60);
  const poner = (nm: number, ns: number) => onCambiar(Math.max(minS, Math.round(nm) * 60 + Math.round(ns)));
  return (
    <span className="duracion-bloque">
      <Numero valor={m} min={0} max={300} sufijo="min" onCambiar={(v) => poner(v, seg)} />
      <Numero valor={seg} min={0} max={59} sufijo="s" onCambiar={(v) => poner(m, v)} />
    </span>
  );
}

/** Cómo se escribe la potencia: en % del FTP (lo que se guarda) o en vatios con tu FTP de ahora. */
type Unidad = 'pct' | 'w';

function Potencia({ pct, onCambiar, unidad, ftp, sufijoPct }: { pct: number; onCambiar: (pct: number) => void; unidad: Unidad; ftp: number; sufijoPct: string }) {
  // `gen` rehace el campo numérico cuando se elige una zona (si no, se quedaría el texto de antes)
  const [gen, setGen] = useState(0);
  const campo =
    unidad === 'w' ? (
      <Numero
        key={`w${ftp}-${gen}`}
        valor={Math.round((pct * ftp) / 100)}
        min={Math.round(ftp * 0.2)}
        max={Math.round(ftp * 2.5)}
        sufijo="W"
        // Se guarda en % del FTP (con un decimal): así sigue valiendo si cambias de FTP o lo compartes
        onCambiar={(v) => onCambiar(Math.round(((v * 100) / ftp) * 10) / 10)}
      />
    ) : (
      <Numero key={`pct-${gen}`} valor={pct} min={20} max={250} sufijo={sufijoPct} onCambiar={onCambiar} />
    );
  return (
    <span className="potencia-con-zona">
      {campo}
      <SelectorZona
        pct={pct}
        ftp={ftp}
        onElegir={(v) => {
          onCambiar(v);
          setGen((g) => g + 1);
        }}
      />
    </span>
  );
}

const vatiosDe = (pct: number, ftp: number) => Math.round((pct * ftp) / 100);

/**
 * Desplegable de zonas (Z1-Z7) con su % del FTP y los vatios de TU zona (FTP de Ajustes). Al elegir una,
 * la potencia se pone en el centro de la zona y luego se afina a mano. Marca la zona en la que cae lo escrito.
 */
function SelectorZona({ pct, ftp, onElegir }: { pct: number; ftp: number; onElegir: (pct: number) => void }) {
  const i = zonaEditorDe(pct);
  const z = ZONAS_EDITOR[i];
  return (
    <span className={`selector-zona zona-${z.id}`} title={`Tu ${z.id} ${z.nombre}: ${z.min}-${z.max} % del FTP = ${vatiosDe(z.min, ftp)}-${vatiosDe(z.max, ftp)} W`}>
      <select
        value={i}
        aria-label="Zona de potencia"
        onChange={(e) => onElegir(ZONAS_EDITOR[Number(e.target.value)].centro)}
      >
        {ZONAS_EDITOR.map((zz, k) => (
          <option key={zz.id} value={k}>
            {zz.id} {zz.nombre} · {k === 0 ? `< ${zz.max + 1}` : k === ZONAS_EDITOR.length - 1 ? `> ${zz.min - 1}` : `${zz.min}-${zz.max}`} % ·{' '}
            {k === 0 ? `< ${vatiosDe(zz.max + 1, ftp)}` : k === ZONAS_EDITOR.length - 1 ? `> ${vatiosDe(zz.min - 1, ftp)}` : `${vatiosDe(zz.min, ftp)}-${vatiosDe(zz.max, ftp)}`} W
          </option>
        ))}
      </select>
    </span>
  );
}

/**
 * Horquilla de la parte dura: el objetivo sube y baja esos vatios, como en la calle, y la media del
 * bloque se mantiene.
 */
function Horquilla({ valor, onCambiar }: { valor?: number; onCambiar: (h: number | undefined) => void }) {
  return (
    <label className="horquilla-bloque" title="Como en la calle: los vatios suben y bajan y la media del bloque se mantiene">
      <span>〰️ Horquilla</span>
      <select value={valor ?? 0} onChange={(e) => onCambiar(Number(e.target.value) || undefined)}>
        <option value={0}>No</option>
        {HORQUILLAS.map((h) => (
          <option key={h} value={h}>
            ±{h} W
          </option>
        ))}
      </select>
    </label>
  );
}

/** Quita la clave `horquilla` si se pone a «No» (así no se guarda vacía). */
function conHorquilla<T extends { horquilla?: number }>(b: T, h: number | undefined): T {
  const { horquilla: _fuera, ...resto } = b;
  return (h ? { ...resto, horquilla: h } : resto) as T;
}

function EditorBloque({ b, onCambiar, unidad, ftp }: { b: Bloque; onCambiar: (b: Bloque) => void; unidad: Unidad; ftp: number }) {
  const P = (pct: number, cambiar: (v: number) => void, sufijoPct = '%') => (
    <Potencia pct={pct} onCambiar={cambiar} unidad={unidad} ftp={ftp} sufijoPct={sufijoPct} />
  );
  if (b.tipo === 'constante') {
    return (
      <div className="campos-bloque">
        <Duracion s={b.duracionS} onCambiar={(v) => onCambiar({ ...b, duracionS: v })} />
        <span>a</span>
        {P(b.potencia, (v) => onCambiar({ ...b, potencia: v }), '% FTP')}
        {!b.libre && <Horquilla valor={b.horquilla} onCambiar={(h) => onCambiar(conHorquilla(b, h))} />}
      </div>
    );
  }
  if (b.tipo === 'serie') return <EditorSerie b={b} onCambiar={onCambiar} unidad={unidad} ftp={ftp} />;
  if (b.tipo === 'rampa') {
    return (
      <div className="campos-bloque">
        <Duracion s={b.duracionS} onCambiar={(v) => onCambiar({ ...b, duracionS: v })} />
        <span>de</span>
        {P(b.desde, (v) => onCambiar({ ...b, desde: v }))}
        <span>a</span>
        {P(b.hasta, (v) => onCambiar({ ...b, hasta: v }), '% FTP')}
      </div>
    );
  }
  return (
    <div className="campos-bloque">
      <Numero valor={b.repeticiones} min={1} max={50} sufijo="×" onCambiar={(v) => onCambiar({ ...b, repeticiones: Math.round(v) })} />
      <Duracion s={b.onS} onCambiar={(v) => onCambiar({ ...b, onS: v })} />
      <span>a</span>
      {P(b.onPotencia, (v) => onCambiar({ ...b, onPotencia: v }))}
      <span>+</span>
      <Duracion s={b.offS} onCambiar={(v) => onCambiar({ ...b, offS: v })} />
      <span>a</span>
      {P(b.offPotencia, (v) => onCambiar({ ...b, offPotencia: v }))}
      <Horquilla valor={b.horquilla} onCambiar={(h) => onCambiar(conHorquilla(b, h))} />
      <button
        className="boton-secundario boton-mini"
        title="Añade una parte más a cada repetición (p. ej. 5 × (4′ + 20″ + 3′ + 2′))"
        onClick={() =>
          onCambiar({
            tipo: 'serie',
            repeticiones: b.repeticiones,
            partes: [
              { duracionS: b.onS, potencia: b.onPotencia },
              { duracionS: b.offS, potencia: b.offPotencia },
              { duracionS: 60, potencia: b.offPotencia },
            ],
            ...(b.horquilla ? { horquilla: b.horquilla } : {}),
          })
        }
      >
        + Parte
      </button>
    </div>
  );
}

/** «4′», «20″», «1′30″». */
function textoDuracion(s: number) {
  const m = Math.floor(s / 60);
  const seg = Math.round(s % 60);
  return m && seg ? `${m}′${seg}″` : m ? `${m}′` : `${seg}″`;
}

/** Resumen de una serie: «5 × (4′ a 200 W + 20″ a 200 W + 3′ a 220 W + 2′ a 160 W)». */
function textoSerie(b: Extract<Bloque, { tipo: 'serie' }>, unidad: Unidad, ftp: number) {
  const pot = (pct: number) => (unidad === 'w' ? `${Math.round((pct * ftp) / 100)} W` : `${pct} %`);
  const partes = b.partes.map((p) =>
    p.hasta !== undefined ? `${textoDuracion(p.duracionS)} de ${pot(p.potencia)} a ${pot(p.hasta)}` : `${textoDuracion(p.duracionS)} a ${pot(p.potencia)}`,
  );
  return `${b.repeticiones} × (${partes.join(' + ')})`;
}

/** Serie de varias partes: se repite N veces; cada parte, fija o en rampa, se puede mover o quitar. */
function EditorSerie({ b, onCambiar, unidad, ftp }: { b: Extract<Bloque, { tipo: 'serie' }>; onCambiar: (b: Bloque) => void; unidad: Unidad; ftp: number }) {
  const P = (pct: number, cambiar: (v: number) => void, sufijoPct = '%') => (
    <Potencia pct={pct} onCambiar={cambiar} unidad={unidad} ftp={ftp} sufijoPct={sufijoPct} />
  );
  // Sube al mover o quitar partes: así cada campo se rehace con su valor (si no, se quedaría el texto de otra)
  const [gen, setGen] = useState(0);
  const partes = (ps: Parte[], reordenar = false) => {
    if (reordenar) setGen((g) => g + 1);
    onCambiar({ ...b, partes: ps });
  };
  const cambiar = (i: number, p: Parte) => partes(b.partes.map((x, k) => (k === i ? p : x)));
  const mover = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= b.partes.length) return;
    const ps = [...b.partes];
    [ps[i], ps[j]] = [ps[j], ps[i]];
    partes(ps, true);
  };
  return (
    <div className="editor-serie">
      <div className="campos-bloque">
        <span>Repetir</span>
        <Numero valor={b.repeticiones} min={1} max={50} sufijo="veces" onCambiar={(v) => onCambiar({ ...b, repeticiones: Math.round(v) })} />
        <Horquilla valor={b.horquilla} onCambiar={(h) => onCambiar(conHorquilla(b, h))} />
      </div>
      <ol className="partes-serie">
        {b.partes.map((p, i) => (
          <li key={`${gen}-${i}`} className="parte-serie">
            <span className="numero-parte">{i + 1}</span>
            <Duracion s={p.duracionS} onCambiar={(v) => cambiar(i, { ...p, duracionS: v })} />
            {p.hasta === undefined ? (
              <>
                <span>a</span>
                {P(p.potencia, (v) => cambiar(i, { ...p, potencia: v }), '% FTP')}
              </>
            ) : (
              <>
                <span>de</span>
                {P(p.potencia, (v) => cambiar(i, { ...p, potencia: v }))}
                <span>a</span>
                {P(p.hasta, (v) => cambiar(i, { ...p, hasta: v }), '% FTP')}
              </>
            )}
            <span className="acciones-fila">
              <button
                className="boton-secundario boton-mini"
                title={p.hasta === undefined ? 'Convertir en rampa' : 'Convertir en potencia fija'}
                onClick={() => cambiar(i, p.hasta === undefined ? { ...p, hasta: p.potencia } : { duracionS: p.duracionS, potencia: p.potencia })}
              >
                {p.hasta === undefined ? '↗ Rampa' : '→ Fija'}
              </button>
              <button className="boton-icono" onClick={() => mover(i, -1)} aria-label="Subir parte">↑</button>
              <button className="boton-icono" onClick={() => mover(i, 1)} aria-label="Bajar parte">↓</button>
              <button
                className="boton-icono boton-peligro"
                onClick={() => partes(b.partes.filter((_, k) => k !== i), true)}
                disabled={b.partes.length <= 1}
                aria-label="Quitar parte"
              >
                ✕
              </button>
            </span>
          </li>
        ))}
      </ol>
      <div className="pie-serie">
        <button
          className="boton-secundario boton-mini"
          onClick={() => {
            const u = b.partes[b.partes.length - 1];
            partes([...b.partes, { duracionS: u?.duracionS ?? 60, potencia: u?.hasta ?? u?.potencia ?? 75 }]);
          }}
          disabled={b.partes.length >= 20}
        >
          + Añadir parte
        </button>
        <span className="resumen-serie">{textoSerie(b, unidad, ftp)}</span>
      </div>
    </div>
  );
}

const CLAVE_UNIDAD = 'rodillos.editorUnidad';
function leerUnidad(): Unidad {
  try {
    return localStorage.getItem(CLAVE_UNIDAD) === 'w' ? 'w' : 'pct';
  } catch {
    return 'pct';
  }
}

const NOMBRE_BLOQUE = { constante: 'Constante', rampa: 'Rampa', intervalos: 'Series', serie: 'Series de varias partes' } as const;

/**
 * Lista de bloques editable (constante, rampa, series…) con «Potencia en vatios / % del FTP» y zonas. La usan
 * «Crea tus entrenamientos» y «Modificar antes de empezar».
 */
export function EditorBloques({ bloques, onCambiar, ftp }: { bloques: Bloque[]; onCambiar: (b: Bloque[]) => void; ftp: number }) {
  const [unidad, setUnidadEstado] = useState<Unidad>(leerUnidad);
  const setUnidad = (u: Unidad) => {
    setUnidadEstado(u);
    try {
      localStorage.setItem(CLAVE_UNIDAD, u);
    } catch {
      // no es grave
    }
  };
  // Sube al mover o quitar bloques: así cada campo se rehace con su valor
  const [gen, setGen] = useState(0);
  const cambiarBloque = (i: number, b: Bloque) => onCambiar(bloques.map((x, k) => (k === i ? b : x)));
  const mover = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= bloques.length) return;
    const b = [...bloques];
    [b[i], b[j]] = [b[j], b[i]];
    setGen((g) => g + 1);
    onCambiar(b);
  };
  const quitar = (i: number) => {
    setGen((g) => g + 1);
    onCambiar(bloques.filter((_, k) => k !== i));
  };
  return (
    <div className="editor-bloques">
      <div className="unidad-potencia" role="group" aria-label="Escribir la potencia en">
        <span>Potencia en:</span>
        <button className={unidad === 'w' ? 'activa' : ''} onClick={() => setUnidad('w')}>
          Vatios
        </button>
        <button className={unidad === 'pct' ? 'activa' : ''} onClick={() => setUnidad('pct')}>
          % del FTP
        </button>
        {unidad === 'w' && <small>Con tu FTP de {ftp} W. Se guarda en % del FTP: si tu FTP cambia, se ajusta solo.</small>}
      </div>

      <ol className="lista-bloques">
        {bloques.map((b, i) => (
          <li key={`${gen}-${i}`} className="bloque">
            <strong>{NOMBRE_BLOQUE[b.tipo]}</strong>
            <EditorBloque b={b} onCambiar={(nb) => cambiarBloque(i, nb)} unidad={unidad} ftp={ftp} />
            <span className="acciones-fila">
              <button className="boton-icono" onClick={() => mover(i, -1)} aria-label="Subir">↑</button>
              <button className="boton-icono" onClick={() => mover(i, 1)} aria-label="Bajar">↓</button>
              <button
                className="boton-icono boton-peligro"
                onClick={() => quitar(i)}
                aria-label="Quitar"
              >
                ✕
              </button>
            </span>
          </li>
        ))}
      </ol>

      <div className="botones-anadir">
        <span>Añadir:</span>
        <button className="boton-secundario" onClick={() => onCambiar([...bloques, { tipo: 'constante', duracionS: 300, potencia: 75 }])}>
          + Constante
        </button>
        <button className="boton-secundario" onClick={() => onCambiar([...bloques, { tipo: 'rampa', duracionS: 300, desde: 50, hasta: 75 }])}>
          + Rampa
        </button>
        <button
          className="boton-secundario"
          onClick={() =>
            onCambiar([...bloques, { tipo: 'intervalos', repeticiones: 4, onS: 120, onPotencia: 105, offS: 120, offPotencia: 55 }])
          }
        >
          + Series
        </button>
        <button
          className="boton-secundario"
          title="Bloque que se repite con las partes que quieras: 5 × (4′ + 20″ + 3′ + 2′)"
          onClick={() =>
            onCambiar([
                ...bloques,
                {
                  tipo: 'serie',
                  repeticiones: 4,
                  partes: [
                    { duracionS: 240, potencia: 90 },
                    { duracionS: 20, potencia: 90 },
                    { duracionS: 180, potencia: 100 },
                    { duracionS: 120, potencia: 60 },
                  ],
                },
              ])
          }
        >
          + Series de varias partes
        </button>
      </div>
    </div>
  );
}

export function EditorEntrenamientos({
  propios,
  ftp,
  onGuardar,
  onProbar,
  onVolver,
  compartidos,
  onCompartir,
  onDejarDeCompartir,
}: Props) {
  const [editando, setEditando] = useState<Entrenamiento | null>(null);
  const [enTexto, setEnTexto] = useState<Entrenamiento | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const alternarCompartir = async (e: Entrenamiento) => {
    setOcupado(e.id);
    setAviso(null);
    try {
      if (compartidos.has(e.id)) await onDejarDeCompartir(e);
      else {
        await onCompartir(e);
        setAviso(`«${e.nombre}» ya está en «Compartidos» para todo el grupo.`);
      }
    } catch (err) {
      setAviso(err instanceof Error ? err.message : String(err));
    }
    setOcupado(null);
  };
  const tramos = useMemo(() => (editando ? desplegar(editando.bloques) : []), [editando]);

  if (enTexto) {
    const esNuevo = !propios.some((x) => x.id === enTexto.id);
    return (
      <EditorTexto
        inicial={enTexto}
        esNuevo={esNuevo}
        ftp={ftp}
        yaCompartido={compartidos.has(enTexto.id)}
        onProbar={onProbar}
        onVolver={() => setEnTexto(null)}
        onGuardar={(e, compartir) => {
          onGuardar(esNuevo ? [...propios, e] : propios.map((x) => (x.id === e.id ? e : x)));
          setEnTexto(null);
          setAviso(`«${e.nombre}» guardado en tus entrenamientos.`);
          if (compartir) void alternarCompartir(e);
        }}
      />
    );
  }

  if (!editando) {
    return (
      <section className="pantalla">
        <div className="cabecera-pantalla">
          <button className="boton-volver" onClick={onVolver}>
            ← Inicio
          </button>
          <h2>Crea tus entrenamientos</h2>
          <Ayuda clave="crear" />
        </div>
        <p className="detalle">
          Tus entrenamientos aparecen también en su categoría de «Entrenamientos» (marcados como «Mío»). Con «Compartir» los
          verá todo el grupo en «Entrenamientos → Compartidos».
        </p>
        {aviso && <p className="aviso-compartir">{aviso}</p>}
        <button className="boton-principal" onClick={() => setEditando(NUEVO())}>
          + Nuevo entrenamiento
        </button>
        <button className="boton-secundario boton-texto" onClick={() => setEnTexto({ ...NUEVO(), bloques: [] })}>
          ✍️ Nuevo escribiendo (texto)
        </button>
        <ImportarEntrenamientos ftp={ftp} onGuardar={(nuevos) => onGuardar([...propios, ...nuevos])} />
        <div className="lista-entrenos">
          {propios.length === 0 && <p className="vacio">Aún no has creado ninguno.</p>}
          {propios.map((e) => {
            const t = desplegar(e.bloques);
            return (
              <div key={e.id} className="tarjeta-entreno">
                <div className="tarjeta-entreno-cabecera">
                  <strong>{e.nombre}</strong>
                  <span className="insignia-propio">{CATEGORIAS.find((c) => c.id === e.categoria)?.nombre}</span>
                  {compartidos.has(e.id) && <span className="insignia-compartido">👥 Compartido</span>}
                </div>
                <GraficaEntrenamiento tramos={t} alto={46} />
                <div className="tarjeta-entreno-datos">
                  <span>{formatoDuracion(duracionTotal(t))}</span>
                  <span>TSS {tss(t)}</span>
                  <span className="acciones-fila">
                    <button className="boton-secundario" onClick={() => setEditando(e)}>
                      Editar
                    </button>
                    <button className="boton-secundario" onClick={() => setEnTexto(e)} title="Editarlo escribiendo los pasos como texto">
                      ✍️ Texto
                    </button>
                    <button className="boton-secundario" onClick={() => void alternarCompartir(e)} disabled={ocupado === e.id}>
                      {compartidos.has(e.id) ? 'Dejar de compartir' : '👥 Compartir'}
                    </button>
                    <button
                      className="boton-secundario boton-peligro"
                      onClick={() => {
                        if (window.confirm(`¿Borrar «${e.nombre}»?`)) onGuardar(propios.filter((x) => x.id !== e.id));
                      }}
                    >
                      Borrar
                    </button>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  const e = editando;
  const guardar = () => {
    const lista = propios.some((x) => x.id === e.id) ? propios.map((x) => (x.id === e.id ? e : x)) : [...propios, e];
    onGuardar(lista);
    setEditando(null);
  };

  return (
    <section className="pantalla">
      <div className="cabecera-pantalla">
        <button className="boton-volver" onClick={() => setEditando(null)}>
          ← Mis entrenamientos
        </button>
        <h2>{propios.some((x) => x.id === e.id) ? 'Editar entrenamiento' : 'Nuevo entrenamiento'}</h2>
        <Ayuda clave="crear" automatica={false} />
      </div>

      <div className="rejilla-formulario">
        <label>
          Nombre
          <input type="text" value={e.nombre} maxLength={50} onChange={(ev) => setEditando({ ...e, nombre: ev.target.value })} />
        </label>
        <label>
          Categoría
          <select value={e.categoria} onChange={(ev) => setEditando({ ...e, categoria: ev.target.value as Categoria })}>
            {CATEGORIAS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="ancho-completo">
          Descripción
          <input type="text" value={e.descripcion} maxLength={200} onChange={(ev) => setEditando({ ...e, descripcion: ev.target.value })} />
        </label>
      </div>

      <GraficaEntrenamiento tramos={tramos} alto={110} />
      <p className="detalle">
        {formatoDuracion(duracionTotal(tramos))} · TSS {tss(tramos)}
      </p>

      <EditorBloques bloques={e.bloques} onCambiar={(bloques) => setEditando({ ...e, bloques })} ftp={ftp} />

      <div className="botones-pie">
        <button className="boton-principal" onClick={guardar} disabled={!e.nombre.trim() || e.bloques.length === 0}>
          Guardar
        </button>
        <button className="boton-secundario" onClick={() => onProbar(e)} disabled={e.bloques.length === 0}>
          Probar ahora
        </button>
      </div>
    </section>
  );
}
