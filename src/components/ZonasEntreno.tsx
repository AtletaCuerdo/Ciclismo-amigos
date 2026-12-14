import { useMemo } from 'react';
import type { Muestra } from '../entrenamiento/tipos';
import { ZONAS_POTENCIA, ZONAS_PULSO, tiempoZonasPotencia, tiempoZonasPulso, type Zona } from '../entrenamiento/zonas';
import { formatearTiempo } from './Metrica';

/** Distribución por zonas de una sesión: tiempo exacto en las 7 zonas de vatios y las 5 de pulso. */
export function ZonasEntreno({ muestras, ftp, fcMax }: { muestras: Muestra[]; ftp: number; fcMax: number }) {
  const potencia = useMemo(() => tiempoZonasPotencia(muestras, ftp), [muestras, ftp]);
  const pulso = useMemo(() => tiempoZonasPulso(muestras, fcMax), [muestras, fcMax]);
  if (!potencia && !pulso) return null;
  return (
    <div className="zonas-entreno">
      <h3>Distribución por zonas</h3>
      {potencia && <TablaZonas titulo={`⚡ Vatios · FTP ${Math.round(ftp)} W`} zonas={ZONAS_POTENCIA} segundos={potencia} />}
      {pulso && <TablaZonas titulo={`❤️ Pulso · FC máx. ${Math.round(fcMax)} ppm`} zonas={ZONAS_PULSO} segundos={pulso} />}
    </div>
  );
}

function TablaZonas({ titulo, zonas, segundos }: { titulo: string; zonas: Zona[]; segundos: number[] }) {
  const total = segundos.reduce((a, b) => a + b, 0) || 1;
  const maximo = Math.max(...segundos, 1);
  return (
    <div className="zonas-tabla">
      <div className="zonas-tabla-titulo">{titulo}</div>
      <div className="zonas-barra" aria-hidden>
        {zonas.map((z, i) =>
          segundos[i] > 0 ? <span key={z.id} style={{ width: `${(segundos[i] / total) * 100}%`, background: z.color }} /> : null,
        )}
      </div>
      <ul>
        {zonas.map((z, i) => (
          <li key={z.id} className={segundos[i] ? '' : 'vacia'}>
            <span className="zona-id" style={{ background: z.color }}>
              {z.id}
            </span>
            <span className="zona-nombre">
              {z.nombre} <span className="detalle">{z.rango}</span>
            </span>
            <span className="zona-pista">
              <span style={{ width: `${(segundos[i] / maximo) * 100}%`, background: z.color }} />
            </span>
            <span className="zona-tiempo">{formatearTiempo(segundos[i])}</span>
            <span className="zona-pct">{Math.round((segundos[i] / total) * 100)} %</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
