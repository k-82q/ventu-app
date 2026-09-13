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
