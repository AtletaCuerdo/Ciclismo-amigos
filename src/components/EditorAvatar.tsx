import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Ayuda } from './Ayuda';
import {
  CASCOS,
  COLORES_PELO,
  EQUIPACIONES,
  MARCAS,
  MODELOS,
  NOMBRE_OGRO,
  PEINADOS,
  PIEL_OGRO,
  RUEDAS,
  TONOS_PIEL,
  avatarAleatorio,
  type Avatar,
  type Perfil,
} from '../recorrido/avatar';
import { materialPorId, tieneCorrer, tieneEquipacion, tieneMaterial, type TipoMaterial } from '../entrenamiento/ridecoins';
import { EQUIPACIONES_TIENDA, equipacionTiendaPorId, ponerEquipacion } from '../recorrido/equipacionesTienda';
import { ROPA_CORRER, atuendoDe, ponerCorrer, prendaCorrer, type PrendaCorrer } from '../recorrido/ropaCorrer';
import { Moneda } from './Moneda';

// La vista previa usa Three.js: se descarga solo al abrir el editor
const VistaPreviaAvatar = lazy(() => import('./VistaPreviaAvatar'));

interface Props {
  perfil: Perfil;
  onCambiar: (p: Perfil) => void;
  /** true si Firebase rechaza el avatar (faltan las reglas nuevas). */
  avatarRechazado: boolean;
  onVolver: () => void;
  /** RideCoins disponibles y compra de material (bici, ruedas, casco). */
  saldo: number;
  /** Compra el material y lo pone a la vez (`avatar`: lo que cambia en el ciclista). */
  onComprarMaterial: (id: string, avatar: Partial<Avatar>) => void;
  /** Compra una equipación de la tienda y se la pone. */
  onComprarEquipacion: (id: string) => void;
  /** Compra ropa o zapatillas de correr y se las pone. */
  onComprarCorrer: (id: string) => void;
  /** Está en modo correr: se abre por la ropa de correr. */
  corre?: boolean;
  /** Con los gráficos nuevos se puede abrir el vestuario 3D (beluga, equipaciones dibujadas…). */
  graficosNuevos?: boolean;
  /** Nombre que se dibuja en la equipación (vestuario). */
  nombre?: string;
}

type ClaveColor = 'maillot' | 'franja' | 'culotte' | 'casco' | 'bici' | 'bici2';

const PIEZAS: { clave: ClaveColor; nombre: string }[] = [
  { clave: 'maillot', nombre: 'Maillot' },
  { clave: 'franja', nombre: 'Franja' },
  { clave: 'culotte', nombre: 'Culotte' },
  { clave: 'casco', nombre: 'Casco' },
  { clave: 'bici', nombre: 'Cuadro' },
  { clave: 'bici2', nombre: 'Detalles bici' },
];

/** Botones de opción (uno elegido). */
function Opciones<T extends string>({
  opciones,
  valor,
  onElegir,
  precio,
}: {
  opciones: { id: T; nombre: string; descripcion?: string }[];
  valor: T;
  onElegir: (v: T) => void;
  /** Material que aún no se tiene: su precio en RideCoins (null o undefined: ya es tuyo). */
  precio?: (v: T) => number | null;
}) {
  return (
    <div className="opciones">
      {opciones.map((o) => {
        const p = precio?.(o.id) ?? null;
        return (
          <button
            key={o.id}
            className={`opcion${valor === o.id ? ' elegida' : ''}${p !== null ? ' bloqueada' : ''}`}
            onClick={() => onElegir(o.id)}
          >
            {o.nombre}
            {o.descripcion && <small>{o.descripcion}</small>}
            {p !== null && <small className="precio-material">🔒 <Moneda /> {p}</small>}
          </button>
        );
      })}
    </div>
  );
}

/** Personalización completa del ciclista, con vista previa 3D. */
export function EditorAvatar({ perfil, onCambiar, avatarRechazado, onVolver, saldo, onComprarMaterial, onComprarEquipacion, onComprarCorrer, corre, graficosNuevos, nombre }: Props) {
  const { avatar } = perfil;
  const avatarCorriendo = useMemo(() => ({ ...avatar, corre: true }), [avatar]);
  const cambiar = (parcial: Partial<Avatar>) => onCambiar({ ...perfil, avatar: { ...avatar, ...parcial } });
  const precio = (tipo: TipoMaterial) => (v: string) =>
    tieneMaterial(perfil.despensa, tipo, v) ? null : (materialPorId(`${tipo}:${v}`)?.precio ?? null);
  /** Al azar, pero sin ponerte material que no tienes (se queda el que llevas). */
  const alAzar = () => {
    const a = avatarAleatorio();
    const d = perfil.despensa;
    return {
      ...a,
      modelo: tieneMaterial(d, 'bici', a.modelo) ? a.modelo : avatar.modelo,
      ruedas: tieneMaterial(d, 'ruedas', a.ruedas) ? a.ruedas : avatar.ruedas,
      cascoModelo: tieneMaterial(d, 'casco', a.cascoModelo) ? a.cascoModelo : avatar.cascoModelo,
    };
  };
  /** Elige el material si ya es tuyo; si no, ofrece comprarlo con RideCoins y lo pone. */
  const elegirMaterial = (tipo: TipoMaterial, v: string, parcial: Partial<Avatar>) => {
    const m = materialPorId(`${tipo}:${v}`);
    if (!m || tieneMaterial(perfil.despensa, tipo, v)) return cambiar(parcial);
    if (saldo < m.precio) {
      window.alert(`${m.nombre}: ${m.precio} RideCoins. Tienes ${saldo}: te faltan ${m.precio - saldo}. ¡A rodar!`);
      return;
    }
    if (!window.confirm(`¿Comprar ${m.nombre} por ${m.precio} RideCoins? (${m.efecto}). Te quedarán ${saldo - m.precio}.`)) return;
    onComprarMaterial(m.id, parcial);
  };
  const [textoFtp, setTextoFtp] = useState(String(perfil.ftp));
  /** Equipación de la tienda: si es tuya se pone; si no, se ofrece comprarla (y se pone). */
  const elegirEquipacion = (id: string, s = saldo, d = perfil.despensa, comprar = onComprarEquipacion) => {
    const e = equipacionTiendaPorId(id);
    if (!e) return false;
    if (tieneEquipacion(d, id)) return true;
    if (s < e.precio) {
      window.alert(`Equipación «${e.nombre}»: ${e.precio} RideCoins. Tienes ${s}: te faltan ${e.precio - s}. ¡A rodar!`);
      return false;
    }
    if (!window.confirm(`¿Comprar la equipación «${e.nombre}» por ${e.precio} RideCoins? Te quedarán ${s - e.precio}.`)) return false;
    comprar(id);
    return 'comprada' as const;
  };

  // Ropa de correr (la del ciclista y la del corredor van por separado)
  const [viendo, setViendo] = useState<'bici' | 'correr'>(corre ? 'correr' : 'bici');
  const deCorrer = viendo === 'correr';
  const atuendo = atuendoDe(avatar);
  const traje = prendaCorrer(atuendo.arriba)?.diseno;
  /** true: ya es suya; 'comprada': se acaba de comprar (y poner); false: no. */
  const elegirCorrer = (id: string, s = saldo, d = perfil.despensa, comprar = onComprarCorrer) => {
    const p = prendaCorrer(id);
    if (!p) return false;
    if (tieneCorrer(d, id)) return true;
    if (s < p.precio) {
      window.alert(`${p.nombre}: ${p.precio} RideCoins. Tienes ${s}: te faltan ${p.precio - s}. ¡A moverse!`);
      return false;
    }
    if (!window.confirm(`¿Comprar ${p.nombre} por ${p.precio} RideCoins? Solo cambia tu aspecto, no tu velocidad. Te quedarán ${s - p.precio}.`)) return false;
    comprar(id);
    return 'comprada' as const;
  };
  const prendas = (parte: PrendaCorrer['parte']) => (
    <Opciones
      opciones={ROPA_CORRER.filter((p) => p.parte === parte).map((p) => ({ id: p.id, nombre: p.nombre, descripcion: p.descripcion }))}
      valor={atuendo[parte]}
      precio={(id) => (tieneCorrer(perfil.despensa, id) ? null : prendaCorrer(id)!.precio)}
      onElegir={(id) => {
        if (elegirCorrer(id) === true) cambiar(ponerCorrer(avatar, id));
      }}
    />
  );

  // Vestuario de los gráficos nuevos (su código solo se descarga al abrirlo)
  const ultimo = useRef({ perfil, saldo, onCambiar, onComprarMaterial, onComprarEquipacion, onComprarCorrer });
  ultimo.current = { perfil, saldo, onCambiar, onComprarMaterial, onComprarEquipacion, onComprarCorrer };
  const [vestuario, setVestuario] = useState<'no' | 'abriendo' | 'abierto'>('no');
  const quitarVestuario = useRef<(() => void) | null>(null);
  useEffect(() => () => quitarVestuario.current?.(), []);
  const abrirVestuario = async () => {
    if (vestuario !== 'no') return;
    setVestuario('abriendo');
    try {
      const { abrirVestuario: abrir } = await import('../mundo3d/vestuarioWeb');
      const tipos = { modelo: 'bici', ruedas: 'ruedas', cascoModelo: 'casco' } as const;
      const material = (grupo: string, id: string) =>
        grupo in tipos ? materialPorId(`${tipos[grupo as keyof typeof tipos]}:${id}`) : undefined;
      setVestuario('abierto');
      quitarVestuario.current = abrir({
        avatar: ultimo.current.perfil.avatar,
        nombre: nombre ?? '',
        pestana: deCorrer ? 'correr' : undefined,
        tienda: {
          precio: (grupo, id) => {
            if (grupo === 'correr') return tieneCorrer(ultimo.current.perfil.despensa, id) ? null : (prendaCorrer(id)?.precio ?? null);
            if (grupo === 'equipacion') {
              const e = equipacionTiendaPorId(id);
              return e && !tieneEquipacion(ultimo.current.perfil.despensa, id) ? e.precio : null;
            }
            const m = material(grupo, id);
            return m && !tieneMaterial(ultimo.current.perfil.despensa, m.tipo, m.valor) ? m.precio : null;
          },
          elegir: (grupo, id) => {
            const { perfil: p, saldo: s, onComprarMaterial: comprar } = ultimo.current;
            if (grupo === 'correr') return !!elegirCorrer(id, s, p.despensa, ultimo.current.onComprarCorrer);
            if (grupo === 'equipacion') return !!elegirEquipacion(id, s, p.despensa, ultimo.current.onComprarEquipacion);
            const m = material(grupo, id);
            if (!m || tieneMaterial(p.despensa, m.tipo, m.valor)) return true;
            if (s < m.precio) {
              window.alert(`${m.nombre}: ${m.precio} RideCoins. Tienes ${s}: te faltan ${m.precio - s}. ¡A rodar!`);
              return false;
            }
            if (!window.confirm(`¿Comprar ${m.nombre} por ${m.precio} RideCoins? (${m.efecto}). Te quedarán ${s - m.precio}.`)) return false;
            comprar(m.id, {});
            return true;
          },
        },
        // Con la equipación puesta, sus colores para los gráficos clásicos
        alUsar: (a) => ultimo.current.onCambiar({ ...ultimo.current.perfil, avatar: { ...a, ...(a.equipacion ? ponerEquipacion(a.equipacion) : {}) } }),
        alCerrar: () => {
          quitarVestuario.current = null;
          setVestuario('no');
        },
      });
    } catch (e) {
      console.error('No se pudo abrir el vestuario', e);
      window.alert('No se ha podido abrir el vestuario. Comprueba la conexión.');
      setVestuario('no');
    }
  };

  return (
    <section className="pantalla">
      <div className="cabecera-pantalla">
        <button className="boton-volver" onClick={onVolver}>
          ← Inicio
        </button>
        <h2>Tu ciclista</h2>
        <Ayuda clave="avatar" />
        <button className="boton-secundario" onClick={() => cambiar(alAzar())}>
          🎲 Al azar
        </button>
      </div>

      <div className="editor-avatar">
        <div className="columna-previa">
          <Suspense fallback={<div className="vista-previa-avatar cargando">Cargando…</div>}>
            <VistaPreviaAvatar avatar={deCorrer ? avatarCorriendo : avatar} />
          </Suspense>
          {avatarRechazado && (
            <p className="aviso">
              Firebase aún no acepta este avatar: falta actualizar las reglas de la Realtime Database. Los demás te
              verán con colores por defecto.
            </p>
          )}
        </div>

        <div className="controles-avatar">
          <div className="selector-deporte" role="group" aria-label="Qué ropa quieres cambiar">
            <button className={`boton-secundario ${deCorrer ? '' : 'activo'}`} aria-pressed={!deCorrer} onClick={() => setViendo('bici')}>
              🚴 En bici
            </button>
            <button className={`boton-secundario ${deCorrer ? 'activo' : ''}`} aria-pressed={deCorrer} onClick={() => setViendo('correr')}>
              🏃 Corriendo
            </button>
          </div>
          {graficosNuevos && (
            <div className="aviso-vestuario">
              <button className="boton-principal" onClick={() => void abrirVestuario()} disabled={vestuario !== 'no'}>
                {vestuario === 'no' ? '👕 Abrir el vestuario 3D' : 'Abriendo el vestuario…'}
              </button>
              <p className="detalle">
                Gráficos nuevos: equipaciones dibujadas, la beluga y más, en un estudio con mucha más calidad.
                {avatar.especie === 'beluga'
                  ? ' Ahora vas de beluga: con los gráficos clásicos te verán como persona.'
                  : avatar.especie === 'ogro'
                    ? ` Ahora vas de ${NOMBRE_OGRO}, el ogro: se le cambian la equipación, el casco y la bici.`
                  : avatar.equipacion
                    ? ' Llevas una equipación dibujada: los colores de abajo solo se ven con los gráficos clásicos.'
                    : ''}
              </p>
            </div>
          )}
          <h3>Cuerpo</h3>
          <Opciones
            opciones={[
              { id: 'hombre' as const, nombre: 'Hombre' },
              { id: 'mujer' as const, nombre: 'Mujer' },
              { id: 'ogro' as const, nombre: NOMBRE_OGRO },
            ]}
            valor={avatar.especie === 'ogro' ? 'ogro' : avatar.sexo}
            onElegir={(sexo) =>
              sexo === 'ogro'
                ? // Cherk: la piel verde se guarda en el avatar (y la beluga, si la llevaba, se cambia por él)
                  cambiar({ especie: 'ogro', sexo: 'hombre', piel: PIEL_OGRO })
                : cambiar({
                    sexo,
                    ...(avatar.especie === 'ogro' ? { especie: undefined, piel: TONOS_PIEL[Math.min(2, TONOS_PIEL.length - 1)] } : {}),
                  })
            }
          />
          {avatar.especie === 'ogro' ? (
            <p className="detalle">
              {NOMBRE_OGRO} es un ogro con su piel verde, sus orejas y sus colmillos: lleva la equipación, el casco y la bici que
              elijas.
            </p>
          ) : (
          <>
          <div className="tonos-piel">
            {TONOS_PIEL.map((t) => (
              <button
                key={t}
                className={`tono${avatar.piel === t ? ' elegido' : ''}`}
                style={{ background: t }}
                onClick={() => cambiar({ piel: t })}
                aria-label={`Tono de piel ${t}`}
              />
            ))}
          </div>

          <h3>Pelo</h3>
          <Opciones opciones={PEINADOS} valor={avatar.pelo} onElegir={(pelo) => cambiar({ pelo })} />
          <div className="tonos-piel">
            {COLORES_PELO.map((c) => (
              <button
                key={c}
                className={`tono${avatar.colorPelo === c ? ' elegido' : ''}`}
                style={{ background: c }}
                onClick={() => cambiar({ colorPelo: c })}
                aria-label={`Color de pelo ${c}`}
              />
            ))}
          </div>
          <label className="casilla">
            <input type="checkbox" checked={avatar.barba} onChange={(e) => cambiar({ barba: e.target.checked })} />
            Barba
          </label>
          {avatar.pelo === 'corto' && avatar.cascoModelo !== 'gorra' && (
            <p className="detalle">Con casco, el pelo corto queda aplastado debajo (como en la realidad).</p>
          )}
          </>
          )}

          {deCorrer && (
            <>
              <h3>Parte de arriba</h3>
              {prendas('arriba')}
              {traje ? (
                <p className="detalle">El tritraje es de una pieza: lleva su propio pantalón y los colores del equipo.</p>
              ) : (
                <>
                  <h3>Parte de abajo</h3>
                  {prendas('abajo')}
                  <h3>Colores</h3>
                  <div className="rejilla-colores">
                    <label>
                      <input type="color" value={atuendo.color} onChange={(e) => cambiar({ atuendo: { ...atuendo, color: e.target.value } })} />
                      Arriba
                    </label>
                    <label>
                      <input type="color" value={atuendo.color2} onChange={(e) => cambiar({ atuendo: { ...atuendo, color2: e.target.value } })} />
                      Abajo
                    </label>
                  </div>
                </>
              )}
              <h3>Zapatillas</h3>
              {prendas('zapas')}
              <p className="detalle">
                Las zapatillas y la ropa solo cambian tu aspecto: corriendo vas siempre a la velocidad de tu cinta.
              </p>
            </>
          )}

          {!deCorrer && (
          <>
          <h3>Casco</h3>
          <Opciones
            opciones={CASCOS}
            valor={avatar.cascoModelo}
            precio={precio('casco')}
            onElegir={(cascoModelo) => elegirMaterial('casco', cascoModelo, { cascoModelo })}
          />

          <h3>Equipaciones</h3>
          <div className="equipaciones">
            {EQUIPACIONES.map((e) => (
              <button
                key={e.nombre}
                className="equipacion"
                onClick={() => cambiar({ ...e.colores, equipacion: undefined })}
                title={e.nombre}
                style={{
                  background: `linear-gradient(180deg, ${e.colores.maillot} 0 45%, ${e.colores.franja} 45% 60%, ${e.colores.culotte} 60%)`,
                }}
              >
                <span>{e.nombre}</span>
              </button>
            ))}
          </div>

          <h3>Equipaciones de la tienda</h3>
          <p className="detalle">
            {graficosNuevos ? 'Dibujadas en los gráficos nuevos' : 'Con los gráficos nuevos se ven dibujadas (logos, rayas, tu nombre)'}; aquí,
            con sus colores.
          </p>
          <div className="equipaciones">
            {EQUIPACIONES_TIENDA.map((e) => {
              const tuya = tieneEquipacion(perfil.despensa, e.id);
              return (
                <button
                  key={e.id}
                  className={`equipacion ancha${avatar.equipacion === e.id ? ' elegida' : ''}`}
                  onClick={() => {
                    if (elegirEquipacion(e.id) === true) cambiar(ponerEquipacion(e.id));
                  }}
                  title={e.nombre}
                  style={{ background: `linear-gradient(180deg, ${e.maillot} 0 45%, ${e.franja} 45% 60%, ${e.culotte} 60%)` }}
                >
                  <span>
                    {e.nombre}
                    {!tuya && (
                      <>
                        {' '}
                        🔒 <Moneda /> {e.precio}
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <h3>Colores</h3>
          <div className="rejilla-colores">
            {PIEZAS.map((p) => (
              <label key={p.clave}>
                <input type="color" value={avatar[p.clave]} onChange={(e) => cambiar({ [p.clave]: e.target.value, ...(p.clave === 'maillot' || p.clave === 'franja' || p.clave === 'culotte' ? { equipacion: undefined } : {}) })} />
                {p.nombre}
              </label>
            ))}
          </div>

          <h3>Bici</h3>
          <Opciones
            opciones={MODELOS}
            valor={avatar.modelo}
            precio={precio('bici')}
            onElegir={(modelo) => elegirMaterial('bici', modelo, { modelo })}
          />

          <h3>Marca del cuadro</h3>
          <Opciones opciones={MARCAS} valor={avatar.marca} onElegir={(marca) => cambiar({ marca })} />

          <h3>Ruedas</h3>
          <Opciones
            opciones={RUEDAS.map((r) => ({
              ...r,
              descripcion: r.id === 'lenticular' ? 'Trasera lenticular, delantera de perfil alto' : undefined,
            }))}
            valor={avatar.ruedas}
            precio={precio('ruedas')}
            onElegir={(ruedas) => elegirMaterial('ruedas', ruedas, { ruedas })}
          />

          </>
          )}

          <h3>Datos para entrenar</h3>
          <div className="fila-peso">
            <span>Peso</span>
            <input
              type="range"
              min={40}
              max={130}
              step={1}
              value={perfil.pesoKg}
              onChange={(e) => onCambiar({ ...perfil, pesoKg: Number(e.target.value) })}
              aria-label="Peso"
            />
            <strong>{perfil.pesoKg} kg</strong>
          </div>
          <label className="campo-ftp">
            <span>FTP</span>
            <input
              type="text"
              inputMode="numeric"
              value={textoFtp}
              onChange={(e) => {
                setTextoFtp(e.target.value);
                const v = Number(e.target.value);
                if (v >= 50 && v <= 600) onCambiar({ ...perfil, ftp: Math.round(v) });
              }}
            />
            <span>W</span>
          </label>
          <p className="detalle">
            El peso y el FTP no se comparten con nadie. El FTP marca la intensidad de los entrenamientos; si no lo sabes,
            haz el «Test de rampa» en Entrenamientos → Test.
          </p>
        </div>
      </div>
    </section>
  );
}
