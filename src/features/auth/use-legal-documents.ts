import { useQuery } from "@tanstack/react-query";
import * as api from "@/api/client";

/** Documentos legales publicados vigentes — se leen antes del alta, sin sesión. */
export const useLegalDocuments = () =>
  useQuery({ queryKey: ["legal-documents"], queryFn: api.getPublishedLegalDocuments });
