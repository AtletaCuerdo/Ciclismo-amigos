/**
 * Ventana flotante (Chrome en el ordenador): una ventanita siempre encima de las demás con
 * vatios, pulso, cadencia y el bloque del entreno, para rodar viendo una serie en otra ventana.
 * Usa Document Picture-in-Picture (no existe en Android, iPhone ni iPad).
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { moverRelojesA } from '../reloj';

interface ApiVentanaFlotante {
  requestWindow(opciones?: { width?: number; height?: number }): Promise<Window>;
  window: Window | null;
}

const api = (): ApiVentanaFlotante | undefined =>
  (window as unknown as { documentPictureInPicture?: ApiVentanaFlotante }).documentPictureInPicture;

/** Solo Chrome/Edge en el ordenador la tienen. */
export const hayVentanaFlotante = () => typeof window !== 'undefined' && !!api();

/** Copia los estilos de la web en la ventanita (para usar las mismas clases). */
function copiarEstilos(destino: Document) {
  for (const hoja of Array.from(document.styleSheets)) {
    try {
      const estilo = destino.createElement('style');
      estilo.textContent = Array.from(hoja.cssRules)
        .map((r) => r.cssText)
        .join('\n');
      destino.head.appendChild(estilo);
    } catch {
      if (hoja.href) {
        const enlace = destino.createElement('link');
        enlace.rel = 'stylesheet';
        enlace.href = hoja.href;
        destino.head.appendChild(enlace);
      }
    }
  }
}

export function useVentanaFlotante() {
  const [ventana, setVentana] = useState<Window | null>(null);
  const [error, setError] = useState<string | null>(null);

  const abrir = async () => {
    const a = api();
    if (!a) return;
    setError(null);
    try {
      const w = await a.requestWindow({ width: 340, height: 250 });
      copiarEstilos(w.document);
      w.document.title = 'RideCrew';
      w.document.body.className = 'flotante-cuerpo';
      // Mientras esté abierta, ella mueve la física, la grabación y el ERG (se ve siempre: Chrome no la frena)
      moverRelojesA(w);
      w.addEventListener('pagehide', () => {
        moverRelojesA(null);
        setVentana(null);
      });
      setVentana(w);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  const cerrar = () => ventana?.close();

  // Al salir del recorrido, se cierra
  useEffect(
    () => () => {
      api()?.window?.close();
      moverRelojesA(null);
    },
    [],
  );

  return { ventana, abrir, cerrar, error };
}

export interface DatosFlotante {
  potencia?: number;
  /** bien / regular / mal según el objetivo del entreno ('' si no hay). */
  cumplimiento: string;
  objetivoW?: number;
  pulso?: number;
  colorPulso?: string;
  cadencia?: number;
  velocidad: number;
  tiempo: string;
  km: string;
  /** «5′ a 240 W · quedan 1:45», o null rodando libre. */
  bloque: string | null;
  siguiente: string | null;
  /** 0 … 1 del bloque actual. */
  progreso: number | null;
  corriendo: boolean;
  sinVatios: boolean;
  onPausa: () => void;
}

export function VentanaFlotante({ ventana, d }: { ventana: Window; d: DatosFlotante }) {
  return createPortal(
    <div className="flotante">
      {d.sinVatios && <div className="flotante-aviso">⚠️ No llegan vatios del rodillo</div>}
      <div className="flotante-fila">
        <div className="flotante-dato principal">
          <strong className={d.cumplimiento}>{d.potencia ?? '--'}</strong>
          <small>W{d.objetivoW ? ` · obj. ${d.objetivoW}` : ''}</small>
        </div>
        <div className="flotante-dato">
          <strong style={d.colorPulso ? { color: d.colorPulso } : undefined}>{d.pulso ?? '--'}</strong>
          <small>ppm</small>
        </div>
        <div className="flotante-dato">
          <strong>{d.cadencia !== undefined ? Math.round(d.cadencia) : '--'}</strong>
          <small>rpm</small>
        </div>
      </div>
      {d.bloque && (
        <div className="flotante-bloque">
          <span>{d.bloque}</span>
          {d.progreso !== null && (
            <div className="flotante-barra">
              <div style={{ width: `${Math.round(d.progreso * 100)}%` }} />
            </div>
          )}
          {d.siguiente && <small>Luego: {d.siguiente}</small>}
        </div>
      )}
      <div className="flotante-pie">
        <span>
          ⏱ {d.tiempo} · {d.km} km · {d.velocidad.toFixed(1).replace('.', ',')} km/h
        </span>
        <button className={d.corriendo ? 'boton-secundario' : 'boton-primario'} onClick={d.onPausa}>
          {d.corriendo ? '⏸ Pausa' : '▶ Seguir'}
        </button>
      </div>
    </div>,
    ventana.document.body,
  );
}
