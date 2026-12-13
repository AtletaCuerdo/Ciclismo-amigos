/**
 * Equipaciones dibujadas que se compran en la tienda con RideCoins (sirven para los dos gráficos).
 * - Gráficos nuevos: se ve el dibujo completo (src/mundo3d/ciclista/equipaciones.ts, mismo `id`).
 * - Gráficos clásicos: no saben dibujarlas; el ciclista lleva sus colores principales (maillot, franja y culotte).
 * Se guardan en la despensa como «equipacion:id», junto al material.
 */
import type { Avatar } from './avatar';

export interface EquipacionTienda {
  id: string;
  nombre: string;
  precio: number;
  /** Colores con los que se ve en los gráficos clásicos. */
  maillot: string;
  franja: string;
  culotte: string;
}

export const EQUIPACIONES_TIENDA: EquipacionTienda[] = [
  { id: 'ridecrew', nombre: 'RideCrew', precio: 100, maillot: '#f3ede2', franja: '#e9b8b5', culotte: '#27324a' },
  { id: 'tetuan', nombre: 'Triatlón Tetuán · Beluga', precio: 150, maillot: '#f4f4f2', franja: '#e0262b', culotte: '#141414' },
  { id: 'weekendWarriors', nombre: 'Weekend Warriors', precio: 150, maillot: '#22a352', franja: '#111312', culotte: '#111312' },
  { id: 'tetuanClub', nombre: 'Triatlón Tetuán (sin patrocinador)', precio: 150, maillot: '#f4f4f2', franja: '#e0262b', culotte: '#141414' },
  { id: 'azulnoche', nombre: 'Azul noche', precio: 200, maillot: '#101a33', franja: '#d62828', culotte: '#0d1730' },
  { id: 'rojo', nombre: 'Rojo intenso', precio: 200, maillot: '#c8102e', franja: '#14213d', culotte: '#14213d' },
  { id: 'lima', nombre: 'Verde lima', precio: 220, maillot: '#b6f000', franja: '#0e0e0e', culotte: '#0e0e0e' },
  { id: 'azulmarron', nombre: 'Azul y marrón', precio: 220, maillot: '#79bde8', franja: '#5a3a24', culotte: '#5a3a24' },
  { id: 'blanconegro', nombre: 'Blanco y negro', precio: 250, maillot: '#f6f6f6', franja: '#d0202a', culotte: '#111111' },
  { id: 'rosa', nombre: 'Rosa clásico', precio: 250, maillot: '#ff5fa8', franja: '#1c2a5a', culotte: '#1c2a5a' },
  { id: 'negroazul', nombre: 'Negro y azul eléctrico', precio: 250, maillot: '#0b0b0d', franja: '#00a3e0', culotte: '#0b0b0d' },
  { id: 'arcoiris', nombre: 'Campeón del mundo', precio: 400, maillot: '#f7f7f7', franja: '#0a7bc1', culotte: '#121212' },
];

export const equipacionTiendaPorId = (id: string | undefined) => EQUIPACIONES_TIENDA.find((e) => e.id === id);

/** Lo que cambia en el ciclista al ponerse una equipación (el dibujo y, para los clásicos, sus colores). */
export function ponerEquipacion(id: string): Partial<Avatar> {
  const e = equipacionTiendaPorId(id);
  return e ? { equipacion: e.id, maillot: e.maillot, franja: e.franja, culotte: e.culotte } : {};
}
