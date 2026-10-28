import * as api from "@/api/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect } from "react";
import { AppState } from "react-native";
import type { EvidenceAttempt, EvidenceFile } from "./evidence";
import { shouldRefreshSupportCase } from "./foreground";
export type { SupportCase, SupportCaseSummary } from "@/api/client";

export const SUPPORT_CASES_QUERY_KEY = ["support-cases"] as const;

export function useSupportCase(caseId: string) {
  return useQuery({
    queryKey: ["support-case", caseId],
    queryFn: () => api.getSupportCase(caseId),
    enabled: !!caseId,
  });
}

export function useSupportCases() {
  return useQuery({
    queryKey: SUPPORT_CASES_QUERY_KEY,
    queryFn: () => api.listSupportCases(),
  });
}

export function useCreateSupportCase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      bookingId: string;
      category: api.CaseCategory;
      description: string;
      files: EvidenceFile[];
      attempt?: EvidenceAttempt;
    }) => api.createSupportCase(input),
    retry: false,
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: SUPPORT_CASES_QUERY_KEY });
      void queryClient.invalidateQueries({
        queryKey: ["support-case", result.caseId],
      });
    },
  });
}

export function useSupportEvidenceUrl() {
  return useMutation({
    mutationFn: (input: { caseId: string; attachmentId: string }) =>
      api.getSupportEvidenceUrl(input.caseId, input.attachmentId),
    retry: false,
  });
}

export function useRefreshSupportCaseOnForeground(caseId: string) {
  const queryClient = useQueryClient();
  useEffect(() => {
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener("change", (next) => {
      if (
        typeof previous === "string" &&
        shouldRefreshSupportCase(previous, next) &&
        caseId
      ) {
        void queryClient.refetchQueries({
          queryKey: ["support-case", caseId],
          type: "active",
        });
      }
      previous = next;
    });
    return () => subscription.remove();
  }, [caseId, queryClient]);
}

export function useRefreshSupportCasesOnFocus() {
  const queryClient = useQueryClient();
  useFocusEffect(
    useCallback(() => {
      void queryClient.refetchQueries({
        queryKey: SUPPORT_CASES_QUERY_KEY,
        type: "active",
      });
    }, [queryClient]),
  );
}
