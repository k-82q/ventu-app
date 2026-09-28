import { useQuery } from "@tanstack/react-query";
import * as api from "@/api/client";

/** `enabled` en false mientras se lee la comuna guardada, para no pedir dos veces. */
export const useCategories = (comunaId: string | null = null, enabled = true) =>
  useQuery({
    queryKey: ["categories", comunaId],
    queryFn: () => api.getCategories(comunaId),
    enabled,
  });

export const useServicesByCategory = (categoryId: string) =>
  useQuery({
    queryKey: ["services", categoryId],
    queryFn: () => api.getServicesByCategory(categoryId),
  });

export const useFeaturedServices = (comunaId: string | null = null, enabled = true) =>
  useQuery({
    queryKey: ["featured-services", comunaId],
    queryFn: () => api.getFeaturedServices(comunaId),
    enabled,
  });

/** Búsqueda por título; espera al menos 2 letras para no listar todo. */
export const useServiceSearch = (term: string, comunaId: string | null) =>
  useQuery({
    queryKey: ["service-search", term.trim().toLowerCase(), comunaId],
    queryFn: () => api.searchServices(term, comunaId),
    enabled: term.trim().length >= 2,
  });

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

export const useProvider = (id: string) =>
  useQuery({
    queryKey: ["provider", id],
    queryFn: () => api.getProvider(id),
    enabled: !!id,
  });

export const useProviderProfile = (id: string) =>
  useQuery({
    queryKey: ["provider-profile", id],
    queryFn: () => api.getProviderProfile(id),
    enabled: !!id,
  });

export const useSlots = (providerId: string) =>
  useQuery({
    queryKey: ["slots", providerId],
    queryFn: () => api.getSlots(providerId),
    enabled: !!providerId,
  });

export const useAddresses = () =>
  useQuery({ queryKey: ["addresses"], queryFn: api.getAddresses });
