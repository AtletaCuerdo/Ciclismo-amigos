/**
 * 🏆 Rankings del grupo: totales de siempre (km en bici y corriendo, horas, desnivel, sesiones y tiempo a rueda)
 * y el récord de cada segmento del circuito.
 */
import { useEffect, useState } from 'react';
import { Ayuda } from './Ayuda';
import { leerRankings, type FilaRanking } from '../multijugador/rankings';
import { tablaGrupo, type MarcaGrupo } from '../recorrido/records';
import { segmentosDe, textoTiempo } from '../recorrido/segmentos';
import { CIRCUITOS, circuitoPorId } from '../recorrido/circuitos';
import { CIRCUITO_ID } from '../recorrido/perfil';

type Clave = 'metros' | 'segundos' | 'desnivel' | 'sesiones' | 'rueda' | 'correr';

const km = (m: number) => `${Math.round(m / 1000).toLocaleString('es-ES')} km`;
// Corriendo se suman pocos kilómetros: con un decimal, y que un primer trote no salga como «0 km»
const kmCorrer = (m: number) => `${(Math.max(m, 100) / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} km`;

const PESTANAS: { clave: Clave; nombre: string; valor: (f: FilaRanking) => string }[] = [
  { clave: 'metros', nombre: '🚴 Km en bici', valor: (f) => km(f.metros) },
  { clave: 'correr', nombre: '🏃 Km corriendo', valor: (f) => kmCorrer(f.correr) },
  { clave: 'segundos', nombre: 'Horas', valor: (f) => `${(f.segundos / 3600).toFixed(1).replace('.', ',')} h` },
  { clave: 'desnivel', nombre: 'Desnivel', valor: (f) => `${Math.round(f.desnivel).toLocaleString('es-ES')} m` },
  { clave: 'sesiones', nombre: 'Sesiones', valor: (f) => `${f.sesiones}` },
  { clave: 'rueda', nombre: 'Chupa ruedas 🧛', valor: (f) => textoTiempo(f.rueda * 1000) },
];

const MEDALLAS = ['🥇', '🥈', '🥉'];

export function PantallaRankings({ onVolver }: { onVolver: () => void }) {
  const [pestana, setPestana] = useState<Clave>('metros');
  const [datos, setDatos] = useState<{ filas: FilaRanking[]; miUid: string } | null>(null);
  const [records, setRecords] = useState<{ id: string; nombre: string; tabla: MarcaGrupo[]; miUid: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [circuito, setCircuito] = useState(CIRCUITO_ID);
  const segmentosCircuito = segmentosDe(circuitoPorId(circuito));

  useEffect(() => {
    leerRankings()
      .then(setDatos)
      .catch(() => setError('No se pudieron leer los rankings. Comprueba la conexión (o que las reglas de Firebase estén al día).'));
  }, []);

  useEffect(() => {
    setRecords([]);
    Promise.all(
      segmentosCircuito.map((s) =>
        tablaGrupo(s.id, circuito)
          .then(({ tabla, miUid }) => ({ id: s.id, nombre: s.nombre, tabla, miUid }))
          .catch(() => ({ id: s.id, nombre: s.nombre, tabla: [] as MarcaGrupo[], miUid: '' })),
      ),
    ).then(setRecords);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [circuito]);

  const actual = PESTANAS.find((p) => p.clave === pestana)!;
  const filas = [...(datos?.filas ?? [])].filter((f) => f[pestana] > 0).sort((a, b) => b[pestana] - a[pestana]);

  return (
    <section className="pantalla">
      <div className="cabecera-pantalla">
        <button className="boton-volver" onClick={onVolver}>
          ← Inicio
        </button>
        <h2>🏆 Rankings del grupo</h2>
        <Ayuda clave="rankings" />
      </div>
      <p className="detalle">Totales de siempre de cada uno. Se actualizan al terminar cada sesión. Lo que corres va en su propia
        clasificación; las demás son solo de bici.</p>

      <div className="pestanas-ranking" role="tablist">
        {PESTANAS.map((p) => (
          <button
            key={p.clave}
            role="tab"
            aria-selected={p.clave === pestana}
            className={p.clave === pestana ? 'activa' : undefined}
            onClick={() => setPestana(p.clave)}
          >
            {p.nombre}
          </button>
        ))}
      </div>

      {error && <p className="aviso">{error}</p>}
      {!datos && !error && <p className="detalle">Cargando…</p>}
      {datos && filas.length === 0 && <p className="vacio">Aún no hay datos. {pestana === 'correr' ? '¡Estrena la cinta!' : '¡Sal a rodar!'}</p>}
      <ol className="lista-ranking">
        {filas.map((f, i) => (
          <li key={f.uid} className={f.uid === datos?.miUid ? 'yo' : undefined}>
            <span className="ranking-puesto">{MEDALLAS[i] ?? `${i + 1}.`}</span>
            <span className="ranking-nombre">
              {f.nombre}
              {f.uid === datos?.miUid && ' (tú)'}
            </span>
            <span className="ranking-valor">{actual.valor(f)}</span>
          </li>
        ))}
      </ol>

      <h3 className="titulo-records">⛰️ Récords de los segmentos</h3>
      <div className="pestanas-ranking" role="tablist">
        {CIRCUITOS.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={c.id === circuito}
            className={c.id === circuito ? 'activa' : undefined}
            onClick={() => setCircuito(c.id)}
          >
            {c.nombre}
          </button>
        ))}
      </div>
      <div className="rejilla-records">
        {records.map((r) => {
          const segmento = segmentosCircuito.find((s) => s.id === r.id);
          if (!segmento) return null;
          const decimas = segmento.tipo === 'meta';
          const lider = r.tabla[0];
          const mio = r.tabla.find((m) => m.uid === r.miUid);
          const puesto = mio ? r.tabla.indexOf(mio) + 1 : null;
          return (
            <div key={r.id} className="tarjeta-record">
              <strong>{r.nombre}</strong>
              {lider ? (
                <span>
                  👑 {lider.uid === r.miUid ? 'Tú' : lider.nombre} · <b>{textoTiempo(lider.ms, decimas)}</b>
                </span>
              ) : (
                <span className="detalle">Sin tiempos todavía</span>
              )}
              {mio && lider && mio !== lider && (
                <span className="detalle">
                  Tú: {textoTiempo(mio.ms, decimas)} ({puesto}.º, +{textoTiempo(mio.ms - lider.ms, decimas)})
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
