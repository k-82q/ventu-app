/**
 * Contratos de autogestión del maestro: servicios publicados,
 * disponibilidad y datos bancarios. Separado de `types.ts` por el techo
 * de 250 líneas (prohibición 8), no por dominio distinto.
 */

/** Un servicio publicado por el maestro, con su estado editable. */
export interface ManagedService {
  id: string;
  categoryId: string;
  categoryName: string;
  title: string;
  priceClp: number;
  warrantyMonths: number;
  isActive: boolean;
}

export interface AvailabilitySlotInput {
  weekday: number;
  startTime: string;
  endTime: string;
}

export interface ProviderAvailabilitySlot extends AvailabilitySlotInput {
  id: string;
}

export type BankAccountType = "corriente" | "vista" | "ahorro";

export interface BankAccount {
  bankName: string;
  accountType: BankAccountType;
  accountNumber: string;
  holderName: string;
  holderRut: string;
}
