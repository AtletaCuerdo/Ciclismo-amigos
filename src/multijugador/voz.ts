/**
 * 🎙️ Voz con los amigos de la salida en grupo, sin tocar la pantalla (como en los juegos online).
 *
 * La voz va directa de un aparato a otro (WebRTC, en malla: cada uno con cada uno; para grupos de
 * amigos de 2 a 6 sobra). Firebase solo sirve para que los aparatos se encuentren:
 *
 *   salas/{sala}/voz/{uid}               = { nombre, t, mudo? }   quién tiene la voz encendida
 *   salas/{sala}/vozSenales/{para}/{id}  = { de, tipo, datos, t }  mensajes para conectarse
 *
 * Para no llamarse los dos a la vez, llama siempre el de uid «menor». El micro va con cancelación
 * de eco y de ruido del navegador; aun así, mejor con auriculares (el ventilador y el rodillo).
 */
import { intervalo, quitarIntervalo } from '../reloj';

export type TipoSenal = 'oferta' | 'respuesta' | 'ice';
export interface Senal {
  de: string;
  tipo: TipoSenal;
  datos: string;
}
export interface Presente {
  uid: string;
  nombre: string;
  mudo?: boolean;
}

/** Cómo se encuentran los aparatos (Firebase en la web; en las pruebas, uno en memoria). */
export interface CanalVoz {
  anunciar(datos: { nombre: string; mudo: boolean }): Promise<void>;
  retirar(): Promise<void>;
  alCambiarPresentes(cb: (lista: Presente[]) => void): () => void;
  enviar(para: string, senal: Senal): Promise<void>;
  /** Llama a `cb` con cada mensaje que llega para mí (y lo borra). */
  alRecibir(cb: (s: Senal) => void): () => void;
}

export interface EstadoVoz {
  activa: boolean;
  conectando: boolean;
  mudo: boolean;
  yoHablando: boolean;
  /** Los demás con la voz encendida: si ya se les oye y si están hablando. */
  otros: { uid: string; nombre: string; conectado: boolean; hablando: boolean; mudo: boolean }[];
  error: string | null;
}

export const ESTADO_VOZ_APAGADA: EstadoVoz = { activa: false, conectando: false, mudo: false, yoHablando: false, otros: [], error: null };

/**
 * Micro y audio que se guardan entre una conexión y la siguiente: al cambiar de circuito la voz se
 * cuelga y vuelve a conectar sola, y en el iPad pedir otra vez el micro sin un toque puede fallar o
 * volver a sacar la pregunta del permiso. Así se reutiliza el que ya estaba abierto.
 */
export interface ReservaMicro {
  micro: MediaStream | null;
  ctx: AudioContext | null;
}

/** Suelta del todo el micro guardado (se apaga el indicador del micro del navegador). */
export function soltarReserva(r: ReservaMicro) {
  r.micro?.getTracks().forEach((t) => t.stop());
  r.micro = null;
  void r.ctx?.close().catch(() => undefined);
  r.ctx = null;
}

function microVivo(m: MediaStream | null): m is MediaStream {
  return !!m && m.getAudioTracks().some((t) => t.readyState === 'live');
}

const esIosVoz = () =>
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/** Cómo desbloquear el micro en este aparato. */
export function comoDesbloquearMicro() {
  if (esIosVoz()) return 'Abre Ajustes del iPad/iPhone → Bluefy → activa «Micrófono», vuelve aquí y toca otra vez «Hablar».';
  if (/Android/.test(navigator.userAgent))
    return 'Toca el candado (o ⚙️) a la izquierda de la dirección → Permisos → Micrófono → Permitir, y vuelve a tocar «Hablar».';
  return 'Pulsa el candado (o ⚙️) a la izquierda de la dirección de la web → Micrófono → Permitir, y recarga la página.';
}

/** Aviso según por qué no se pudo usar el micro. */
export function mensajeErrorMicro(e: unknown) {
  const nombre = (e as { name?: string } | null)?.name ?? '';
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia)
    return 'Este navegador no deja usar el micrófono. Usa Chrome (ordenador o Android) o Bluefy (iPad/iPhone).';
  if (['NotAllowedError', 'SecurityError', 'PermissionDeniedError'].includes(nombre))
    return `🔒 El micrófono está bloqueado para RideCrew (el navegador ya no vuelve a preguntar). ${comoDesbloquearMicro()}`;
  if (['NotReadableError', 'TrackStartError', 'AbortError'].includes(nombre))
    return 'El micrófono lo está usando otra app (WhatsApp, una llamada…). Ciérrala y vuelve a tocar «Hablar».';
  if (['NotFoundError', 'DevicesNotFoundError', 'OverconstrainedError'].includes(nombre))
    return 'Este aparato no tiene ningún micrófono disponible (¿cascos sin micro conectados?).';
  return 'No se pudo usar el micrófono. Revisa que el navegador tenga permiso para usarlo.';
}

/**
 * ¿El micro ya está bloqueado? (en el ordenador y Android se sabe antes de tocar; en iPhone/iPad no:
 * allí siempre dice que no). Llama a `cb` ahora y cada vez que cambie; devuelve cómo dejar de escuchar.
 */
export function vigilarMicroBloqueado(cb: (bloqueado: boolean) => void): () => void {
  let estado: PermissionStatus | null = null;
  let vivo = true;
  const alCambiar = () => estado && cb(estado.state === 'denied');
  if (!esIosVoz() && navigator.permissions?.query) {
    navigator.permissions
      .query({ name: 'microphone' as PermissionName })
      .then((p) => {
        if (!vivo) return;
        estado = p;
        alCambiar();
        p.addEventListener('change', alCambiar);
      })
      .catch(() => undefined);
  }
  return () => {
    vivo = false;
    estado?.removeEventListener('change', alCambiar);
  };
}

/** Servidores públicos para descubrir la dirección de cada uno (gratis). */
const SERVIDORES_ICE: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

interface Par {
  pc: RTCPeerConnection;
  audio: HTMLAudioElement;
  nivel?: () => number;
  /** Candidatos que llegan antes que la oferta o la respuesta. */
  pendientes: RTCIceCandidateInit[];
  llamo: boolean;
  /** Número de este intento de conexión: los mensajes de otro intento (viejos) no se mezclan. */
  n: string;
  /** Desde cuándo está sin conectar (0: conectado). */
  malDesde: number;
  creado: number;
}

/** Mensaje con el número de intento: { n, d } (las versiones de antes mandaban solo d). */
const envolver = (n: string, d: unknown) => JSON.stringify({ n, d });
function desenvolver(datos: string): { n?: string; d: unknown } {
  const x = JSON.parse(datos);
  return x && typeof x === 'object' && 'd' in x && typeof x.n === 'string' ? { n: x.n, d: x.d } : { d: x };
}
const nuevoN = () => Math.random().toString(36).slice(2, 10);

export class Voz {
  private micro: MediaStream | null = null;
  private pares = new Map<string, Par>();
  private presentes: Presente[] = [];
  private cancelar: (() => void)[] = [];
  private ctx: AudioContext | null = null;
  private nivelYo: (() => number) | null = null;
  private reloj: ReturnType<typeof setInterval> | null = null;
  private estado: EstadoVoz = { ...ESTADO_VOZ_APAGADA };
  private hablando = new Set<string>();
  /** Vigilante: reconecta solo lo que se ha caído o se ha quedado a medias. */
  private vigilante: number | null = null;
  /** Desde cuándo no está en la lista de la voz cada uno (al cambiar de circuito se le espera). */
  private ausentes = new Map<string, number>();

  constructor(
    private canal: CanalVoz,
    private miUid: string,
    private nombre: string,
    private alCambiar: (e: EstadoVoz) => void,
    /** Para las pruebas: un micro de mentira. */
    private pedirMicro: () => Promise<MediaStream> = () =>
      navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      }),
    /** Micro y audio de la conexión anterior (se reutilizan si siguen abiertos). */
    private reserva: ReservaMicro = { micro: null, ctx: null },
  ) {}

  private avisar(cambios: Partial<EstadoVoz> = {}) {
    this.estado = { ...this.estado, ...cambios };
    this.estado.otros = this.presentes
      .filter((p) => p.uid !== this.miUid)
      .map((p) => {
        const par = this.pares.get(p.uid);
        const estado = par?.pc.connectionState;
        return {
          uid: p.uid,
          nombre: p.nombre,
          mudo: !!p.mudo,
          conectado: estado === 'connected',
          hablando: this.hablando.has(p.uid),
        };
      });
    this.alCambiar({ ...this.estado });
  }

  get encendida() {
    return this.estado.activa;
  }

  /** Enciende el micro y entra en la conversación (llamar desde el toque del botón). */
  async encender() {
    if (this.estado.activa || this.estado.conectando) return;
    this.avisar({ conectando: true, error: null });
    if (microVivo(this.reserva.micro) && this.reserva.ctx && this.reserva.ctx.state !== 'closed') {
      // Vuelve a conectar (p. ej. tras cambiar de circuito) con el micro que ya estaba abierto
      this.ctx = this.reserva.ctx;
      this.micro = this.reserva.micro;
      this.micro.getAudioTracks().forEach((t) => (t.enabled = true));
      void this.ctx.resume().catch(() => undefined);
    } else {
      soltarReserva(this.reserva);
      try {
        // El audio (y en iOS el permiso del micro) tiene que arrancar con el toque del botón
        this.ctx = new AudioContext();
        void this.ctx.resume().catch(() => undefined);
        this.micro = await this.pedirMicro();
      } catch (e) {
        this.ctx?.close().catch(() => undefined);
        this.ctx = null;
        this.avisar({ conectando: false, error: mensajeErrorMicro(e) });
        return;
      }
      this.reserva.micro = this.micro;
      this.reserva.ctx = this.ctx;
    }
    this.nivelYo = this.medidor(this.micro) ?? null;
    this.escucharCanal();
    try {
      await this.canal.anunciar({ nombre: this.nombre, mudo: false });
    } catch {
      await this.apagar();
      this.avisar({ error: 'Firebase no deja usar la voz: hay que pegar las reglas nuevas.' });
      return;
    }
    // Quién está hablando (yo y los demás), 5 veces por segundo
    this.reloj = setInterval(() => this.medirHablando(), 200);
    this.vigilante = intervalo(() => this.vigilar(), 4000);
    this.avisar({ activa: true, conectando: false, mudo: false });
  }

  private escucharCanal() {
    this.cancelar.push(this.canal.alRecibir((s) => void this.recibir(s)));
    this.cancelar.push(this.canal.alCambiarPresentes((lista) => this.actualizarPresentes(lista)));
  }

  /**
   * Otra sala (cambio de circuito con el grupo): las llamadas que ya hay SIGUEN (la voz va directa
   * entre aparatos); solo cambia por dónde se encuentran. Antes se colgaba y se volvía a llamar, y a
   * veces no volvía a conectar.
   */
  async cambiarCanal(nuevo: CanalVoz) {
    if (!this.estado.activa) return;
    for (const c of this.cancelar) c();
    this.cancelar = [];
    await this.canal.retirar().catch(() => undefined);
    this.canal = nuevo;
    this.escucharCanal();
    await this.canal.anunciar({ nombre: this.nombre, mudo: this.estado.mudo }).catch(() => undefined);
  }

  /** Tras un corte de internet: vuelvo a decir que estoy (el servidor me quitó al cortarse). */
  reanunciar() {
    if (this.estado.activa) void this.canal.anunciar({ nombre: this.nombre, mudo: this.estado.mudo }).catch(() => undefined);
  }

  /**
   * Cada 4 s: llama a quien está y no tiene llamada, vuelve a llamar si una se ha quedado a medias o
   * caída (el de uid menor; el otro la cuelga para aceptar la nueva) y cuelga a quien lleva 30 s
   * fuera de la voz.
   */
  private vigilar() {
    const ahora = Date.now();
    const ahi = new Set(this.presentes.map((p) => p.uid));
    for (const uid of [...this.pares.keys()]) {
      if (ahi.has(uid)) {
        this.ausentes.delete(uid);
        continue;
      }
      if (!this.ausentes.has(uid)) this.ausentes.set(uid, ahora);
      else if (ahora - this.ausentes.get(uid)! > 30000) {
        this.ausentes.delete(uid);
        this.colgar(uid);
      }
    }
    for (const p of this.presentes) {
      if (p.uid === this.miUid) continue;
      const par = this.pares.get(p.uid);
      const llamoYo = this.miUid < p.uid;
      if (!par) {
        if (llamoYo) void this.llamar(p.uid);
        continue;
      }
      const estado = par.pc.connectionState;
      if (estado === 'connected') {
        par.malDesde = 0;
        continue;
      }
      par.malDesde ||= ahora;
      const limite = estado === 'disconnected' ? 6000 : llamoYo ? 12000 : 25000;
      if (ahora - par.malDesde < limite) continue;
      this.colgar(p.uid);
      if (llamoYo) void this.llamar(p.uid);
    }
    this.avisar();
  }

  /** @param guardarMicro deja el micro abierto para la próxima conexión (cambio de circuito). */
  async apagar(guardarMicro = false) {
    if (this.reloj) clearInterval(this.reloj);
    this.reloj = null;
    if (this.vigilante) quitarIntervalo(this.vigilante);
    this.vigilante = null;
    this.ausentes.clear();
    for (const c of this.cancelar) c();
    this.cancelar = [];
    for (const uid of [...this.pares.keys()]) this.colgar(uid);
    if (!guardarMicro || this.reserva.micro !== this.micro) {
      this.micro?.getTracks().forEach((t) => t.stop());
      await this.ctx?.close().catch(() => undefined);
      if (this.reserva.micro === this.micro) {
        this.reserva.micro = null;
        this.reserva.ctx = null;
      }
    }
    this.micro = null;
    this.nivelYo = null;
    this.ctx = null;
    this.presentes = [];
    this.hablando.clear();
    await this.canal.retirar().catch(() => undefined);
    this.estado = { ...ESTADO_VOZ_APAGADA, error: this.estado.error };
    this.avisar();
  }

  /** Silencia mi micro (los demás se me siguen oyendo). */
  silenciar(mudo: boolean) {
    this.micro?.getAudioTracks().forEach((t) => (t.enabled = !mudo));
    void this.canal.anunciar({ nombre: this.nombre, mudo }).catch(() => undefined);
    this.avisar({ mudo });
  }

  private actualizarPresentes(lista: Presente[]) {
    this.presentes = lista;
    // Los que se han ido no se cuelgan al momento (al cambiar de circuito cada uno llega a la sala
    // nueva a su tiempo): lo hace el vigilante si siguen fuera 30 s
    // Los nuevos: llama el de uid menor
    for (const p of lista) {
      if (p.uid === this.miUid || this.pares.has(p.uid)) continue;
      if (this.miUid < p.uid) void this.llamar(p.uid);
    }
    this.avisar();
  }

  private crearPar(uid: string, llamo: boolean, n = nuevoN()): Par {
    const pc = new RTCPeerConnection({ iceServers: SERVIDORES_ICE });
    for (const t of this.micro?.getTracks() ?? []) pc.addTrack(t, this.micro!);
    const audio = new Audio();
    audio.autoplay = true;
    // En iOS el audio tiene que estar en la página para sonar
    audio.setAttribute('playsinline', '');
    audio.style.display = 'none';
    document.body.appendChild(audio);
    const par: Par = { pc, audio, pendientes: [], llamo, n, malDesde: 0, creado: Date.now() };
    pc.ontrack = (ev) => {
      const flujo = ev.streams[0] ?? new MediaStream([ev.track]);
      audio.srcObject = flujo;
      void audio.play().catch(() => undefined);
      par.nivel = this.medidor(flujo);
    };
    pc.onicecandidate = (ev) => {
      if (ev.candidate)
        void this.canal.enviar(uid, { de: this.miUid, tipo: 'ice', datos: envolver(par.n, ev.candidate.toJSON()) }).catch(() => undefined);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' && this.pares.get(uid) === par) {
        // Se reintenta desde cero (llama otra vez el de uid menor; si no, lo hará el vigilante)
        this.colgar(uid);
        if (this.miUid < uid) setTimeout(() => this.presentes.some((p) => p.uid === uid) && !this.pares.has(uid) && void this.llamar(uid), 3000);
      }
      this.avisar();
    };
    this.pares.set(uid, par);
    return par;
  }

  private async llamar(uid: string) {
    if (this.pares.has(uid)) return;
    const par = this.crearPar(uid, true);
    try {
      const oferta = await par.pc.createOffer();
      await par.pc.setLocalDescription(oferta);
      await this.canal.enviar(uid, { de: this.miUid, tipo: 'oferta', datos: envolver(par.n, oferta) });
    } catch {
      // Se reintenta con el vigilante
    }
  }

  private async recibir(s: Senal) {
    if (!this.micro || s.de === this.miUid) return;
    try {
      const { n, d } = desenvolver(s.datos);
      if (s.tipo === 'oferta') {
        // Una oferta nueva sustituye a la conexión que hubiera con él
        if (this.pares.has(s.de)) this.colgar(s.de);
        const par = this.crearPar(s.de, false, n ?? nuevoN());
        await par.pc.setRemoteDescription(d as RTCSessionDescriptionInit);
        const respuesta = await par.pc.createAnswer();
        await par.pc.setLocalDescription(respuesta);
        await this.canal.enviar(s.de, { de: this.miUid, tipo: 'respuesta', datos: envolver(par.n, respuesta) });
        await this.vaciarPendientes(par);
      } else if (s.tipo === 'respuesta') {
        const par = this.pares.get(s.de);
        // Respuesta a otro intento (uno viejo): fuera
        if (!par || (n && n !== par.n) || par.pc.signalingState !== 'have-local-offer') return;
        await par.pc.setRemoteDescription(d as RTCSessionDescriptionInit);
        await this.vaciarPendientes(par);
      } else {
        const par = this.pares.get(s.de);
        const c = d as RTCIceCandidateInit;
        if (!par || (n && n !== par.n)) return;
        if (par.pc.remoteDescription) await par.pc.addIceCandidate(c);
        else par.pendientes.push(c);
      }
    } catch {
      // Un mensaje viejo o desordenado: se ignora (si falla la conexión, se reintenta sola)
    }
    this.avisar();
  }

  private async vaciarPendientes(par: Par) {
    for (const c of par.pendientes.splice(0)) await par.pc.addIceCandidate(c).catch(() => undefined);
  }

  private colgar(uid: string) {
    const par = this.pares.get(uid);
    if (!par) return;
    this.pares.delete(uid);
    this.hablando.delete(uid);
    par.pc.onconnectionstatechange = null;
    par.pc.close();
    par.audio.srcObject = null;
    par.audio.remove();
  }

  /** Volumen de un flujo de audio (0-1), para saber quién habla. */
  private medidor(flujo: MediaStream): (() => number) | undefined {
    if (!this.ctx) return undefined;
    try {
      const fuente = this.ctx.createMediaStreamSource(flujo);
      const analizador = this.ctx.createAnalyser();
      analizador.fftSize = 512;
      fuente.connect(analizador);
      const datos = new Uint8Array(analizador.fftSize);
      return () => {
        analizador.getByteTimeDomainData(datos);
        let suma = 0;
        for (const v of datos) suma += ((v - 128) / 128) ** 2;
        return Math.sqrt(suma / datos.length);
      };
    } catch {
      return undefined;
    }
  }

  private medirHablando() {
    const UMBRAL = 0.04;
    const yo = !this.estado.mudo && (this.nivelYo?.() ?? 0) > UMBRAL;
    let cambio = yo !== this.estado.yoHablando;
    for (const [uid, par] of this.pares) {
      const habla = (par.nivel?.() ?? 0) > UMBRAL;
      if (habla !== this.hablando.has(uid)) {
        cambio = true;
        if (habla) this.hablando.add(uid);
        else this.hablando.delete(uid);
      }
    }
    if (cambio) this.avisar({ yoHablando: yo });
  }
}

type Fb = typeof import('./firebase');

/** Encuentro por Firebase: presencia en `voz` y mensajes en `vozSenales` (con borrado al salir). */
export function canalFirebase(fb: Fb, sala: string, uid: string): CanalVoz {
  const miRef = fb.ref(fb.db, `salas/${sala}/voz/${uid}`);
  const buzon = fb.ref(fb.db, `salas/${sala}/vozSenales/${uid}`);
  return {
    async anunciar({ nombre, mudo }) {
      await fb.onDisconnect(miRef).remove();
      await fb.set(miRef, { nombre: nombre.slice(0, 30) || 'Ciclista', t: fb.serverTimestamp(), ...(mudo ? { mudo: true } : {}) });
    },
    async retirar() {
      await fb.onDisconnect(miRef).cancel().catch(() => undefined);
      await fb.remove(miRef);
      await fb.remove(buzon).catch(() => undefined);
    },
    alCambiarPresentes(cb) {
      return fb.onValue(fb.ref(fb.db, `salas/${sala}/voz`), (snap) => {
        const lista: Presente[] = [];
        snap.forEach((h) => {
          const v = h.val();
          if (v && typeof v.nombre === 'string') lista.push({ uid: h.key as string, nombre: v.nombre, mudo: !!v.mudo });
        });
        cb(lista);
      });
    },
    async enviar(para, s) {
      await fb.push(fb.ref(fb.db, `salas/${sala}/vozSenales/${para}`), { ...s, t: fb.serverTimestamp() });
    },
    alRecibir(cb) {
      // Cada mensaje se lee y se borra. Los muy viejos (de otra vez) se borran sin usarlos. Antes se
      // vaciaba el buzón entero al entrar y a veces se llevaba por delante una llamada recién llegada.
      return fb.onChildAdded(buzon, (snap) => {
        const v = snap.val();
        void fb.remove(snap.ref).catch(() => undefined);
        if (typeof v?.t === 'number' && Date.now() - v.t > 5 * 60000) return;
        if (v && typeof v.de === 'string' && typeof v.datos === 'string') cb({ de: v.de, tipo: v.tipo, datos: v.datos });
      });
    },
  };
}
