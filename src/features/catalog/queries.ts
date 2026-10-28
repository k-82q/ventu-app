import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/api/client";

export const useCategories = () =>
  useQuery({ queryKey: ["categories"], queryFn: api.getCategories });

export const useServicesByCategory = (categoryId: string) =>
  useQuery({
    queryKey: ["services", categoryId],
    queryFn: () => api.getServicesByCategory(categoryId),
  });

export const useFeaturedServices = () =>
  useQuery({ queryKey: ["featured-services"], queryFn: api.getFeaturedServices });

export const useCategoryBySlug = (slug: string) =>
  useQuery({
    queryKey: ["category", slug],
    queryFn: () => api.getCategoryBySlug(slug),
  });

export const useProvidersByCategory = (slug: string) =>
  useQuery({
    queryKey: ["providers", slug],
    queryFn: () => api.getProvidersByCategory(slug),
  });

export const useProvider = (id: string, serviceId?: string) =>
  useQuery({
    queryKey: ["provider", id, serviceId],
    queryFn: () => api.getProvider(id, serviceId),
    enabled: !!id,
  });

export const useProviderProfile = (id: string) =>
  useQuery({
    queryKey: ["provider-profile", id],
    queryFn: () => api.getProviderProfile(id),
    enabled: !!id,
  });

export const useSlots = (providerId: string, serviceId?: string, days = 7) =>
  useQuery({
    queryKey: ["slots", providerId, serviceId, days],
    queryFn: () => serviceId ? api.getSlots(providerId, serviceId, days) : Promise.resolve([]),
    enabled: !!providerId && !!serviceId,
    retry: false,
  });

export const useProviderAvailability = (providerId: string, serviceId?: string) =>
  useQuery({
    queryKey: ["provider-availability", providerId, serviceId],
    queryFn: () => api.getNextSlotState(providerId, serviceId!),
    enabled: !!providerId && !!serviceId,
    retry: false,
    staleTime: 60_000,
  });

export const useAddresses = () =>
  useQuery({ queryKey: ["addresses"], queryFn: api.getAddresses });

export const useComunas = () =>
  useQuery({ queryKey: ["comunas"], queryFn: api.getComunas, staleTime: Infinity });

/** Sin query mientras el término es muy corto (api.searchProviders ya lo valida). */
export const useSearchProviders = (query: string) =>
  useQuery({
    queryKey: ["search-providers", query.trim()],
    queryFn: () => api.searchProviders(query),
    enabled: query.trim().length >= 2,
  });

/** Agregar dirección. Sin reintentos: si falla, el cliente decide reintentar. */
export const useCreateAddress = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createAddress,
    retry: false,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["addresses"] });
    },
  });
};

export const useSetDefaultAddress = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.setDefaultAddress,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["addresses"] }),
  });
};

export const useDeleteAddress = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteAddress,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["addresses"] }),
  });
};
