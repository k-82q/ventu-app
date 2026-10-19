/**
 * Permisos remotos de reserva: qué transiciones permite el backend ahora
 * mismo (OBS-97). La UI nunca decide por su cuenta qué acciones mostrar.
 */

import { invokeCommand } from "@/lib/commands";
import type { BookingPermission } from "./types";

export async function getBookingPermissions(bookingIds: string[]): Promise<BookingPermission[]> {
  if (bookingIds.length === 0) return [];
  const result = await invokeCommand("booking-permissions", { bookingIds });
  return (result as { items: BookingPermission[] }).items;
}
