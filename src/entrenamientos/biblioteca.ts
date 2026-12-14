/**
 * Biblioteca ampliada de entrenamientos (propios de RideCrew), basados en los protocolos
 * clásicos del entrenamiento por potencia. Se suman al catálogo base (catalogo.ts).
 * Potencias en % del FTP; m(10) = 10 minutos.
 */
import type { Bloque, Entrenamiento } from './tipos';

const m = (minutos: number) => Math.round(minutos * 60);
const c = (minutos: number, potencia: number): Bloque => ({ tipo: 'constante', duracionS: m(minutos), potencia });
const r = (minutos: number, desde: number, hasta: number): Bloque => ({ tipo: 'rampa', duracionS: m(minutos), desde, hasta });
/** Series: n × (on min al p% + off min al q%). */
const s = (n: number, on: number, p: number, off: number, q: number): Bloque => ({
  tipo: 'intervalos',
  repeticiones: n,
  onS: m(on),
  onPotencia: p,
  offS: m(off),
  offPotencia: q,
});
/** Tramo sin ERG (a tope o a sensaciones); la potencia es orientativa. */
const libre = (minutos: number, potencia: number): Bloque => ({ tipo: 'constante', duracionS: m(minutos), potencia, libre: true });
const rep = (n: number, bloques: Bloque[]) => Array.from({ length: n }, () => bloques).flat();

/** Calentamiento progresivo con activaciones cortas. */
const calentar = (min = 10, hasta = 72): Bloque[] => [r(min, 45, hasta)];
const calentarActivo = (): Bloque[] => [r(8, 45, 70), s(3, 0.5, 105, 1, 55), c(2, 60)];
const volverCalma = (min = 5): Bloque[] => [r(min, 60, 42)];

type Def = Omit<Entrenamiento, 'bloques'> & { bloques: Bloque[] };

const RECOVERY: Def[] = [
  { id: 'b-rec-15', nombre: 'Soltura 15′', categoria: 'recovery', descripcion: 'Un cuarto de hora muy suave para mover las piernas sin cansarlas.', bloques: [r(3, 40, 50), c(9, 50), r(3, 50, 40)] },
  { id: 'b-rec-40-onda', nombre: 'Ondas suaves 40′', categoria: 'recovery', descripcion: 'Zona 1 con ondulaciones muy ligeras entre el 45 % y el 58 %.', bloques: [r(5, 40, 50), ...rep(5, [r(3, 48, 58), r(3, 58, 48)]), r(5, 50, 40)] },
  { id: 'b-rec-50-pierna', nombre: 'Recuperación con agilidad 50′', categoria: 'recovery', descripcion: 'Rodaje suave con 8 aceleraciones de cadencia de 30″ (sube a 110 rpm sin subir los vatios).', bloques: [r(8, 40, 55), s(8, 0.5, 58, 3.5, 52), r(10, 55, 40)] },
  { id: 'b-rec-30-plano', nombre: 'Llano tranquilo 30′', categoria: 'recovery', descripcion: 'Media hora constante al 55 %: ideal el día después de una carrera.', bloques: [r(5, 40, 55), c(20, 55), r(5, 55, 40)] },
  { id: 'b-rec-70', nombre: 'Rodaje regenerativo 70′', categoria: 'recovery', descripcion: 'Una hora larga en zona 1 para volumen sin carga.', bloques: [r(8, 40, 54), c(25, 55), c(4, 50), c(25, 56), r(8, 54, 40)] },
  { id: 'b-rec-25-pedales', nombre: 'Pedaleo redondo 25′', categoria: 'recovery', descripcion: 'Suave, con 5 bloques de 1′ pensando en pedalear redondo y sin tirones.', bloques: [r(4, 40, 52), s(5, 1, 56, 2, 50), r(6, 52, 40)] },
  { id: 'b-rec-45-escalera', nombre: 'Escalera suave 45′', categoria: 'recovery', descripcion: 'Sube del 45 % al 60 % en escalones de 5′ y vuelve a bajar.', bloques: [c(5, 45), c(5, 50), c(5, 55), c(5, 60), c(5, 60), c(5, 55), c(5, 50), c(5, 45), c(5, 42)] },
  { id: 'b-rec-35-activa', nombre: 'Recuperación activa 35′', categoria: 'recovery', descripcion: 'Suave con tres acelerones muy cortos de 10″ para despertar el músculo.', bloques: [r(6, 40, 55), c(8, 55), s(3, 10 / 60, 110, 3, 52), r(11, 55, 40)] },
  { id: 'b-rec-60-z1', nombre: 'Hora fácil 60′', categoria: 'recovery', descripcion: 'Una hora entera por debajo del 60 %, sin nada más: charla y pedaleo.', bloques: [r(6, 40, 55), c(48, 57), r(6, 55, 40)] },
  { id: 'b-rec-20-antes', nombre: 'Antes de trabajar 20′', categoria: 'recovery', descripcion: 'Veinte minutos suaves por la mañana para activar el cuerpo.', bloques: [r(5, 40, 58), c(10, 58), r(5, 58, 40)] },
];

const RAPIDO: Def[] = [
  { id: 'b-rap-15-sprint', nombre: 'Sprints exprés 15′', categoria: 'rapido', descripcion: 'Calentar y 6 sprints de 15″ a tope. Corto y explosivo.', bloques: [r(5, 50, 75), s(6, 0.25, 180, 1.25, 50), r(1, 55, 45)] },
  { id: 'b-rap-20-umbral', nombre: 'Umbral en 20′', categoria: 'rapido', descripcion: 'Dos bloques de 4′ en tu FTP con 2′ suaves en medio.', bloques: [r(5, 50, 80), s(2, 4, 100, 2, 55), r(3, 60, 45)] },
  { id: 'b-rap-25-3030', nombre: '30/30 exprés 25′', categoria: 'rapido', descripcion: 'Diez series de 30″ al 125 % con 30″ suaves: VO2 en poco tiempo.', bloques: [r(6, 50, 80), c(2, 60), s(10, 0.5, 125, 0.5, 50), r(7, 60, 42)] },
  { id: 'b-rap-30-progresivo', nombre: 'Progresivo 30′', categoria: 'rapido', descripcion: 'Media hora que sube del 60 % al 100 % sin parar. Termina fuerte.', bloques: [r(5, 45, 60), r(20, 60, 100), r(5, 70, 45)] },
  { id: 'b-rap-25-tempo', nombre: 'Tempo corto 25′', categoria: 'rapido', descripcion: 'Quince minutos seguidos al 82 % entre calentamiento y vuelta a la calma.', bloques: [r(5, 45, 72), c(15, 82), r(5, 65, 45)] },
  { id: 'b-rap-30-mixto', nombre: 'Mixto 30′', categoria: 'rapido', descripcion: 'Un poco de todo: tempo, umbral y dos sprints. Para días justos de tiempo.', bloques: [r(5, 45, 75), c(6, 85), c(2, 60), c(4, 100), c(2, 55), s(2, 0.25, 160, 1.75, 50), r(7, 60, 42)] },
  { id: 'b-rap-20-4020', nombre: '40/20 exprés 20′', categoria: 'rapido', descripcion: 'Ocho series de 40″ al 120 % y 20″ suaves. Se hace largo aunque sea corto.', bloques: [r(5, 50, 80), c(2, 60), s(8, 40 / 60, 120, 20 / 60, 55), r(5, 60, 42)] },
  { id: 'b-rap-30-ss', nombre: 'Sweet spot exprés 30′', categoria: 'rapido', descripcion: 'Veinte minutos al 88 % partidos en dos. Muy rentable.', bloques: [r(5, 45, 75), s(2, 10, 88, 1, 60), r(3, 60, 45)] },
  { id: 'b-rap-25-escalera', nombre: 'Escalera rápida 25′', categoria: 'rapido', descripcion: 'Escalones de 2′ del 80 % al 110 % y bajada. Cada escalón cuesta un poco más.', bloques: [r(5, 45, 75), c(2, 80), c(2, 90), c(2, 100), c(2, 110), c(2, 100), c(2, 90), c(2, 80), r(6, 60, 42)] },
  { id: 'b-rap-15-tabata', nombre: 'Tabata 15′', categoria: 'rapido', descripcion: 'Un solo bloque Tabata de 8 × 20″/10″ con buen calentamiento.', bloques: [r(6, 50, 80), c(1, 60), s(8, 20 / 60, 150, 10 / 60, 45), r(4, 60, 42)] },
  { id: 'b-rap-30-cuestas', nombre: 'Cuestas cortas 30′', categoria: 'rapido', descripcion: 'Cinco «cuestas» de 1′30″ al 110 % pensando en cadencia baja (65-70 rpm).', bloques: [r(6, 45, 78), s(5, 1.5, 110, 2, 55), r(6, 60, 42)] },
];

const TEST: Def[] = [
  { id: 'b-test-5', nombre: 'Test de 5 minutos (PAM)', categoria: 'test', descripcion: 'Cinco minutos a tope sin ERG para medir tu potencia aeróbica máxima. El FTP estimado es el 80 % de la media.', estimaFtp: { ventanaS: m(5), factor: 0.8, texto: '80 % de tu mejor media de 5 minutos' }, bloques: [r(10, 45, 75), s(3, 0.5, 110, 1, 55), c(5, 55), libre(5, 115), r(10, 55, 40)] },
  { id: 'b-test-3-12', nombre: 'Test 3′ + 12′ (potencia crítica)', categoria: 'test', descripcion: 'Un esfuerzo de 3′ y otro de 12′ a tope, sin ERG. El FTP estimado sale del de 12′ (91 %).', estimaFtp: { ventanaS: m(12), factor: 0.91, texto: '91 % de tu mejor media de 12 minutos' }, bloques: [r(12, 45, 75), s(2, 1, 100, 1, 55), c(3, 55), libre(3, 120), c(15, 50), libre(12, 102), r(10, 55, 40)] },
  { id: 'b-test-8', nombre: 'Test de 8 minutos (uno)', categoria: 'test', descripcion: 'Un único esfuerzo de 8′ a tope, sin ERG. FTP = 90 % de la media.', estimaFtp: { ventanaS: m(8), factor: 0.9, texto: '90 % de tu mejor media de 8 minutos' }, bloques: [r(12, 45, 75), s(3, 0.5, 105, 1, 55), c(5, 55), libre(8, 105), r(10, 55, 40)] },
  { id: 'b-test-sprint', nombre: 'Test de sprint (10″ y 30″)', categoria: 'test', descripcion: 'Tres sprints de 10″ y uno de 30″ a tope para conocer tu potencia punta. No calcula FTP.', bloques: [r(12, 45, 78), s(2, 0.5, 110, 1, 55), c(4, 55), libre(10 / 60, 200), c(5, 50), libre(10 / 60, 200), c(5, 50), libre(10 / 60, 200), c(6, 50), libre(0.5, 170), r(10, 55, 40)] },
  { id: 'b-test-30', nombre: 'Test de 30 minutos', categoria: 'test', descripcion: 'Media hora a tope sin ERG: la forma más directa de medir el umbral. FTP = 97 % de la media.', estimaFtp: { ventanaS: m(30), factor: 0.97, texto: '97 % de tu mejor media de 30 minutos' }, bloques: [r(12, 45, 75), s(3, 1, 95, 1, 55), c(4, 55), libre(30, 98), r(10, 55, 40)] },
  { id: 'b-test-rampa-suave', nombre: 'Test de rampa suave (FTP)', categoria: 'test', descripcion: 'Rampa con escalones de 2′ que suben un 6 %: más progresiva que la de 1′. Pulsa «Terminar» al fallar. FTP = 77 % del mejor minuto.', estimaFtp: { ventanaS: 60, factor: 0.77, texto: '77 % de tu mejor minuto' }, bloques: [r(6, 40, 55), ...Array.from({ length: 16 }, (_, i) => c(2, 55 + i * 6))] },
];

const ENDURANCE: Def[] = [
  { id: 'b-end-45', nombre: 'Fondo corto 45′', categoria: 'endurance', descripcion: 'Tres cuartos de hora en zona 2. Base aeróbica en poco tiempo.', bloques: [r(8, 50, 66), c(30, 68), r(7, 66, 48)] },
  { id: 'b-end-60-ondas', nombre: 'Fondo con ondas 55′', categoria: 'endurance', descripcion: 'Zona 2 que sube y baja entre el 62 % y el 75 % cada 5′, como un recorrido ondulado.', bloques: [r(8, 50, 65), ...rep(5, [r(4, 62, 75), r(4, 75, 62)]), r(7, 64, 46)] },
  { id: 'b-end-75-sprints', nombre: 'Fondo con sprints 75′', categoria: 'endurance', descripcion: 'Zona 2 con un sprint de 10″ cada 10′ para no perder chispa.', bloques: [r(10, 50, 66), ...rep(5, [c(9.83, 69), c(10 / 60, 170)]), c(6, 68), r(10, 65, 45)] },
  { id: 'b-end-90-tempo', nombre: 'Fondo con tempo 90′', categoria: 'endurance', descripcion: 'Hora y media en zona 2 con dos bloques de 10′ al 80 % en la segunda mitad.', bloques: [r(10, 50, 66), c(30, 68), c(10, 80), c(10, 68), c(10, 80), c(10, 67), r(10, 65, 45)] },
  { id: 'b-end-60-cadencia', nombre: 'Técnica de pedaleo 55′', categoria: 'endurance', descripcion: 'Zona 2 con 6 bloques de 2′ a pierna rápida (105-110 rpm) y 2′ a pierna lenta (60-65 rpm).', bloques: [r(8, 50, 66), s(6, 2, 70, 2, 70), c(15, 68), r(7, 64, 46)] },
  { id: 'b-end-105', nombre: 'Tirada larga 1 h 45′', categoria: 'endurance', descripcion: 'Una tirada larga de invierno a ritmo cómodo, con pequeños repechos del 80 % cada 15′.', bloques: [r(10, 50, 66), ...rep(5, [c(14, 68), c(2, 80)]), c(5, 66), r(10, 64, 45)] },
  { id: 'b-end-150', nombre: 'Gran fondo 2 h 30′', categoria: 'endurance', descripcion: 'Dos horas y media de base aeróbica: prepárate agua, comida y buena música.', bloques: [r(12, 50, 66), c(40, 68), c(10, 75), c(40, 68), c(10, 75), c(26, 66), r(12, 64, 45)] },
  { id: 'b-end-60-progresivo', nombre: 'Fondo progresivo 60′', categoria: 'endurance', descripcion: 'Empieza muy suave y termina en la parte alta de la zona 2 (75 %).', bloques: [r(6, 50, 60), r(48, 60, 75), r(6, 70, 45)] },
  { id: 'b-end-80-fatmax', nombre: 'Zona 2 estricta 80′', categoria: 'endurance', descripcion: 'Una hora larga clavada al 67 %: aburrida pero muy útil para la base.', bloques: [r(10, 50, 67), c(60, 67), r(10, 65, 45)] },
  { id: 'b-end-70-grupeta', nombre: 'Grupeta 70′', categoria: 'endurance', descripcion: 'Simula rodar en grupo: base al 68 % con relevos de 1′ al 90 % cada 8′.', bloques: [r(8, 50, 66), ...rep(6, [c(7, 68), c(1, 90)]), c(6, 67), r(8, 65, 45)] },
  { id: 'b-end-100-bloques', nombre: 'Fondo en bloques 1 h 45′', categoria: 'endurance', descripcion: 'Tres bloques de 25′ al 70 % con 5′ algo más suaves entre ellos.', bloques: [r(10, 50, 66), ...rep(3, [c(25, 70), c(5, 60)]), r(5, 60, 45)] },
];

const SWEETSPOT: Def[] = [
  { id: 'b-ss-3x12', nombre: 'Sweet Spot 3×12′', categoria: 'sweetspot', descripcion: 'Tres bloques de 12′ al 90 % con 4′ de recuperación.', bloques: [...calentar(10, 75), s(3, 12, 90, 4, 55), ...volverCalma()] },
  { id: 'b-ss-4x10', nombre: 'Sweet Spot 4×10′', categoria: 'sweetspot', descripcion: 'Cuatro bloques de 10′ al 89 %, descansos cortos de 3′.', bloques: [...calentar(10, 75), s(4, 10, 89, 3, 55), ...volverCalma()] },
  { id: 'b-ss-2x25', nombre: 'Sweet Spot 2×25′', categoria: 'sweetspot', descripcion: 'Dos bloques largos de 25′ al 88 %: resistencia en el umbral bajo.', bloques: [...calentar(10, 75), s(2, 25, 88, 6, 55), ...volverCalma()] },
  { id: 'b-ss-45-continuo', nombre: 'Sweet Spot: 45′ seguidos', categoria: 'sweetspot', descripcion: 'Cuarenta y cinco minutos seguidos al 87 %. Solo para cuando ya dominas los 2×20′.', bloques: [...calentar(12, 75), c(45, 87), ...volverCalma(8)] },
  { id: 'b-ss-cadencia', nombre: 'Sweet Spot con cadencias 3×15′', categoria: 'sweetspot', descripcion: 'Tres bloques de 15′ al 88 % alternando cada 5′ cadencia normal, alta (100 rpm) y baja (70 rpm).', bloques: [...calentar(10, 75), s(3, 15, 88, 5, 55), ...volverCalma()] },
  { id: 'b-ss-subeybaja', nombre: 'Sweet Spot sube y baja 3×12′', categoria: 'sweetspot', descripcion: 'Bloques de 12′ que alternan 2′ al 86 % y 1′ al 95 %.', bloques: [...calentar(10, 75), ...rep(3, [s(4, 2, 86, 1, 95), c(4, 55)]), ...volverCalma()] },
  { id: 'b-ss-6x6', nombre: 'Sweet Spot 6×6′', categoria: 'sweetspot', descripcion: 'Seis bloques cortos de 6′ al 92 % con 2′ de descanso: se hace llevadero.', bloques: [...calentar(10, 75), s(6, 6, 92, 2, 55), ...volverCalma()] },
  { id: 'b-ss-piramide', nombre: 'Pirámide Sweet Spot 85′', categoria: 'sweetspot', descripcion: 'Bloques de 8′, 12′, 16′, 12′ y 8′ al 88 % con 3′ suaves.', bloques: [...calentar(10, 75), c(8, 88), c(3, 55), c(12, 88), c(3, 55), c(16, 88), c(3, 55), c(12, 88), c(3, 55), c(8, 88), ...volverCalma()] },
  { id: 'b-ss-rampas', nombre: 'Rampas Sweet Spot 4×9′', categoria: 'sweetspot', descripcion: 'Cada bloque sube del 84 % al 94 % en 9 minutos.', bloques: [...calentar(10, 75), ...rep(4, [r(9, 84, 94), c(3, 55)]), ...volverCalma()] },
  { id: 'b-ss-tempo-ss', nombre: 'Tempo y Sweet Spot 70′', categoria: 'sweetspot', descripcion: '20′ de tempo al 80 % seguidos de 2 × 12′ al 90 %.', bloques: [...calentar(10, 72), c(20, 80), c(5, 55), s(2, 12, 90, 4, 55), ...volverCalma()] },
  { id: 'b-ss-picos-largo', nombre: 'Sweet Spot con tirones 2×20′', categoria: 'sweetspot', descripcion: 'Dos bloques de 20′ al 88 % con un tirón de 15″ al 140 % cada 4′.', bloques: [...calentar(10, 75), ...rep(2, [...rep(5, [c(3.75, 88), c(0.25, 140)]), c(5, 55)]), ...volverCalma()] },
];

const TAPERING: Def[] = [
  { id: 'b-tap-35-openers', nombre: 'Aperturas clásicas 35′', categoria: 'tapering', descripcion: 'El día antes: 3 × 1′ al 100 % y 3 sprints de 10″. Llegar con la chispa encendida.', bloques: [...calentar(10, 70), s(3, 1, 100, 2, 55), s(3, 10 / 60, 170, 110 / 60, 50), r(8, 60, 42)] },
  { id: 'b-tap-45-ritmo', nombre: 'Ritmo de crono 45′', categoria: 'tapering', descripcion: 'Dos bloques de 6′ a ritmo de contrarreloj (98 %) y suave el resto.', bloques: [...calentar(12, 72), s(2, 6, 98, 5, 55), r(11, 60, 42)] },
  { id: 'b-tap-40-vo2', nombre: 'Activación VO2 40′', categoria: 'tapering', descripcion: 'Poco volumen e intensidad alta: 4 × 1′30″ al 115 %.', bloques: [...calentar(12, 72), s(4, 1.5, 115, 3, 55), r(10, 60, 42)] },
  { id: 'b-tap-30-suave', nombre: 'Puesta a punto suave 30′', categoria: 'tapering', descripcion: 'Rodaje suave con 3 aceleraciones progresivas de 20″.', bloques: [r(8, 45, 65), c(8, 62), s(3, 20 / 60, 130, 100 / 60, 55), r(8, 60, 42)] },
  { id: 'b-tap-50-escalones', nombre: 'Escalones de afinado 45′', categoria: 'tapering', descripcion: 'Escalones de 3′ al 80, 90 y 100 % con descanso, una sola vez.', bloques: [...calentar(12, 72), c(3, 80), c(2, 60), c(3, 90), c(2, 60), c(3, 100), c(5, 55), s(2, 15 / 60, 150, 105 / 60, 50), r(11, 62, 42)] },
  { id: 'b-tap-60-carrera', nombre: 'Simulación de salida 60′', categoria: 'tapering', descripcion: 'Simula el arranque de una carrera: 2′ fuertes, luego ritmo al 88 % y un final rápido.', bloques: [...calentar(15, 72), c(2, 115), c(12, 88), c(4, 60), c(3, 105), c(0.5, 150), c(8.5, 55), r(15, 62, 42)] },
  { id: 'b-tap-25-express', nombre: 'Activación exprés 25′', categoria: 'tapering', descripcion: 'Si solo tienes un rato la víspera: calentar, 2 × 2′ al 100 % y a casa.', bloques: [r(8, 45, 72), s(2, 2, 100, 2, 55), r(9, 60, 42)] },
  { id: 'b-tap-45-cadencia', nombre: 'Piernas ligeras 40′', categoria: 'tapering', descripcion: 'Suave con bloques de cadencia alta y dos sprints lanzados.', bloques: [...calentar(10, 68), s(5, 1, 70, 2, 60), s(2, 12 / 60, 160, 108 / 60, 50), r(12, 62, 42)] },
  { id: 'b-tap-55-umbral', nombre: 'Recordatorio de umbral 55′', categoria: 'tapering', descripcion: 'Un único bloque de 8′ al 97 % para recordar el ritmo sin cansarse.', bloques: [...calentar(15, 72), c(8, 97), c(5, 55), s(3, 0.5, 120, 1.5, 55), c(6, 55), r(15, 62, 42)] },
  { id: 'b-tap-35-sprints', nombre: 'Chispa para el sprint 35′', categoria: 'tapering', descripcion: 'Seis sprints cortos de 8″ bien recuperados: fuerza sin fatiga.', bloques: [...calentar(10, 70), s(6, 8 / 60, 180, 112 / 60, 50), r(13, 60, 42)] },
];

const TEMPO: Def[] = [
  { id: 'b-tem-2x20', nombre: 'Tempo 2×20′', categoria: 'tempo', descripcion: 'Dos bloques de 20′ al 80 % con 5′ suaves.', bloques: [...calentar(10, 72), s(2, 20, 80, 5, 58), ...volverCalma()] },
  { id: 'b-tem-60-continuo', nombre: 'Tempo: una hora seguida', categoria: 'tempo', descripcion: 'Una hora seguida al 78 %: ritmo de grupeta rápida. Mucha cabeza.', bloques: [...calentar(10, 72), c(60, 78), ...volverCalma(8)] },
  { id: 'b-tem-4x12', nombre: 'Tempo 4×12′', categoria: 'tempo', descripcion: 'Cuatro bloques de 12′ al 82 % con 3′ de recuperación.', bloques: [...calentar(10, 72), s(4, 12, 82, 3, 58), ...volverCalma()] },
  { id: 'b-tem-ondulado', nombre: 'Tempo ondulado 65′', categoria: 'tempo', descripcion: 'Cincuenta minutos que suben y bajan entre el 74 % y el 86 %.', bloques: [...calentar(10, 72), ...rep(5, [r(5, 74, 86), r(5, 86, 74)]), ...volverCalma()] },
  { id: 'b-tem-con-picos', nombre: 'Tempo con picos 3×15′', categoria: 'tempo', descripcion: 'Tempo al 80 % con 20″ al 120 % cada 3′: como seguir ruedas en el llano.', bloques: [...calentar(10, 72), ...rep(3, [...rep(5, [c(2 + 40 / 60, 80), c(20 / 60, 120)]), c(4, 58)]), ...volverCalma()] },
  { id: 'b-tem-escalera', nombre: 'Escalera de tempo 55′', categoria: 'tempo', descripcion: 'Escalones de 8′ al 76, 80, 84 y 88 % con 2′ suaves.', bloques: [...calentar(10, 72), c(8, 76), c(2, 60), c(8, 80), c(2, 60), c(8, 84), c(2, 60), c(8, 88), ...volverCalma(7)] },
  { id: 'b-tem-baja-cadencia', nombre: 'Fuerza en tempo 5×8′', categoria: 'tempo', descripcion: 'Cinco bloques de 8′ al 80 % a cadencia baja (60-65 rpm), como subiendo un puerto largo.', bloques: [...calentar(10, 72), s(5, 8, 80, 3, 58), ...volverCalma()] },
  { id: 'b-tem-90', nombre: 'Tempo largo 90′', categoria: 'tempo', descripcion: 'Zona 2 con tres bloques de 15′ al 82 %: para preparar marchas largas.', bloques: [...calentar(10, 68), ...rep(3, [c(15, 82), c(8, 66)]), c(6, 66), ...volverCalma(5)] },
  { id: 'b-tem-progresivo', nombre: 'Tempo progresivo 3×10′', categoria: 'tempo', descripcion: 'Cada bloque empieza al 76 % y termina al 88 %.', bloques: [...calentar(10, 72), ...rep(3, [r(10, 76, 88), c(4, 58)]), ...volverCalma()] },
  { id: 'b-tem-mixto', nombre: 'Tempo y umbral 65′', categoria: 'tempo', descripcion: 'Treinta minutos al 80 % y un remate de 6′ al 97 %.', bloques: [...calentar(10, 72), c(30, 80), c(5, 58), c(6, 97), r(14, 62, 42)] },
  { id: 'b-tem-bloques-cortos', nombre: 'Tempo en bloques 6×6′', categoria: 'tempo', descripcion: 'Seis bloques de 6′ al 82 %: el tempo se hace más ameno partido.', bloques: [...calentar(10, 72), s(6, 6, 82, 2, 58), ...volverCalma()] },
  // Tempo alto: la parte de arriba de la zona 3 (84-90 %), pegada al umbral
  { id: 'b-tem-alto-3x15', nombre: 'Tempo alto 3×15′', categoria: 'tempo', descripcion: 'Tres bloques de 15′ al 87 %, en lo alto de la zona 3, con 4′ suaves.', bloques: [...calentar(10, 75), s(3, 15, 87, 4, 58), ...volverCalma()] },
  { id: 'b-tem-alto-2x25', nombre: 'Tempo alto 2×25′', categoria: 'tempo', descripcion: 'Dos bloques largos de 25′ al 85 %: ritmo de escapada que se aguanta mucho rato.', bloques: [...calentar(10, 75), s(2, 25, 85, 5, 58), ...volverCalma()] },
  { id: 'b-tem-alto-40', nombre: 'Tempo alto 40′ seguidos', categoria: 'tempo', descripcion: 'Cuarenta minutos sin parar al 86 %. Cabeza y constancia.', bloques: [...calentar(12, 76), c(40, 86), ...volverCalma(8)] },
  { id: 'b-tem-alto-4x10', nombre: 'Tempo alto 4×10′', categoria: 'tempo', descripcion: 'Cuatro bloques de 10′ al 89 %, justo por debajo del sweet spot, con 3′ de recuperación.', bloques: [...calentar(10, 75), s(4, 10, 89, 3, 58), ...volverCalma()] },
  { id: 'b-tem-alto-cambios', nombre: 'Tempo alto con cambios 3×12′', categoria: 'tempo', descripcion: 'Cada bloque alterna 2′ al 84 % y 2′ al 90 %: como un llano con viento a rachas.', bloques: [...calentar(10, 75), ...rep(3, [...rep(3, [c(2, 84), c(2, 90)]), c(4, 58)]), ...volverCalma()] },
  { id: 'b-tem-alto-progresivo', nombre: 'Tempo alto progresivo 3×12′', categoria: 'tempo', descripcion: 'Cada bloque sube del 84 % al 90 % sin parar y luego 4′ suaves.', bloques: [...calentar(10, 75), ...rep(3, [r(12, 84, 90), c(4, 58)]), ...volverCalma()] },
];

const THRESHOLD: Def[] = [
  { id: 'b-umb-3x10', nombre: 'Umbral 3×10′', categoria: 'threshold', descripcion: 'Tres bloques de 10′ al 98 % con 5′ de recuperación.', bloques: [...calentarActivo(), s(3, 10, 98, 5, 55), ...volverCalma()] },
  { id: 'b-umb-2x15', nombre: 'Umbral 2×15′', categoria: 'threshold', descripcion: 'Dos bloques de 15′ en tu FTP. Duro pero clásico.', bloques: [...calentarActivo(), s(2, 15, 100, 7, 55), ...volverCalma()] },
  { id: 'b-umb-1x30', nombre: 'Umbral: 30′ seguidos', categoria: 'threshold', descripcion: 'Treinta minutos seguidos al 96 %: la prueba de fuego del umbral.', bloques: [...calentarActivo(), c(30, 96), ...volverCalma(8)] },
  { id: 'b-umb-5x5', nombre: 'Umbral 5×5′ al 103 %', categoria: 'threshold', descripcion: 'Cinco series cortas un poco por encima del FTP.', bloques: [...calentarActivo(), s(5, 5, 103, 3, 55), ...volverCalma()] },
  { id: 'b-umb-ou-2-1', nombre: 'Over-unders 3×12′ (2/1)', categoria: 'threshold', descripcion: 'Bloques de 12′ con 2′ al 95 % y 1′ al 110 %.', bloques: [...calentarActivo(), ...rep(3, [s(4, 2, 95, 1, 110), c(5, 55)]), ...volverCalma()] },
  { id: 'b-umb-ou-30', nombre: 'Over-unders con tirones 4×8′', categoria: 'threshold', descripcion: 'Bloques de 8′ al 95 % con un tirón de 30″ al 120 % cada 2′.', bloques: [...calentarActivo(), ...rep(4, [...rep(4, [c(1.5, 95), c(0.5, 120)]), c(4, 55)]), ...volverCalma()] },
  { id: 'b-umb-escalera', nombre: 'Escalera de umbral 65′', categoria: 'threshold', descripcion: 'Escalones de 4′ al 94, 98, 102 y 106 %, dos veces.', bloques: [...calentarActivo(), ...rep(2, [c(4, 94), c(4, 98), c(4, 102), c(4, 106), c(6, 55)]), ...volverCalma()] },
  { id: 'b-umb-6x4', nombre: 'Umbral 6×4′', categoria: 'threshold', descripcion: 'Seis series de 4′ al 105 % con 2′ de descanso: umbral alto.', bloques: [...calentarActivo(), s(6, 4, 105, 2, 55), ...volverCalma()] },
  { id: 'b-umb-crono', nombre: 'Simulación de crono (20′)', categoria: 'threshold', descripcion: 'Una contrarreloj de 20′: salida al 105 %, ritmo al 97 % y remate final.', bloques: [...calentarActivo(), c(1, 110), c(16, 97), c(3, 105), r(12, 60, 42)] },
  { id: 'b-umb-progresivo', nombre: 'Umbral progresivo 3×9′', categoria: 'threshold', descripcion: 'Cada bloque va del 92 % al 104 % en 9 minutos.', bloques: [...calentarActivo(), ...rep(3, [r(9, 92, 104), c(4, 55)]), ...volverCalma()] },
  { id: 'b-umb-puerto', nombre: 'Puerto de 25′', categoria: 'threshold', descripcion: 'Una subida larga simulada: 25′ entre el 90 % y el 100 %, con los últimos 3′ más fuertes.', bloques: [...calentarActivo(), r(5, 88, 94), c(10, 95), c(7, 98), c(3, 105), r(12, 60, 42)] },
];

const VO2MAX: Def[] = [
  { id: 'b-vo2-5x4', nombre: 'VO2Max 5×4′', categoria: 'vo2max', descripcion: 'Cinco series de 4′ al 112 % con 4′ de recuperación.', bloques: [...calentarActivo(), s(5, 4, 112, 4, 50), ...volverCalma()] },
  { id: 'b-vo2-6x3', nombre: 'VO2Max 6×3′', categoria: 'vo2max', descripcion: 'Seis series de 3′ al 118 %. Recuperación igual de larga.', bloques: [...calentarActivo(), s(6, 3, 118, 3, 50), ...volverCalma()] },
  { id: 'b-vo2-8x2', nombre: 'VO2Max 8×2′', categoria: 'vo2max', descripcion: 'Ocho series de 2′ al 122 % con 2′ suaves.', bloques: [...calentarActivo(), s(8, 2, 122, 2, 50), ...volverCalma()] },
  { id: 'b-vo2-3015-3x', nombre: 'VO2Max 30/15 (3×10)', categoria: 'vo2max', descripcion: 'Tres bloques de 10 × (30″ al 125 % / 15″ al 55 %). Recuperaciones muy cortas.', bloques: [...calentarActivo(), ...rep(3, [s(10, 0.5, 125, 0.25, 55), c(5, 50)]), ...volverCalma()] },
  { id: 'b-vo2-piramide', nombre: 'Pirámide VO2 1-2-3-4-3-2-1', categoria: 'vo2max', descripcion: 'Series de 1′, 2′, 3′, 4′, 3′, 2′ y 1′ al 115 % con la misma recuperación.', bloques: [...calentarActivo(), ...[1, 2, 3, 4, 3, 2, 1].flatMap((d) => [c(d, 115), c(d, 50)]), ...volverCalma()] },
  { id: 'b-vo2-billat', nombre: 'VO2 3/3 (4 series)', categoria: 'vo2max', descripcion: 'Cuatro series de 3′ al 120 % y 3′ al 60 %: el clásico para subir el techo aeróbico.', bloques: [...calentarActivo(), s(4, 3, 120, 3, 60), ...volverCalma()] },
  { id: 'b-vo2-6030', nombre: 'VO2Max 60/30 (2×8)', categoria: 'vo2max', descripcion: 'Dos bloques de 8 × (1′ al 118 % / 30″ al 55 %).', bloques: [...calentarActivo(), s(8, 1, 118, 0.5, 55), c(6, 50), s(8, 1, 118, 0.5, 55), ...volverCalma()] },
  { id: 'b-vo2-descendente', nombre: 'VO2 descendente 5-4-3-2-1', categoria: 'vo2max', descripcion: 'Cada serie es más corta y más fuerte: 5′ al 108 % hasta 1′ al 125 %.', bloques: [...calentarActivo(), c(5, 108), c(4, 50), c(4, 112), c(4, 50), c(3, 116), c(3, 50), c(2, 120), c(3, 50), c(1, 125), ...volverCalma(8)] },
  { id: 'b-vo2-hill', nombre: 'Cuestas de VO2 6×2′30″', categoria: 'vo2max', descripcion: 'Seis «cuestas» de 2′30″ al 115 % a cadencia baja, bajando suave entre ellas.', bloques: [...calentarActivo(), s(6, 2.5, 115, 3, 50), ...volverCalma()] },
  { id: 'b-vo2-mixto', nombre: 'VO2 y umbral 60′', categoria: 'vo2max', descripcion: 'Cuatro series de 3′ al 118 % y, tras descansar, 8′ al 97 %.', bloques: [...calentarActivo(), s(4, 3, 118, 3, 50), c(5, 55), c(8, 97), ...volverCalma(7)] },
  { id: 'b-vo2-20-40', nombre: 'VO2 20/40 (3×8)', categoria: 'vo2max', descripcion: 'Tres bloques de 8 × (20″ al 140 % / 40″ al 60 %): más llevadero que el 30/30.', bloques: [...calentarActivo(), ...rep(3, [s(8, 1 / 3, 140, 2 / 3, 60), c(4, 50)]), ...volverCalma()] },
  { id: 'b-vo2-3030-4x', nombre: 'VO2Max 30/30 (4×10)', categoria: 'vo2max', descripcion: 'Cuatro bloques de 10 × (30″ al 125 % / 30″ al 50 %) con 5′ suaves entre ellos: un bloque más que el clásico.', bloques: [...calentarActivo(), ...rep(4, [s(10, 0.5, 125, 0.5, 50), c(5, 50)]), r(3, 55, 45)] },
  { id: 'b-vo2-3030-5x', nombre: 'VO2Max 30/30 (5×10)', categoria: 'vo2max', descripcion: 'Cinco bloques de 10 × (30″ al 125 % / 30″ al 50 %): 25′ cerca del VO2máx. Solo con buena base.', bloques: [...calentarActivo(), ...rep(5, [s(10, 0.5, 125, 0.5, 50), c(5, 50)]), r(3, 55, 45)] },
];

/**
 * Fondo en zona 2 con cambios: calentamiento progresivo, bloque central al 66-70 % del FTP con
 * un esfuerzo de zona 3 a 5 (1-5′) cada `cada` minutos y vuelta a la calma regresiva.
 * Los esfuerzos se repiten en el orden de la lista hasta llenar el bloque central.
 */
const fondoConCambios = (total: number, cada: number, esfuerzos: [number, number][]): Bloque[] => {
  const calentamiento = total <= 110 ? 12 : 15;
  const calma = 10;
  const bloques: Bloque[] = [r(calentamiento, 45, 68)];
  let quedan = total - calentamiento - calma;
  let i = 0;
  while (true) {
    const [min, pct] = esfuerzos[i % esfuerzos.length];
    const z2 = cada - min;
    // Al final siempre unos minutos de zona 2 antes de enfriar
    if (quedan < z2 + min + 4) break;
    bloques.push(c(z2, i % 2 ? 70 : 67), c(min, pct));
    quedan -= z2 + min;
    i++;
  }
  bloques.push(c(quedan, 67), r(calma, 66, 42));
  return bloques;
};

const Z2_CAMBIOS: Def[] = [
  { id: 'b-z2c-90', nombre: 'Zona 2 con cambios 1 h 30′', categoria: 'endurance', descripcion: 'Fondo en zona 2 con un cambio cada 8′: 3′ en zona 3, 2′ en zona 4 y 1′ en zona 5, por turnos.', bloques: fondoConCambios(90, 8, [[3, 85], [2, 97], [1, 112]]) },
  { id: 'b-z2c-95', nombre: 'Escalera hacia abajo 1 h 35′', categoria: 'endurance', descripcion: 'Zona 2 y cada 10′ un esfuerzo más corto pero más fuerte: 5′ Z3, 4′ Z3 alta, 3′ Z4, 2′ Z4 alta y 1′ Z5.', bloques: fondoConCambios(95, 10, [[5, 82], [4, 88], [3, 96], [2, 104], [1, 115]]) },
  { id: 'b-z2c-100', nombre: 'Escalera hacia arriba 1 h 40′', categoria: 'endurance', descripcion: 'Zona 2 con esfuerzos cada 9′ que se alargan y bajan de intensidad: de 1′ en Z5 a 5′ en Z3.', bloques: fondoConCambios(100, 9, [[1, 112], [2, 102], [3, 94], [4, 87], [5, 82]]) },
  { id: 'b-z2c-105', nombre: 'Zona 2 con umbrales 1 h 45′', categoria: 'endurance', descripcion: 'Fondo en zona 2 con 4′ al umbral (Z4) cada 12′.', bloques: fondoConCambios(105, 12, [[4, 96]]) },
  { id: 'b-z2c-110', nombre: 'Zona 2 con chispazos 1 h 50′', categoria: 'endurance', descripcion: 'Fondo en zona 2 con 1′ en zona 5 cada 8′ para despertar las piernas.', bloques: fondoConCambios(110, 8, [[1, 116]]) },
  { id: 'b-z2c-115', nombre: 'Zona 2 con tempo 1 h 55′', categoria: 'endurance', descripcion: 'Fondo en zona 2 con 3′ de tempo (Z3) cada 10′.', bloques: fondoConCambios(115, 10, [[3, 87]]) },
  { id: 'b-z2c-120', nombre: 'Fondo mixto 2 h', categoria: 'endurance', descripcion: 'Dos horas en zona 2 con cambios cada 12′: 5′ en Z3, 1′ en Z5 y 3′ en Z4.', bloques: fondoConCambios(120, 12, [[5, 85], [1, 112], [3, 95]]) },
  { id: 'b-z2c-120-fartlek', nombre: 'Fartlek de zona 2 2 h', categoria: 'endurance', descripcion: 'Cambios frecuentes: cada 6′, 1′ en zona 4-5 o 2′ en zona 3, alternando.', bloques: fondoConCambios(120, 6, [[1, 106], [2, 85]]) },
  { id: 'b-z2c-125', nombre: 'Zona 2 con tres ritmos 2 h 05′', categoria: 'endurance', descripcion: 'Cada 10′, 2′ fuerte: en Z4, en Z5 y en Z3 alta, por turnos.', bloques: fondoConCambios(125, 10, [[2, 100], [2, 110], [2, 90]]) },
  { id: 'b-z2c-130', nombre: 'Fondo con bloques largos 2 h 10′', categoria: 'endurance', descripcion: 'Zona 2 con 5′ en zona 3 alta o zona 4 cada 15′.', bloques: fondoConCambios(130, 15, [[5, 92], [5, 88]]) },
  { id: 'b-z2c-135', nombre: 'Pirámides en zona 2 2 h 15′', categoria: 'endurance', descripcion: 'Esfuerzos cada 9′ en pirámide: 1′ Z5, 2′ Z4, 3′ Z3, 2′ Z4, 1′ Z5… y vuelta a empezar.', bloques: fondoConCambios(135, 9, [[1, 110], [2, 100], [3, 88], [2, 100]]) },
  { id: 'b-z2c-140', nombre: 'Subiendo el ritmo 2 h 20′', categoria: 'endurance', descripcion: 'Zona 2 y cada 12′ un esfuerzo más intenso que el anterior: 4′ Z3, 3′ Z4, 2′ Z4 alta, 1′ Z5.', bloques: fondoConCambios(140, 12, [[4, 85], [3, 95], [2, 104], [1, 115]]) },
  { id: 'b-z2c-145', nombre: 'Zona 2 con cambios variados 2 h 25′', categoria: 'endurance', descripcion: 'Cada 10′: 2′ en Z4, 1′ en Z5 o 3′ en Z3, por turnos.', bloques: fondoConCambios(145, 10, [[2, 96], [1, 114], [3, 86]]) },
  { id: 'b-z2c-150', nombre: 'Gran fondo con cambios 2 h 30′', categoria: 'endurance', descripcion: 'Dos horas y media en zona 2 con una escalera cada 12′: de 5′ en Z3 a 1′ en Z5.', bloques: fondoConCambios(150, 12, [[5, 84], [4, 90], [3, 97], [2, 104], [1, 115]]) },
  { id: 'b-z2c-150-umbral', nombre: 'Gran fondo con umbral 2 h 30′', categoria: 'endurance', descripcion: 'Dos horas y media en zona 2 con 5′ al umbral (Z4) cada 15′.', bloques: fondoConCambios(150, 15, [[5, 95]]) },
];

/** Serie de varias partes: n × ([min, %], [min, %]…). */
const serie = (n: number, partes: [number, number][]): Bloque => ({
  tipo: 'serie',
  repeticiones: n,
  partes: partes.map(([min, potencia]) => ({ duracionS: m(min), potencia })),
});

// ---- Exprés: 6 por categoría, de 20′ a 45′ (uno cada 5′), para exigirse con poco tiempo ----

const EXPRES_RAPIDO: Def[] = [
  { id: 'b-ex-rap-20', nombre: 'Over-unders exprés 20′', categoria: 'rapido', descripcion: 'Cuatro bloques de 1′30″ al 95 % que rematan con 30″ al 118 %: aprender a sufrir justo por encima del umbral.', bloques: [r(5, 50, 78), serie(4, [[1.5, 95], [0.5, 118]]), c(2, 55), r(5, 60, 42)] },
  { id: 'b-ex-rap-25', nombre: '15/15 exprés 25′', categoria: 'rapido', descripcion: 'Dieciséis series de 15″ al 135 % con 15″ suaves. Ocho minutos que se hacen eternos.', bloques: [r(6, 50, 80), c(1, 60), s(16, 0.25, 135, 0.25, 50), c(3, 55), r(7, 60, 42)] },
  { id: 'b-ex-rap-30', nombre: 'Minuto a minuto 30′', categoria: 'rapido', descripcion: 'Diez veces 1′ al 108 % y 1′ suave. Fácil de entender, difícil de terminar.', bloques: [r(6, 50, 78), s(10, 1, 108, 1, 55), r(4, 60, 42)] },
  { id: 'b-ex-rap-35', nombre: 'Sprints y umbral 35′', categoria: 'rapido', descripcion: 'Tres sprints de 15″ para despertar y luego 2 × 6′ en tu FTP.', bloques: [r(6, 50, 78), s(3, 0.25, 170, 1.75, 50), c(2, 55), s(2, 6, 100, 2, 55), r(5, 60, 42)] },
  { id: 'b-ex-rap-40', nombre: 'Critérium 40′', categoria: 'rapido', descripcion: 'Como una carrera en circuito: 3′ al 88 %, un ataque de 30″ al 140 % y 1′30″ para recuperar, seis veces.', bloques: [r(6, 50, 78), serie(6, [[3, 88], [0.5, 140], [1.5, 65]]), r(4, 60, 42)] },
  { id: 'b-ex-rap-45', nombre: 'Todo en 45′', categoria: 'rapido', descripcion: 'Sweet spot, umbral y VO2 en una sola sesión: 8′ al 88 %, 3 × 4′ al 102 % y 4 × 30″ al 130 %.', bloques: [r(6, 50, 78), c(8, 88), c(2, 60), s(3, 4, 102, 2, 55), c(2, 55), s(4, 0.5, 130, 1, 50), r(3, 60, 42)] },
];

const EXPRES_TEST: Def[] = [
  { id: 'b-ex-test-20', nombre: 'Test de rampa exprés 20′', categoria: 'test', descripcion: 'Escalones de 1′ desde el 70 % que suben un 6 % cada minuto. Pulsa «Terminar» cuando no puedas más. FTP = 75 % de tu mejor minuto.', estimaFtp: { ventanaS: 60, factor: 0.75, texto: '75 % de tu mejor minuto' }, bloques: [r(3, 40, 60), ...Array.from({ length: 17 }, (_, i) => c(1, 70 + i * 6))] },
  { id: 'b-ex-test-25', nombre: 'Test de 5′ exprés 25′', categoria: 'test', descripcion: 'Versión corta del test de PAM: calentamiento con activaciones y 5′ a tope sin ERG. FTP = 80 % de la media.', estimaFtp: { ventanaS: m(5), factor: 0.8, texto: '80 % de tu mejor media de 5 minutos' }, bloques: [r(8, 45, 75), s(2, 0.5, 110, 1, 55), c(3, 55), libre(5, 115), r(6, 55, 40)] },
  { id: 'b-ex-test-30', nombre: 'Test de 8′ exprés 30′', categoria: 'test', descripcion: 'Un solo esfuerzo de 8′ a tope sin ERG (el de 2 × 8′ en la mitad de tiempo). FTP = 90 % de la media.', estimaFtp: { ventanaS: m(8), factor: 0.9, texto: '90 % de tu mejor media de 8 minutos' }, bloques: [r(10, 45, 75), s(2, 1, 100, 1, 55), c(3, 55), libre(8, 105), r(5, 55, 40)] },
  { id: 'b-ex-test-35', nombre: 'Test de 10 minutos 35′', categoria: 'test', descripcion: 'Diez minutos a tope sin ERG, buen equilibrio entre duración y precisión. FTP = 92 % de la media.', estimaFtp: { ventanaS: m(10), factor: 0.92, texto: '92 % de tu mejor media de 10 minutos' }, bloques: [r(10, 45, 75), s(2, 1, 100, 1, 55), c(4, 55), libre(10, 104), r(7, 55, 40)] },
  { id: 'b-ex-test-40', nombre: 'Test de 12 minutos 40′', categoria: 'test', descripcion: 'Doce minutos a tope sin ERG. FTP = 91 % de la media.', estimaFtp: { ventanaS: m(12), factor: 0.91, texto: '91 % de tu mejor media de 12 minutos' }, bloques: [r(10, 45, 75), s(2, 1, 100, 1, 55), c(4, 55), libre(12, 102), r(10, 55, 40)] },
  { id: 'b-ex-test-45', nombre: 'Test de 20′ exprés 45′', categoria: 'test', descripcion: 'El test de 20′ sin el bloque previo de 5′: calentar, activar y 20′ a tope sin ERG. FTP = 95 % de la media.', estimaFtp: { ventanaS: m(20), factor: 0.95, texto: '95 % de tu mejor media de 20 minutos' }, bloques: [r(8, 45, 72), s(3, 1, 100, 1, 55), c(4, 55), libre(20, 100), r(7, 55, 40)] },
];

const EXPRES_ENDURANCE: Def[] = [
  { id: 'b-ex-end-20', nombre: 'Zona 2 exprés 20′', categoria: 'endurance', descripcion: 'Trece minutos en zona 2 alta (72 %): fondo en poco tiempo.', bloques: [r(4, 45, 65), c(13, 72), r(3, 65, 45)] },
  { id: 'b-ex-end-25', nombre: 'Zona 2 con cadencia 25′', categoria: 'endurance', descripcion: 'Cuatro bloques de 2′ al 76 % a 100 rpm con 2′ al 68 % a cadencia normal.', bloques: [r(4, 45, 65), s(4, 2, 76, 2, 68), r(5, 65, 45)] },
  { id: 'b-ex-end-30', nombre: 'Fondo alto 30′', categoria: 'endurance', descripcion: 'Veinte minutos seguidos al 75 %, el techo de la zona 2.', bloques: [r(5, 45, 68), c(20, 75), r(5, 65, 45)] },
  { id: 'b-ex-end-35', nombre: 'Zona 2 con chispazos 35′', categoria: 'endurance', descripcion: 'Zona 2 con 1′ al 105 % cada 6′ para que el fondo no se haga plano.', bloques: [r(5, 45, 65), ...rep(4, [c(5, 72), c(1, 105)]), r(6, 65, 45)] },
  { id: 'b-ex-end-40', nombre: 'Zona 2 progresiva 40′', categoria: 'endurance', descripcion: 'Tres bloques de 10′ que suben del 68 % al 76 %: termina en lo alto de la zona 2.', bloques: [r(5, 45, 65), c(10, 68), c(10, 72), c(10, 76), r(5, 65, 45)] },
  { id: 'b-ex-end-45', nombre: 'Fondo con tempo 45′', categoria: 'endurance', descripcion: 'Zona 2 con dos bloques de 5′ al 85 %: fondo con un punto de exigencia.', bloques: [r(5, 45, 65), c(10, 72), c(5, 85), c(10, 72), c(5, 85), c(5, 70), r(5, 65, 45)] },
];

const EXPRES_SWEETSPOT: Def[] = [
  { id: 'b-ex-ss-20', nombre: 'Sweet spot 10′', categoria: 'sweetspot', descripcion: 'Diez minutos seguidos al 90 %. Lo mínimo que se nota.', bloques: [r(5, 45, 75), c(10, 90), r(5, 65, 45)] },
  { id: 'b-ex-ss-25', nombre: 'Sweet spot 2 × 7′', categoria: 'sweetspot', descripcion: 'Dos bloques de 7′ al 90 % con 2′ suaves.', bloques: [r(5, 45, 75), s(2, 7, 90, 2, 60), r(2, 60, 45)] },
  { id: 'b-ex-ss-30', nombre: 'Sweet spot 3 × 6′', categoria: 'sweetspot', descripcion: 'Tres bloques de 6′ al 91 % con 2′ suaves.', bloques: [r(5, 45, 75), s(3, 6, 91, 2, 60), r(1, 60, 45)] },
  { id: 'b-ex-ss-35', nombre: 'Sweet spot 2 × 11′', categoria: 'sweetspot', descripcion: 'Dos bloques de 11′ al 90 %: veintidós minutos de calidad en poco más de media hora.', bloques: [r(5, 45, 75), s(2, 11, 90, 2, 60), r(4, 60, 45)] },
  { id: 'b-ex-ss-40', nombre: 'Sweet spot 3 × 8′', categoria: 'sweetspot', descripcion: 'Tres bloques de 8′ al 92 % con 2′ suaves.', bloques: [r(6, 45, 75), s(3, 8, 92, 2, 60), r(4, 60, 45)] },
  { id: 'b-ex-ss-45', nombre: 'Sweet spot 2 × 15′', categoria: 'sweetspot', descripcion: 'El clásico 2 × 15′ al 90 % con 3′ de recuperación, en 45 minutos.', bloques: [r(6, 45, 75), s(2, 15, 90, 3, 60), r(3, 60, 45)] },
];

const EXPRES_TEMPO: Def[] = [
  { id: 'b-ex-tem-20', nombre: 'Tempo 12′', categoria: 'tempo', descripcion: 'Doce minutos seguidos al 83 %.', bloques: [r(4, 45, 72), c(12, 83), r(4, 65, 45)] },
  { id: 'b-ex-tem-25', nombre: 'Tempo 2 × 8′', categoria: 'tempo', descripcion: 'Dos bloques de 8′ al 85 % con 1′ suave.', bloques: [r(5, 45, 72), s(2, 8, 85, 1, 60), r(2, 60, 45)] },
  { id: 'b-ex-tem-30', nombre: 'Tempo 20′ seguido', categoria: 'tempo', descripcion: 'Veinte minutos sin parar al 84 %: ritmo de grupeta que aprieta.', bloques: [r(5, 45, 72), c(20, 84), r(5, 65, 45)] },
  { id: 'b-ex-tem-35', nombre: 'Tempo 3 × 8′', categoria: 'tempo', descripcion: 'Tres bloques de 8′ al 86 % con 1′30″ suaves.', bloques: [r(5, 45, 72), s(3, 8, 86, 1.5, 60), r(1.5, 60, 45)] },
  { id: 'b-ex-tem-40', nombre: 'Tempo progresivo 40′', categoria: 'tempo', descripcion: 'Treinta minutos seguidos que suben del 80 % al 90 % en cuatro escalones.', bloques: [r(5, 45, 72), c(8, 80), c(8, 84), c(8, 88), c(6, 90), r(5, 65, 45)] },
  { id: 'b-ex-tem-45', nombre: 'Tempo con cambios 45′', categoria: 'tempo', descripcion: 'Cuatro veces 6′ al 84 % que acaban con 1′30″ al 95 %, sin descanso entre medias.', bloques: [r(6, 45, 72), ...rep(4, [c(6, 84), c(1.5, 95)]), c(3, 65), r(6, 60, 45)] },
];

const EXPRES_THRESHOLD: Def[] = [
  { id: 'b-ex-umb-20', nombre: 'Umbral 3 × 3′', categoria: 'threshold', descripcion: 'Tres bloques de 3′ al 102 % con 1′30″ suaves.', bloques: [r(5, 45, 78), s(3, 3, 102, 1.5, 55), r(1.5, 55, 45)] },
  { id: 'b-ex-umb-25', nombre: 'Over-under 25′', categoria: 'threshold', descripcion: 'Tres veces 2′ al 95 % + 1′ al 108 %, con 2′ suaves: subir el umbral desde arriba y desde abajo.', bloques: [r(5, 45, 78), serie(3, [[2, 95], [1, 108], [2, 55]]), r(5, 60, 45)] },
  { id: 'b-ex-umb-30', nombre: 'Umbral 2 × 8′', categoria: 'threshold', descripcion: 'Dos bloques de 8′ en tu FTP con 3′ suaves.', bloques: [r(6, 45, 78), s(2, 8, 100, 3, 55), r(2, 55, 45)] },
  { id: 'b-ex-umb-35', nombre: 'Umbral 4 × 4′', categoria: 'threshold', descripcion: 'Cuatro bloques de 4′ al 103 % con 2′ suaves.', bloques: [r(6, 45, 78), s(4, 4, 103, 2, 55), r(5, 60, 45)] },
  { id: 'b-ex-umb-40', nombre: 'Umbral 2 × 10′', categoria: 'threshold', descripcion: 'Dos bloques de 10′ al 99 % con 4′ de recuperación.', bloques: [r(7, 45, 78), s(2, 10, 99, 4, 55), r(5, 60, 45)] },
  { id: 'b-ex-umb-45', nombre: 'Umbral 3 × 8′', categoria: 'threshold', descripcion: 'Tres bloques de 8′ en tu FTP con 3′ suaves: 24 minutos de umbral.', bloques: [r(7, 45, 78), s(3, 8, 100, 3, 55), r(5, 60, 45)] },
];

const EXPRES_VO2MAX: Def[] = [
  { id: 'b-ex-vo2-20', nombre: 'VO2 30/15 20′', categoria: 'vo2max', descripcion: 'Doce series de 30″ al 125 % con solo 15″ de descanso.', bloques: [r(5, 50, 80), c(1, 60), s(12, 0.5, 125, 0.25, 50), r(5, 60, 42)] },
  { id: 'b-ex-vo2-25', nombre: 'VO2 5 × 2′', categoria: 'vo2max', descripcion: 'Cinco bloques de 2′ al 115 % con 1′30″ suaves.', bloques: [r(6, 50, 80), s(5, 2, 115, 1.5, 50), r(1.5, 55, 42)] },
  { id: 'b-ex-vo2-30', nombre: 'VO2 4 × 3′', categoria: 'vo2max', descripcion: 'Cuatro bloques de 3′ al 112 % con 2′ suaves.', bloques: [r(6, 50, 80), c(2, 60), s(4, 3, 112, 2, 50), r(2, 55, 42)] },
  { id: 'b-ex-vo2-35', nombre: '40/20 doble 35′', categoria: 'vo2max', descripcion: 'Dos bloques de 10 × (40″ al 120 % + 20″ suaves) con 4′ entre ellos.', bloques: [r(6, 50, 80), c(2, 60), s(10, 40 / 60, 120, 20 / 60, 50), c(4, 50), s(10, 40 / 60, 120, 20 / 60, 50), r(3, 60, 42)] },
  { id: 'b-ex-vo2-40', nombre: 'VO2 5 × 3′', categoria: 'vo2max', descripcion: 'Cinco bloques de 3′ al 112 % con 3′ suaves.', bloques: [r(7, 50, 80), c(2, 60), s(5, 3, 112, 3, 50), r(1, 55, 42)] },
  { id: 'b-ex-vo2-45', nombre: 'Pirámide VO2 45′', categoria: 'vo2max', descripcion: 'Pirámide 1′-2′-3′-2′-1′ del 120 % al 110 % con el mismo tiempo de descanso, y remate de 6 × 30″ al 125 %.', bloques: [r(7, 50, 80), c(2, 60), c(1, 120), c(1, 50), c(2, 115), c(2, 50), c(3, 110), c(3, 50), c(2, 115), c(2, 50), c(1, 120), c(3, 50), s(6, 0.5, 125, 0.5, 50), c(3, 50), r(7, 60, 42)] },
];

export const BIBLIOTECA: Entrenamiento[] = [
  ...RECOVERY,
  ...RAPIDO,
  ...EXPRES_RAPIDO,
  ...TEST,
  ...EXPRES_TEST,
  ...ENDURANCE,
  ...Z2_CAMBIOS,
  ...EXPRES_ENDURANCE,
  ...SWEETSPOT,
  ...EXPRES_SWEETSPOT,
  ...TAPERING,
  ...TEMPO,
  ...EXPRES_TEMPO,
  ...THRESHOLD,
  ...EXPRES_THRESHOLD,
  ...VO2MAX,
  ...EXPRES_VO2MAX,
];
