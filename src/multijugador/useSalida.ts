/**
 * Salida en grupo en tiempo real con Firebase Realtime Database.
 *
 * Estructura en la base de datos:
 *   salas/{sala}/ciclistas/{uid} = { nombre, nivel, vatios, velocidad, cadencia, distancia, t }
 *   salas/{sala}/avatares/{uid}  = { maillot, franja, culotte, casco, bici, piel }
 *   salas/{sala}/chat/{id}       = { uid, nombre, texto, t, audio?, dur? }  (mensajes del grupo;
 *                                   los de voz llevan el audio en texto base64)
 *   salas/{sala}/emojis/{uid}    = { e, t }  (emoji rápido que se ve unos segundos sobre el ciclista)
 *   salas/{sala}/quedada         = { anfitrion, nombre, modo, suministros, cambio, s }  (quedada: el anfitrión
 *                                   decide si se va todos juntos o en carrera libre y si hay geles)
 * El avatar va aparte: si las reglas de Firebase aún no lo permiten, falla solo
 * esa escritura y la salida en grupo sigue funcionando (con avatar por defecto). Lo mismo con el
 * nivel: si las reglas aún no lo admiten, mi nodo se publica sin él.
 *
 * - Cada ciclista escribe solo su nodo (lo imponen las reglas) una vez por segundo.
 * - onDisconnect() borra el nodo si se cierra la web o se pierde la conexión.
 * - Al reconectar se vuelve a registrar onDisconnect y a escribir el nodo completo.
 */
import { intervalo, quitarIntervalo } from '../reloj';
import { useEffect, useRef, useState } from 'react';
import { normalizarAvatar, type Avatar } from '../recorrido/avatar';
import { leerMiNivel } from '../entrenamiento/nivelPublico';

export const SALA_POR_DEFECTO = 'general';

/**
 * Publica mi avatar en la sala. Si las reglas de Firebase aún no conocen algún campo nuevo
 * (p. ej. la marca de la bici), se publica sin él para que al menos se vean los colores.
 */
async function escribirAvatar(fb: ModuloFirebase, ref: ReturnType<ModuloFirebase['ref']>, conHuecos: Avatar) {
  // (Firebase no admite campos sin valor, p. ej. la equipación recién quitada)
  const avatar = JSON.parse(JSON.stringify(conHuecos)) as Avatar;
  // Va todo, también lo de los gráficos nuevos (beluga, equipación dibujada, casco aero de ruta). Si las reglas de
  // Firebase rechazan algo, se reintenta sin eso (los demás ven al menos los colores)
  try {
    await fb.set(ref, avatar);
  } catch {
    const { especie: _e, equipacion: _q, cascoNuevo: _c, atuendo: _a, ...clasico } = avatar;
    try {
      await fb.set(ref, clasico);
    } catch {
      const { marca: _marca, ...sinMarca } = clasico;
      await fb.set(ref, sinMarca);
    }
  }
}
const CLAVE_NOMBRE = 'rodillos.nombreCiclista';
/** Un ciclista sin actualizar en este tiempo se oculta (p. ej. pestaña congelada). */
const CADUCIDAD_MS = 15000;

/** Emojis rápidos que se pueden lanzar mientras se rueda. */
export const EMOJIS = ['👍', '🔥', '💪', '😅', '🚀', '👋'];
/** Cuánto se ve un emoji sobre el ciclista (ms). */
export const EMOJI_MS = 5000;

export interface Ciclista {
  uid: string;
  /** Sala (circuito) en la que rueda: la rellena useConectados. */
  sala?: string;
  nombre: string;
  /** Nivel del 1 al 100 (si lo publica). */
  nivel?: number;
  vatios?: number;
  velocidad?: number; // km/h
  cadencia?: number; // rpm
  distancia?: number; // m
  /** «Siempre juntos»: uid del amigo con el que rueda pegado (el grupo se llama como él). */
  juntos?: string;
  /** Lo exigente que es su entrenamiento ahora (IF × intensidad; 0 en rodar libre). */
  exige?: number;
  /** Quedada: velocidad que llevaría él solo con lo que pedalea (km/h), para saber quién tira. */
  vp?: number;
  /** Quedada: se ha soltado del grupo (rueda por su cuenta hasta que el anfitrión reagrupe). */
  suelto?: boolean;
  /** Nombre del entrenamiento que está haciendo (para unirse a él desde «Amigos rodando ahora»). */
  en?: string;
  /** Corre en la cinta (se le ve corriendo, sin bici). */
  corre?: boolean;
  t: number; // hora del servidor (ms)
}

/**
 * «Su entreno»: el entrenamiento que hace un ciclista, para que otro lo haga con él a la vez
 * (`salas/{sala}/entrenos/{uid}`). `pos` es el segundo del entreno en el que iba a la hora `t` (del
 * servidor); si `corre`, sigue avanzando. Cada uno va a su FTP y con su propia intensidad (`int` es la del que lo publica).
 */
export interface EntrenoPublicado {
  /** El entrenamiento en JSON (nombre, categoría, bloques…). */
  def: string;
  id: string;
  pos: number;
  corre: boolean;
  int: number;
  t: number;
}

/**
 * Quedada de la sala: por defecto todos juntos (tira el que iría más rápido solo); el anfitrión
 * puede soltar el grupo («carrera libre», cada uno con sus vatios y el rebufo), reagruparlo y
 * permitir los suministros (geles, paradas…).
 */
export interface Quedada {
  anfitrion: string;
  nombre: string;
  modo: 'juntos' | 'libre';
  suministros: boolean;
  /** Hora del servidor del último cambio de modo (sirve para saber cuándo se ha reagrupado). */
  cambio: number;
  /** Punto del circuito donde se reagrupa (m). */
  s: number;
  /** El anfitrión se va a otro circuito (cruce o meta): el grupo va con él. `t`: hora de su aparato. */
  va: { c: string; s: number; t: number } | null;
}

export interface MisDatos {
  vatios?: number;
  velocidad?: number;
  cadencia?: number;
  distancia: number; // m
  juntos?: string | null;
  exige?: number;
  vp?: number;
  suelto?: boolean;
  /** Nombre del entreno que hago (o nada en rodar libre). */
  en?: string | null;
  corre?: boolean;
}

export interface Mensaje {
  id: string;
  uid: string;
  nombre: string;
  texto: string;
  /** Mensaje de voz: el audio como «data:audio/…;base64,…» y su duración (s). */
  audio?: string;
  dur?: number;
  t: number; // hora del servidor (ms)
}

/** Duración máxima de un mensaje de voz (s) y tamaño máximo del audio en texto. */
export const AUDIO_MAX_S = 20;
export const AUDIO_MAX_CARACTERES = 200000;

/** Mensajes que se cargan del chat (los últimos) y antigüedad máxima que se muestra. */
const MENSAJES_MAX = 40;
const MENSAJE_CADUCA_MS = 3 * 60 * 60 * 1000;
/** Los mensajes de más de un día los borra cualquiera al entrar (lo permiten las reglas). */
const MENSAJE_BORRAR_MS = 24 * 60 * 60 * 1000;
export const TEXTO_MAX = 200;

/** Ficha de las grupetas compartidas de una salida: quién las creó, cuándo y dónde salió cada una. */
export interface FichaGrupetas {
  t0: number;
  autor: string;
  lista: { vatios: number; s0: number }[];
}

export type EstadoSalida = 'fuera' | 'entrando' | 'dentro' | 'sin-conexion';

type ModuloFirebase = typeof import('./firebase');

export function cargarNombre() {
  try {
    return localStorage.getItem(CLAVE_NOMBRE) ?? '';
  } catch {
    return '';
  }
}

export function guardarNombre(nombre: string) {
  try {
    localStorage.setItem(CLAVE_NOMBRE, nombre);
  } catch {
    // no es grave
  }
}

/** Traduce los errores de Firebase a algo entendible. */
function mensaje(e: unknown) {
  const codigo = (e as { code?: string })?.code ?? '';
  if (/cuenta/.test(String((e as Error)?.message))) return 'Entra con tu cuenta para rodar con el grupo.';
  if (codigo.includes('unauthorized-domain'))
    return 'Este dominio no está autorizado en Firebase (Authentication → Configuración → Dominios autorizados).';
  if (codigo.includes('network-request-failed')) return 'Sin conexión a internet.';
  if (codigo.includes('PERMISSION_DENIED') || String(e).includes('permission_denied'))
    return 'Firebase ha rechazado los datos (revisa las reglas de la Realtime Database).';
  return e instanceof Error ? e.message : String(e);
}

export function useSalida(leerMisDatos: () => MisDatos, avatar: Avatar) {
  const [estado, setEstado] = useState<EstadoSalida>('fuera');
  const [error, setError] = useState<string | null>(null);
  const [ciclistas, setCiclistas] = useState<Ciclista[]>([]);
  const [miUid, setMiUid] = useState<string | null>(null);
  const [desfaseServidor, setDesfaseServidor] = useState(0);
  const [avatares, setAvatares] = useState<Record<string, Avatar>>({});
  const [avatarRechazado, setAvatarRechazado] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  /** Ficha de grupetas de la sala (null si no hay) y si ya se ha leído. */
  const [grupetas, setGrupetas] = useState<{ leida: boolean; ficha: FichaGrupetas | null }>({ leida: false, ficha: null });
  const [chatRechazado, setChatRechazado] = useState(false);
  const [emojis, setEmojis] = useState<Record<string, { e: string; t: number }>>({});
  const [quedada, setQuedada] = useState<Quedada | null>(null);
  const avatarRef = useRef(avatar);
  avatarRef.current = avatar;

  const leerRef = useRef(leerMisDatos);
  leerRef.current = leerMisDatos;

  // Todo lo necesario para salir limpiamente
  const sesion = useRef<{
    fb: ModuloFirebase;
    uid: string;
    sala: string;
    nombre: string;
    cancelar: (() => void)[];
    temporizador: number;
  } | null>(null);

  const unirse = async (nombreEscrito: string, sala = SALA_POR_DEFECTO) => {
    const nombre = nombreEscrito.trim().slice(0, 30);
    if (!nombre) {
      setError('Escribe tu nombre para que te vean los demás.');
      return;
    }
    if (sesion.current) return;
    guardarNombre(nombre);
    setError(null);
    setEstado('entrando');

    try {
      const fb = await import('./firebase');
      const usuario = await fb.usuarioActual();
      const uid = usuario.uid;
      const miRef = fb.ref(fb.db, `salas/${sala}/ciclistas/${uid}`);
      const miAvatarRef = fb.ref(fb.db, `salas/${sala}/avatares/${uid}`);
      const cancelar: (() => void)[] = [];

      // Se quita el nivel (y los datos de la quedada) si las reglas de Firebase aún no lo admiten
      let mandarNivel = true;
      let mandarQuedada = true;
      // Y el nombre del entreno si aún no están pegadas las reglas de «su entreno»
      let mandarEntreno = true;
      // Y que corre, si aún no está puesta su regla (los demás lo verían en bici)
      let mandarCorre = true;
      // Construye mi nodo completo (RTDB no admite undefined: se omite)
      const miNodo = () => {
        const d = leerRef.current();
        const nodo: Record<string, unknown> = {
          nombre,
          distancia: Math.round(Math.max(0, d.distancia)),
          t: fb.serverTimestamp(),
        };
        if (d.vatios !== undefined) nodo.vatios = Math.round(Math.max(0, Math.min(3000, d.vatios)));
        if (d.velocidad !== undefined) nodo.velocidad = Math.round(Math.max(0, Math.min(150, d.velocidad)) * 10) / 10;
        if (d.cadencia !== undefined) nodo.cadencia = Math.round(Math.max(0, Math.min(250, d.cadencia)));
        if (d.juntos) nodo.juntos = d.juntos.slice(0, 40);
        if (d.exige !== undefined) nodo.exige = Math.round(Math.max(0, Math.min(3, d.exige)) * 1000) / 1000;
        if (mandarQuedada && d.vp !== undefined) nodo.vp = Math.round(Math.max(0, Math.min(150, d.vp)) * 10) / 10;
        if (mandarQuedada && d.suelto) nodo.suelto = true;
        if (mandarEntreno && d.en) nodo.en = d.en.slice(0, 60);
        if (mandarCorre && d.corre) nodo.corre = true;
        const nivel = leerMiNivel();
        if (mandarNivel && nivel) nodo.nivel = nivel;
        return nodo;
      };
      const escribirNodo = async () => {
        for (;;) {
          try {
            await fb.set(miRef, miNodo());
            return;
          } catch (e) {
            // Primero sin el entreno, luego sin los datos de la quedada y luego sin el nivel (reglas antiguas)
            if (mandarCorre && leerRef.current().corre) mandarCorre = false;
            else if (mandarEntreno) mandarEntreno = false;
            else if (mandarQuedada) mandarQuedada = false;
            else if (mandarNivel) mandarNivel = false;
            else throw e;
          }
        }
      };

      // Cada vez que (re)conecta: registrar el borrado automático y escribir el nodo
      cancelar.push(
        fb.onValue(fb.ref(fb.db, '.info/connected'), async (snap) => {
          if (snap.val() !== true) {
            if (sesion.current) setEstado('sin-conexion');
            return;
          }
          try {
            await fb.onDisconnect(miRef).remove();
            await escribirNodo();
            setEstado('dentro');
            try {
              await fb.onDisconnect(miAvatarRef).remove();
              await escribirAvatar(fb, miAvatarRef, avatarRef.current);
              setAvatarRechazado(false);
            } catch {
              setAvatarRechazado(true);
            }
          } catch (e) {
            setError(mensaje(e));
          }
        }),
      );

      // Diferencia entre mi reloj y el del servidor, para saber qué datos son viejos
      cancelar.push(
        fb.onValue(fb.ref(fb.db, '.info/serverTimeOffset'), (snap) => setDesfaseServidor(Number(snap.val()) || 0)),
      );

      // Lista de ciclistas de la sala, en directo
      cancelar.push(
        fb.onValue(
          fb.ref(fb.db, `salas/${sala}/ciclistas`),
          (snap) => {
            const lista: Ciclista[] = [];
            snap.forEach((hijo) => {
              const v = hijo.val();
              if (v && typeof v.nombre === 'string') lista.push({ uid: hijo.key as string, ...v });
            });
            setCiclistas(lista);
          },
          (e) => setError(mensaje(e)),
        ),
      );

      // Avatares de la sala (si las reglas no lo permiten, se queda vacío)
      cancelar.push(
        fb.onValue(
          fb.ref(fb.db, `salas/${sala}/avatares`),
          (snap) => {
            const mapa: Record<string, Avatar> = {};
            snap.forEach((hijo) => {
              const a = normalizarAvatar(hijo.val());
              if (a) mapa[hijo.key as string] = a;
            });
            setAvatares(mapa);
          },
          () => setAvatares({}),
        ),
      );

      // Grupetas compartidas de la salida
      cancelar.push(
        fb.onValue(
          fb.ref(fb.db, `salas/${sala}/grupetas`),
          (snap) => {
            const v = snap.val();
            const lista = v && v.lista ? (Object.values(v.lista) as { vatios: number; s0: number }[]) : [];
            const valida = v && typeof v.t0 === 'number' && lista.every((g) => typeof g.vatios === 'number' && typeof g.s0 === 'number');
            setGrupetas({ leida: true, ficha: valida ? { t0: v.t0, autor: String(v.autor ?? ''), lista } : null });
          },
          () => setGrupetas({ leida: true, ficha: null }),
        ),
      );

      // Quedada de la sala (anfitrión, modo y suministros)
      cancelar.push(
        fb.onValue(
          fb.ref(fb.db, `salas/${sala}/quedada`),
          (snap) => {
            const v = snap.val();
            setQuedada(
              v && typeof v.anfitrion === 'string'
                ? {
                    anfitrion: v.anfitrion,
                    nombre: String(v.nombre ?? ''),
                    modo: v.modo === 'libre' ? 'libre' : 'juntos',
                    suministros: v.suministros === true,
                    cambio: Number(v.cambio) || 0,
                    s: Number(v.s) || 0,
                    va:
                      v.va && typeof v.va.c === 'string' && typeof v.va.s === 'number'
                        ? { c: v.va.c, s: v.va.s, t: Number(v.va.t) || 0 }
                        : null,
                  }
                : null,
            );
          },
          () => setQuedada(null),
        ),
      );

      // Emojis rápidos de los demás
      cancelar.push(
        fb.onValue(
          fb.ref(fb.db, `salas/${sala}/emojis`),
          (snap) => {
            const todos: Record<string, { e: string; t: number }> = {};
            snap.forEach((hijo) => {
              const v = hijo.val();
              if (v && typeof v.e === 'string' && typeof v.t === 'number') todos[hijo.key as string] = { e: v.e, t: v.t };
            });
            setEmojis(todos);
          },
          () => setEmojis({}),
        ),
      );

      // Chat del grupo: los últimos mensajes, en directo
      cancelar.push(
        fb.onValue(
          fb.query(fb.ref(fb.db, `salas/${sala}/chat`), fb.limitToLast(MENSAJES_MAX)),
          (snap) => {
            const lista: Mensaje[] = [];
            snap.forEach((hijo) => {
              const v = hijo.val();
              if (v && typeof v.texto === 'string' && typeof v.nombre === 'string')
                lista.push({
                  id: hijo.key as string,
                  uid: String(v.uid),
                  nombre: v.nombre,
                  texto: v.texto,
                  audio: typeof v.audio === 'string' && v.audio.startsWith('data:audio/') ? v.audio : undefined,
                  dur: typeof v.dur === 'number' ? v.dur : undefined,
                  t: Number(v.t) || 0,
                });
            });
            setMensajes(lista);
            setChatRechazado(false);
            // Limpieza: borrar los mensajes viejos para que la base de datos no crezca
            const limite = Date.now() - MENSAJE_BORRAR_MS;
            for (const m of lista)
              if (m.t && m.t < limite) fb.remove(fb.ref(fb.db, `salas/${sala}/chat/${m.id}`)).catch(() => undefined);
          },
          () => setChatRechazado(true),
        ),
      );

      // Envío de mis datos una vez por segundo
      const temporizador = intervalo(() => {
        escribirNodo().catch((e) => setError(mensaje(e)));
      }, 1000);

      sesion.current = { fb, uid, sala, nombre, cancelar, temporizador };
      setMiUid(uid);
    } catch (e) {
      setError(mensaje(e));
      setEstado('fuera');
    }
  };

  const salir = async () => {
    const s = sesion.current;
    if (!s) return;
    sesion.current = null;
    quitarIntervalo(s.temporizador);
    s.cancelar.forEach((c) => c());
    const miRef = s.fb.ref(s.fb.db, `salas/${s.sala}/ciclistas/${s.uid}`);
    const miAvatarRef = s.fb.ref(s.fb.db, `salas/${s.sala}/avatares/${s.uid}`);
    const miEntrenoRef = s.fb.ref(s.fb.db, `salas/${s.sala}/entrenos/${s.uid}`);
    entrenoPublicado.current = null;
    const misBotsRef = s.fb.ref(s.fb.db, `salas/${s.sala}/bots/${s.uid}`);
    if (botsPublicados.current !== null) {
      botsPublicados.current = null;
      void s.fb.onDisconnect(misBotsRef).cancel().catch(() => undefined);
      void s.fb.remove(misBotsRef).catch(() => undefined);
    }
    void s.fb.onDisconnect(miEntrenoRef).cancel().catch(() => undefined);
    void s.fb.remove(miEntrenoRef).catch(() => undefined);
    try {
      await s.fb.onDisconnect(miRef).cancel();
      await s.fb.remove(miRef);
      await s.fb.onDisconnect(miAvatarRef).cancel();
      await s.fb.remove(miAvatarRef).catch(() => undefined);
    } catch {
      // Si no hay conexión, lo borrará el onDisconnect registrado en el servidor
    }
    setCiclistas([]);
    setAvatares({});
    setMensajes([]);
    setEmojis({});
    setQuedada(null);
    setGrupetas({ leida: false, ficha: null });
    setEstado('fuera');
  };

  /**
   * Quedada: me hago anfitrión. `nueva`: empieza de cero (todos juntos, sin suministros); si no, solo
   * cambia el anfitrión y lo demás se queda como estaba.
   */
  const serAnfitrion = async (nueva: boolean, traigo?: { modo: 'juntos' | 'libre'; suministros: boolean }) => {
    const s = sesion.current;
    if (!s) return false;
    const ref = s.fb.ref(s.fb.db, `salas/${s.sala}/quedada`);
    try {
      if (nueva || !quedada || traigo)
        await s.fb.set(ref, {
          anfitrion: s.uid,
          nombre: s.nombre,
          // Si llego de otro circuito con mi grupo, la quedada sigue como estaba
          modo: traigo?.modo ?? 'juntos',
          suministros: traigo?.suministros ?? false,
          cambio: Date.now(),
          s: 0,
        });
      else await s.fb.update(ref, { anfitrion: s.uid, nombre: s.nombre });
      return true;
    } catch {
      return false;
    }
  };

  /** Pasa el mando de la quedada a otro ciclista de la sala. */
  const pasarMando = async (uid: string, nombre: string) => {
    const s = sesion.current;
    if (!s) return false;
    try {
      await s.fb.update(s.fb.ref(s.fb.db, `salas/${s.sala}/quedada`), { anfitrion: uid, nombre: nombre.slice(0, 30) || 'Ciclista' });
      return true;
    } catch {
      return false;
    }
  };

  /** El anfitrión avisa en la sala que deja de que se va a otro circuito (`c`) en el punto `s`. */
  const anunciarCambioCircuito = async (c: string, punto: number) => {
    const s = sesion.current;
    if (!s) return false;
    try {
      await s.fb.update(s.fb.ref(s.fb.db, `salas/${s.sala}/quedada`), {
        va: { c, s: Math.round(Math.max(0, Math.min(1000000, punto))), t: Date.now() },
      });
      return true;
    } catch {
      return false;
    }
  };

  /** Lista de bots publicada en `bots/{yo}` (null: nada publicado). */
  const botsPublicados = useRef<string | null>(null);

  /**
   * Bots del anfitrión: publica los míos (la lista solo cuando cambia; las posiciones siempre) para que los
   * vean los que van conmigo, o los quita (null). Si las reglas aún no lo admiten, solo los veo yo.
   */
  const publicarBots = async (b: { def: string; pos: string } | null) => {
    const s = sesion.current;
    if (!s) return false;
    const ref = s.fb.ref(s.fb.db, `salas/${s.sala}/bots/${s.uid}`);
    try {
      if (!b) {
        if (botsPublicados.current !== null) {
          botsPublicados.current = null;
          await s.fb.remove(ref);
        }
        return true;
      }
      if (b.def.length > 20000 || b.pos.length > 4000) return false;
      if (botsPublicados.current === b.def) await s.fb.update(ref, { pos: b.pos, t: s.fb.serverTimestamp() });
      else {
        await s.fb.onDisconnect(ref).remove();
        await s.fb.set(ref, { def: b.def, pos: b.pos, t: s.fb.serverTimestamp() });
        botsPublicados.current = b.def;
      }
      return true;
    } catch {
      return false;
    }
  };

  /** Escucha los bots que publica `uid` en mi sala (null si no tiene). Devuelve cómo dejar de escuchar. */
  const escucharBots = (uid: string, cb: (x: { def: string; pos: string; t: number } | null) => void) => {
    const s = sesion.current;
    if (!s) return () => undefined;
    return s.fb.onValue(
      s.fb.ref(s.fb.db, `salas/${s.sala}/bots/${uid}`),
      (snap) => {
        const v = snap.val();
        cb(v && typeof v.def === 'string' && typeof v.pos === 'string' ? { def: v.def, pos: v.pos, t: Number(v.t) || 0 } : null);
      },
      () => cb(null),
    );
  };

  /** ¿Hay algo publicado en `entrenos/{yo}`? (para no borrarlo una y otra vez) */
  const entrenoPublicado = useRef<string | null>(null);

  /**
   * Publica el entreno que hago (con `def` solo cuando cambia de entreno) o lo quita (null). Si las
   * reglas aún no lo admiten, no pasa nada: simplemente nadie podrá unirse a él.
   */
  const publicarEntreno = async (e: Omit<EntrenoPublicado, 't'> | null) => {
    const s = sesion.current;
    if (!s) return false;
    const ref = s.fb.ref(s.fb.db, `salas/${s.sala}/entrenos/${s.uid}`);
    try {
      if (!e) {
        if (entrenoPublicado.current !== null) {
          entrenoPublicado.current = null;
          await s.fb.remove(ref);
        }
        return true;
      }
      const datos = { pos: Math.round(Math.max(-60, Math.min(86400, e.pos))), corre: e.corre, int: Math.round(e.int), t: s.fb.serverTimestamp() };
      if (entrenoPublicado.current === e.id) await s.fb.update(ref, datos);
      else {
        await s.fb.onDisconnect(ref).remove();
        await s.fb.set(ref, { def: e.def, id: e.id.slice(0, 80), ...datos });
        entrenoPublicado.current = e.id;
      }
      return true;
    } catch {
      return false;
    }
  };

  /** Escucha el entreno que publica `uid` en mi sala (null si no hace ninguno). Devuelve cómo dejar de escuchar. */
  const escucharEntreno = (uid: string, cb: (e: EntrenoPublicado | null) => void) => {
    const s = sesion.current;
    if (!s) return () => undefined;
    return s.fb.onValue(
      s.fb.ref(s.fb.db, `salas/${s.sala}/entrenos/${uid}`),
      (snap) => {
        const v = snap.val();
        cb(
          v && typeof v.def === 'string' && typeof v.id === 'string' && typeof v.pos === 'number'
            ? { def: v.def, id: v.id, pos: v.pos, corre: v.corre === true, int: Number(v.int) || 100, t: Number(v.t) || 0 }
            : null,
        );
      },
      () => cb(null),
    );
  };

  /** Quedada (solo el anfitrión): cambia el modo (con el punto de reagrupar) o los suministros. */
  const cambiarQuedada = async (cambio: { modo?: 'juntos' | 'libre'; s?: number; suministros?: boolean }) => {
    const s = sesion.current;
    if (!s) return false;
    try {
      await s.fb.update(s.fb.ref(s.fb.db, `salas/${s.sala}/quedada`), {
        ...cambio,
        ...(cambio.s !== undefined ? { s: Math.round(Math.max(0, cambio.s)) } : {}),
        // Hora de este aparato (con la del servidor, el valor llega dos veces y se anunciaría doble)
        ...(cambio.modo ? { cambio: Date.now() } : {}),
      });
      return true;
    } catch {
      return false;
    }
  };

  /** Crea (o sustituye) las grupetas compartidas de la salida. */
  const publicarGrupetas = async (lista: { vatios: number; s0: number }[]) => {
    const s = sesion.current;
    if (!s) return false;
    try {
      await s.fb.set(s.fb.ref(s.fb.db, `salas/${s.sala}/grupetas`), {
        t0: s.fb.serverTimestamp(),
        autor: s.nombre,
        lista: lista.map((g) => ({ vatios: Math.round(g.vatios), s0: Math.round(Math.max(0, g.s0)) })),
      });
      return true;
    } catch {
      return false;
    }
  };

  /** Lanza un emoji: los demás lo ven unos segundos sobre mi ciclista. */
  const enviarEmoji = async (e: string) => {
    const s = sesion.current;
    if (!s || !EMOJIS.includes(e)) return false;
    try {
      await s.fb.set(s.fb.ref(s.fb.db, `salas/${s.sala}/emojis/${s.uid}`), { e, t: s.fb.serverTimestamp() });
      return true;
    } catch {
      return false;
    }
  };

  /** Envía un mensaje al chat del grupo. */
  const enviarMensaje = async (texto: string) => {
    const s = sesion.current;
    const limpio = texto.trim().slice(0, TEXTO_MAX);
    if (!s || !limpio) return false;
    try {
      await s.fb.push(s.fb.ref(s.fb.db, `salas/${s.sala}/chat`), {
        uid: s.uid,
        nombre: s.nombre,
        texto: limpio,
        t: s.fb.serverTimestamp(),
      });
      setChatRechazado(false);
      return true;
    } catch {
      setChatRechazado(true);
      return false;
    }
  };

  /** Envía un mensaje de voz al chat del grupo (audio ya grabado, en texto base64). */
  const enviarAudio = async (audio: string, dur: number) => {
    const s = sesion.current;
    if (!s || !audio.startsWith('data:audio/') || audio.length > AUDIO_MAX_CARACTERES) return false;
    try {
      await s.fb.push(s.fb.ref(s.fb.db, `salas/${s.sala}/chat`), {
        uid: s.uid,
        nombre: s.nombre,
        texto: '🎤',
        audio,
        dur: Math.round(Math.min(AUDIO_MAX_S, Math.max(0, dur)) * 10) / 10,
        t: s.fb.serverTimestamp(),
      });
      setChatRechazado(false);
      return true;
    } catch {
      setChatRechazado(true);
      return false;
    }
  };

  // Si cambio mi avatar estando en la salida, lo comparto al momento
  useEffect(() => {
    const s = sesion.current;
    if (!s || estado !== 'dentro') return;
    escribirAvatar(s.fb, s.fb.ref(s.fb.db, `salas/${s.sala}/avatares/${s.uid}`), avatar)
      .then(() => setAvatarRechazado(false))
      .catch(() => setAvatarRechazado(true));
  }, [avatar, estado]);

  // Al desmontar el componente (cerrar la web), salir
  useEffect(() => {
    return () => {
      void salir();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ocultar ciclistas cuyos datos llevan tiempo sin llegar
  const ahoraServidor = Date.now() + desfaseServidor;
  const visibles = ciclistas
    .filter((c) => ahoraServidor - c.t < CADUCIDAD_MS)
    .sort((a, b) => (b.distancia ?? 0) - (a.distancia ?? 0));

  const mensajesVisibles = mensajes.filter((m) => ahoraServidor - m.t < MENSAJE_CADUCA_MS);

  return {
    estado,
    error,
    ciclistas: visibles,
    miUid,
    avatares,
    avatarRechazado,
    desfaseServidor,
    mensajes: mensajesVisibles,
    chatRechazado,
    grupetas,
    publicarGrupetas,
    enviarMensaje,
    enviarAudio,
    /** Emoji de cada ciclista (solo los recientes, con su hora del servidor). */
    emojis: Object.fromEntries(Object.entries(emojis).filter(([, v]) => ahoraServidor - v.t < EMOJI_MS)),
    enviarEmoji,
    quedada,
    serAnfitrion,
    cambiarQuedada,
    publicarEntreno,
    escucharEntreno,
    publicarBots,
    escucharBots,
    pasarMando,
    anunciarCambioCircuito,
    unirse,
    salir,
  };
}

/**
 * Quién está rodando ahora en la sala, sin unirse (solo lectura): para la pantalla
 * de inicio, donde se elige al amigo junto al que aparecer.
 */
export function useConectados(activo: boolean, salas: string[] = [SALA_POR_DEFECTO]) {
  const [porSala, setPorSala] = useState<Record<string, Ciclista[]>>({});
  const clave = salas.join(',');
  const [desfaseServidor, setDesfaseServidor] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // Se vuelve a pintar cada pocos segundos para ocultar a quien deja de enviar datos
  const [, refrescar] = useState(0);

  useEffect(() => {
    if (!activo) {
      setPorSala({});
      return;
    }
    let cerrado = false;
    const cancelar: (() => void)[] = [];
    (async () => {
      try {
        const fb = await import('./firebase');
        await fb.usuarioActual();
        if (cerrado) return;
        cancelar.push(
          fb.onValue(fb.ref(fb.db, '.info/serverTimeOffset'), (snap) => setDesfaseServidor(Number(snap.val()) || 0)),
        );
        // Una escucha por circuito: así se ve a todos, vayan por donde vayan
        for (const sala of clave.split(',')) {
          cancelar.push(
            fb.onValue(
              fb.ref(fb.db, `salas/${sala}/ciclistas`),
              (snap) => {
                const lista: Ciclista[] = [];
                snap.forEach((hijo) => {
                  const v = hijo.val();
                  if (v && typeof v.nombre === 'string') lista.push({ uid: hijo.key as string, ...v, sala });
                });
                setPorSala((p) => ({ ...p, [sala]: lista }));
                setError(null);
              },
              (e) => setError(mensaje(e)),
            ),
          );
        }
      } catch (e) {
        if (!cerrado) setError(mensaje(e));
      }
    })();
    const id = setInterval(() => refrescar((n) => n + 1), 5000);
    return () => {
      cerrado = true;
      clearInterval(id);
      cancelar.forEach((c) => c());
    };
  }, [activo, clave]);

  const ahoraServidor = Date.now() + desfaseServidor;
  const visibles = Object.values(porSala)
    .flat()
    .filter((c) => ahoraServidor - c.t < CADUCIDAD_MS)
    .sort((a, b) => (b.distancia ?? 0) - (a.distancia ?? 0));
  return { ciclistas: visibles, error };
}
