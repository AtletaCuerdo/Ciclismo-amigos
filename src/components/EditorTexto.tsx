import { useMemo, useState } from 'react';
import { Ayuda } from './Ayuda';
import { CATEGORIAS, desplegar, duracionTotal, formatoDuracion, tss, type Categoria, type Entrenamiento } from '../entrenamientos/tipos';
import { categoriaSegunIntensidad } from '../entrenamientos/importar';
import { EJEMPLO_TEXTO, aTexto, leerTexto } from '../entrenamientos/texto';
import { GraficaEntrenamiento } from './GraficaEntrenamiento';

interface Props {
  /** Entrenamiento a editar (si es nuevo, sin bloques). */
  inicial: Entrenamiento;
  esNuevo: boolean;
  ftp: number;
  /** Guarda el entrenamiento; `compartir` = además lo pone en «Compartidos». */
  onGuardar: (e: Entrenamiento, compartir: boolean) => void;
  onProbar: (e: Entrenamiento) => void;
  onVolver: () => void;
  yaCompartido: boolean;
}

/** Editor de entrenamientos escritos como texto, al estilo de intervals.icu (solo por tiempo). */
export function EditorTexto({ inicial, esNuevo, ftp, onGuardar, onProbar, onVolver, yaCompartido }: Props) {
  const [nombre, setNombre] = useState(inicial.nombre);
  const [descripcion, setDescripcion] = useState(inicial.descripcion);
  const [categoria, setCategoria] = useState<Categoria | 'auto'>(esNuevo ? 'auto' : inicial.categoria);
  const [texto, setTexto] = useState(() => (inicial.bloques.length ? aTexto(inicial.bloques) : ''));
  const [compartir, setCompartir] = useState(false);
  const [verAyuda, setVerAyuda] = useState(esNuevo);

  const { bloques, errores } = useMemo(() => leerTexto(texto, ftp), [texto, ftp]);
  const tramos = useMemo(() => desplegar(bloques), [bloques]);
  const categoriaFinal: Categoria = categoria === 'auto' ? categoriaSegunIntensidad(bloques, nombre) : categoria;
  const teniaHorquilla = inicial.bloques.some((b) => 'horquilla' in b && b.horquilla);

  const entreno = (): Entrenamiento => ({
    ...inicial,
    nombre: nombre.trim() || 'Mi entrenamiento',
    descripcion: descripcion.trim(),
    categoria: categoriaFinal,
    propio: true,
    bloques,
  });
  const valido = bloques.length > 0 && errores.length === 0 && nombre.trim().length > 0;

  return (
    <section className="pantalla editor-texto">
      <div className="cabecera-pantalla">
        <button className="boton-volver" onClick={onVolver}>
          ← Mis entrenamientos
        </button>
        <h2>{esNuevo ? '✍️ Escribir un entrenamiento' : '✍️ Editar como texto'}</h2>
        <Ayuda clave="texto" />
      </div>

      <div className="rejilla-formulario">
        <label>
          Nombre
          <input type="text" value={nombre} maxLength={50} onChange={(ev) => setNombre(ev.target.value)} />
        </label>
        <label>
          Categoría
          <select value={categoria} onChange={(ev) => setCategoria(ev.target.value as Categoria | 'auto')}>
            <option value="auto">Automática ({CATEGORIAS.find((c) => c.id === categoriaFinal)?.nombre})</option>
            {CATEGORIAS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="ancho-completo">
          Descripción
          <input type="text" value={descripcion} maxLength={200} onChange={(ev) => setDescripcion(ev.target.value)} />
        </label>
      </div>

      <div className="texto-y-ayuda">
        <label className="area-texto">
          <span>Escribe los pasos (uno por línea)</span>
          <textarea
            value={texto}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            rows={14}
            placeholder={EJEMPLO_TEXTO}
            onChange={(ev) => setTexto(ev.target.value)}
          />
        </label>
        <div className="chuleta-texto">
          <button className="boton-secundario boton-mini" onClick={() => setVerAyuda((v) => !v)}>
            {verAyuda ? '▾' : '▸'} Cómo se escribe
          </button>
          {verAyuda && (
            <div className="chuleta-contenido">
              <p>
                Cada línea es un paso: <b>duración</b> y <b>potencia</b>.
              </p>
              <ul>
                <li>
                  <code>- 10m 65%</code> 10 minutos al 65 % del FTP
                </li>
                <li>
                  <code>- 30s 120%</code> 30 segundos al 120 %
                </li>
                <li>
                  <code>- 1m30s 240w</code> en vatios (se pasa a % con tu FTP de {ftp} W)
                </li>
                <li>
                  <code>- 10m 50-75%</code> rampa que sube del 50 al 75 %
                </li>
                <li>
                  <code>- 5m Z2</code> zonas Z1 a Z7
                </li>
                <li>
                  <code>- 20m libre</code> sin ERG (para tests a tope)
                </li>
              </ul>
              <p>
                <b>Repetir:</b> una línea con <code>4x</code> (puede llevar título: <code>Series 4x</code>) repite los pasos de
                debajo hasta la siguiente <b>línea en blanco</b>.
              </p>
              <p>Las líneas sin duración son títulos. Duraciones: 1h, 10m, 45s, 2', 30".</p>
              <button className="boton-secundario boton-mini" onClick={() => setTexto(EJEMPLO_TEXTO)}>
                Poner un ejemplo
              </button>
            </div>
          )}
        </div>
      </div>

      {errores.length > 0 && (
        <ul className="errores-texto">
          {errores.map((er) => (
            <li key={`${er.linea}-${er.mensaje}`}>
              Línea {er.linea}: {er.mensaje}
            </li>
          ))}
        </ul>
      )}

      {bloques.length > 0 ? (
        <>
          <GraficaEntrenamiento tramos={tramos} alto={110} />
          <p className="detalle">
            {formatoDuracion(duracionTotal(tramos))} · TSS {tss(tramos)} · {CATEGORIAS.find((c) => c.id === categoriaFinal)?.nombre}
          </p>
        </>
      ) : (
        <p className="vacio">Escribe algún paso y aquí verás la gráfica del entrenamiento.</p>
      )}
      {teniaHorquilla && <p className="detalle">Ojo: al guardarlo como texto se quita la 〰️ horquilla de sus bloques.</p>}

      {!yaCompartido && (
        <label className="casilla">
          <input type="checkbox" checked={compartir} onChange={(ev) => setCompartir(ev.target.checked)} />
          Compartirlo también con todo el grupo (sale en «Entrenamientos → Compartidos»)
        </label>
      )}

      <div className="botones-pie">
        <button className="boton-principal" onClick={() => onGuardar(entreno(), compartir)} disabled={!valido}>
          Guardar en mis entrenos
        </button>
        <button className="boton-secundario" onClick={() => onProbar(entreno())} disabled={!valido}>
          Probar ahora
        </button>
      </div>
    </section>
  );
}
