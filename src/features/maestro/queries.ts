import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/api/client";

export const useMaestroVisits = () =>
  useQuery({ queryKey: ["maestro-visits"], queryFn: api.getMaestroVisits });

export const useJobRequests = () =>
  useQuery({ queryKey: ["job-requests"], queryFn: api.getJobRequests });

export const useEarnings = () =>
  useQuery({ queryKey: ["earnings"], queryFn: api.getEarnings });

/** Aceptar/rechazar solicitud. Sin reintentos: la decisión es del maestro. */
export const useRespondJobRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.respondJobRequest,
    retry: false,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["job-requests"] });
      qc.invalidateQueries({ queryKey: ["maestro-visits"] });
    },
  });
};

/** Iniciar ruta hacia la visita. Sin reintentos: acción explícita en terreno. */
export const useStartVisit = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.startVisit,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["maestro-visits"] }),
  });
};

/** Marcar la visita como terminada. Sin reintentos: lo decide el maestro. */
export const useRequestVisitCompletion = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.requestVisitCompletion,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["maestro-visits"] }),
  });
};

/* ── Servicios publicados ──────────────────────────────────────── */

export const useMyServices = () =>
  useQuery({ queryKey: ["my-services"], queryFn: api.getMyServices });

export const useCreateService = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createService,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-services"] }),
  });
};

export const useSetServiceActive = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.setServiceActive,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-services"] }),
  });
};

export const useDeleteService = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteService,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-services"] }),
  });
};

/* ── Disponibilidad ────────────────────────────────────────────── */

export const useMyAvailability = () =>
  useQuery({ queryKey: ["my-availability"], queryFn: api.getMyAvailability });

export const useCreateAvailabilitySlot = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createAvailabilitySlot,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-availability"] }),
  });
};

export const useDeleteAvailabilitySlot = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteAvailabilitySlot,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-availability"] }),
  });
};

/* ── Datos bancarios ───────────────────────────────────────────── */

export const useBankAccount = () =>
  useQuery({ queryKey: ["bank-account"], queryFn: api.getBankAccount });

export const useSaveBankAccount = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.saveBankAccount,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bank-account"] }),
  });
};
