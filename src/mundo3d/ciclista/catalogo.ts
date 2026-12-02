/**
 * Catálogo de la tienda (Taller 3D): todo lo que se podrá comprar con Ride Coins.
 * La tienda y las monedas son trabajo de la web (cuentas en Firebase); aquí queda la lista con
 * sus precios para que montarla sea sencillo. Precio 0 = de serie.
 */
import type { Casco, ModeloBici, TipoRuedas } from './avatar';
import { EQUIPACIONES_DIBUJADAS } from './equipaciones';

export interface Articulo<T extends string = string> {
  id: T;
  nombre: string;
  precio: number;
}

export const TIENDA = {
  equipaciones: EQUIPACIONES_DIBUJADAS.map(({ id, nombre, precio }) => ({ id, nombre, precio })),
  bicis: [
    { id: 'ruta', nombre: 'Ruta clásica', precio: 0 },
    { id: 'escaladora', nombre: 'Escaladora', precio: 1500 },
    { id: 'aero', nombre: 'Ruta aero', precio: 2000 },
    { id: 'cabra', nombre: 'Cabra de triatlón', precio: 2500 },
  ] as Articulo<ModeloBici>[],
  ruedas: [
    { id: 'bajo', nombre: 'Perfil bajo', precio: 0 },
    { id: 'medio', nombre: 'Perfil medio', precio: 500 },
    { id: 'alto', nombre: 'Perfil alto', precio: 900 },
    { id: 'lenticular', nombre: 'Lenticular (trasera)', precio: 1500 },
  ] as Articulo<TipoRuedas>[],
  cascos: [
    { id: 'ruta', nombre: 'Ruta (ventilado)', precio: 0 },
    { id: 'gorra', nombre: 'Gorra retro', precio: 100 },
    { id: 'clasico', nombre: 'Clásico con visera', precio: 200 },
    { id: 'aeroRuta', nombre: 'Aero de ruta (cerrado)', precio: 600 },
    { id: 'aero', nombre: 'Crono (cola larga)', precio: 1000 },
  ] as Articulo<Casco>[],
};
