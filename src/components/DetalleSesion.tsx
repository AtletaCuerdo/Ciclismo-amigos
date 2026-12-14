import { useEffect, useState } from 'react';
import { cargarEntreno } from '../entrenamiento/almacen';
import type { Entreno, EntrenoGuardado } from '../entrenamiento/tipos';
import { tssDe } from '../entrenamiento/zonas';
import { cargarPerfil, fcMaxima } from '../recorrido/avatar';
import { ZonasEntreno } from './ZonasEntreno';

/** Detalle de una sesión guardada: TSS y distribución por zonas (carga sus muestras al abrirlo). */
export function DetalleSesion({ g }: { g: EntrenoGuardado }) {
  const [e, setE] = useState<Entreno | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let vivo = true;
    cargarEntreno(g)
      .then((x) => vivo && setE(x))
      .catch(() => vivo && setError(true));
    return () => {
      vivo = false;
    };
  }, [g]);
  if (error) return <p className="detalle">No se pudieron leer los datos de esta sesión.</p>;
  if (!e) return <p className="detalle">Cargando…</p>;
  const perfil = cargarPerfil();
  const ftp = g.resumen.ftp ?? perfil.ftp;
  const tss = g.resumen.tss ?? tssDe(e.muestras, ftp);
  const zonas = <ZonasEntreno muestras={e.muestras} ftp={ftp} fcMax={fcMaxima(perfil)} />;
  return (
    <div className="detalle-sesion">
      {tss !== undefined && (
        <p className="detalle">
          <strong>TSS {tss}</strong> · FTP de ese día {Math.round(ftp)} W
        </p>
      )}
      {zonas}
      {!e.muestras.some((m) => m.p !== undefined || m.hr) && <p className="detalle">Esta sesión no tiene vatios ni pulso grabados.</p>}
    </div>
  );
}
