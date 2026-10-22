import { AppState } from "react-native";
import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/api/client";
import type { EvidenceAttempt, EvidenceFile } from "./evidence";
import { shouldRefreshSupportCase } from "./foreground";
export type { SupportCase } from "@/api/client";

export function useSupportCase(caseId: string) {
  return useQuery({ queryKey: ["support-case", caseId], queryFn: () => api.getSupportCase(caseId), enabled: !!caseId });
}

export function useCreateSupportCase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { bookingId: string; category: api.CaseCategory; description: string; files: EvidenceFile[]; attempt?: EvidenceAttempt }) => api.createSupportCase(input),
    retry: false,
    onSuccess: (caseId) => queryClient.invalidateQueries({ queryKey: ["support-case", caseId] }),
  });
}

export function useSupportEvidenceUrl() {
  return useMutation({ mutationFn: (input: { caseId: string; attachmentId: string }) => api.getSupportEvidenceUrl(input.caseId, input.attachmentId), retry: false });
}

export function useRefreshSupportCaseOnForeground(caseId: string) {
  const queryClient = useQueryClient();
  useEffect(() => {
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener("change", (next) => {
      if (shouldRefreshSupportCase(previous, next) && caseId) {
        void queryClient.refetchQueries({ queryKey: ["support-case", caseId], type: "active" });
      }
      previous = next;
    });
    return () => subscription.remove();
  }, [caseId, queryClient]);
}
