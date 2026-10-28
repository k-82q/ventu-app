import type { ProviderService } from "../../api/types";

export function getSelectedProviderService(
  services: ProviderService[],
  serviceId: string | undefined,
): ProviderService | undefined {
  return serviceId ? services.find((service) => service.id === serviceId) : undefined;
}
