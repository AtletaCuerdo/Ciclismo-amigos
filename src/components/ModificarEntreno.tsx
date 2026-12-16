import { useMemo, useState } from 'react';
import { desplegar, duracionTotal, formatoDuracion, tss, type Bloque, type Entrenamiento } from '../entrenamientos/tipos';
import { GraficaEntrenamiento } from './GraficaEntrenamiento';
import { EditorBloques } from './EditorEntrenamientos';

interface Props {
  entreno: Entrenamiento;
  ftp: number;
  /** Empieza con los bloques cambiados (el entreno sigue llamándose igual: el calendario y TriCoach lo reconocen). */
  onEmpezar: (e: Entrenamiento) => void;
  /** Guarda una copia como entreno propio. */
  onGuardarMio: (e: Entrenamiento) => void;
  onCerrar: () => void;
}

/**
 * «✏️ Modificar antes de empezar»: cambiar un entreno de la biblioteca (calentar más, una serie más, otra zona…)
 * solo para esta sesión. El original no se toca; si gusta, se guarda una copia en «mis entrenos».
 */
export function ModificarEntreno({ entreno, ftp, onEmpezar, onGuardarMio, onCerrar }: Props) {
  const [bloques, setBloques] = useState<Bloque[]>(() => structuredClone(entreno.bloques));
  const [version, setVersion] = useState(0);
  const [guardar, setGuardar] = useState(false);
  const [nombre, setNombre] = useState(`${entreno.nombre} (mío)`.slice(0, 50));
  const tramos = useMemo(() => desplegar(bloques), [bloques]);
  const originales = useMemo(() => desplegar(entreno.bloques), [entreno]);
  const cambiado = JSON.stringify(bloques) !== JSON.stringify(entreno.bloques);

  const empezar = () => {
    if (guardar) {
      const { deAmigo: _d, origen: _o, fecha: _f, ...resto } = entreno;
      onGuardarMio({ ...resto, id: `propio-${Date.now()}`, nombre: nombre.trim() || entreno.nombre, propio: true, bloques });
    }
    onEmpezar({ ...entreno, bloques });
  };

  return (
    <div className="fondo-modal fondo-modificar">
      <div className="modal modificar-entreno" role="dialog" aria-modal="true" aria-label={`Modificar ${entreno.nombre}`}>
        <div className="cabecera-panel">
          <h3>✏️ Modificar «{entreno.nombre}»</h3>
          <button className="boton-icono" onClick={onCerrar} aria-label="Cerrar">
            ✕
          </button>
        </div>
        <div className="modificar-cuerpo">
          <p className="detalle">
            Cambia lo que quieras: duraciones, series, zonas o vatios. Vale para esta sesión; el entreno de la biblioteca no se
            toca.
          </p>
          <GraficaEntrenamiento tramos={tramos} alto={100} ftp={ftp} />
          <p className="detalle">
            <strong>
              {formatoDuracion(duracionTotal(tramos))} · TSS {tss(tramos)}
            </strong>
            {cambiado && (
              <>
                {' '}
                (antes {formatoDuracion(duracionTotal(originales))} · TSS {tss(originales)}){' '}
                <button
                  className="boton-secundario boton-mini"
                  onClick={() => {
                    setBloques(structuredClone(entreno.bloques));
                    setVersion((v) => v + 1);
                  }}
                >
                  ↺ Dejarlo como estaba
                </button>
              </>
            )}
          </p>
          <EditorBloques key={version} bloques={bloques} onCambiar={setBloques} ftp={ftp} />
          <label className="casilla">
            <input type="checkbox" checked={guardar} onChange={(e) => setGuardar(e.target.checked)} />
            Guardarlo también en mis entrenos
          </label>
          {guardar && (
            <label className="nombre-copia">
              Nombre
              <input type="text" value={nombre} maxLength={50} onChange={(e) => setNombre(e.target.value)} />
            </label>
          )}
        </div>
        <div className="botones-pie">
          <button className="boton-principal" onClick={empezar} disabled={!bloques.length}>
            ▶ {cambiado ? 'Empezar así' : 'Empezar'}
          </button>
          <button className="boton-secundario" onClick={onCerrar}>
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
