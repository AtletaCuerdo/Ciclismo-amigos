import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AYUDAS, marcarVista, useAyudaVista, type ClaveAyuda } from '../ayuda/ayuda';

/**
 * Botón ⓘ de la esquina de cada apartado. La primera vez que se entra, la explicación se abre sola
 * (`automatica`); luego solo al tocar el botón.
 */
export function Ayuda({ clave, automatica = true, className }: { clave: ClaveAyuda; automatica?: boolean; className?: string }) {
  const { vistas, lista } = useAyudaVista();
  const [abierta, setAbierta] = useState(false);
  useEffect(() => {
    if (automatica && lista && !vistas[clave]) setAbierta(true);
  }, [automatica, lista, vistas, clave]);
  const cerrar = () => {
    setAbierta(false);
    marcarVista(clave);
  };
  const a = AYUDAS[clave];
  return (
    <>
      <button
        type="button"
        className={`boton-ayuda${className ? ` ${className}` : ''}`}
        onClick={() => setAbierta(true)}
        aria-label={`¿Cómo funciona? ${a.titulo}`}
        title="¿Cómo funciona?"
      >
        ⓘ
      </button>
      {abierta &&
        createPortal(
          <div className="fondo-ayuda" onClick={cerrar}>
            <div className="tarjeta-ayuda" role="dialog" aria-modal="true" onClick={(ev) => ev.stopPropagation()}>
              <h3>{a.titulo}</h3>
              <p>{a.intro}</p>
              <ul>
                {a.puntos.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <button className="boton-principal" onClick={cerrar} autoFocus>
                ¡Entendido!
              </button>
              <small>Puedes volver a leerlo cuando quieras con el botón ⓘ.</small>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
