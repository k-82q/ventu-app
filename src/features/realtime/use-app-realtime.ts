import { useEffect } from "react";
import { AppState } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { supabase } from "@/lib/supabase";

/**
 * Suscripciones acotadas al usuario autenticado. Realtime sólo invalida
 * consultas; la siguiente lectura vuelve a pasar por RLS y no confía en el
 * payload recibido como autorización.
 */
export function useAppRealtime() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user) return;

    const refreshBookings = () => {
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
      void queryClient.invalidateQueries({ queryKey: ["booking"] });
      void queryClient.invalidateQueries({ queryKey: ["maestro-visits"] });
      void queryClient.invalidateQueries({ queryKey: ["job-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["booking-permissions"] });
      void queryClient.invalidateQueries({ queryKey: ["confirmation-code"] });
      void queryClient.invalidateQueries({ queryKey: ["earnings"] });
    };
    const refreshNotifications = () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    };
    let recoveryTimer: ReturnType<typeof setTimeout> | undefined;
    const recoverAfterRealtimeFailure = () => {
      if (recoveryTimer) return;
      recoveryTimer = setTimeout(() => {
        recoveryTimer = undefined;
        void queryClient.refetchQueries({ queryKey: ["bookings"] });
        void queryClient.refetchQueries({ queryKey: ["booking"] });
        void queryClient.refetchQueries({ queryKey: ["maestro-visits"] });
        void queryClient.refetchQueries({ queryKey: ["job-requests"] });
        void queryClient.refetchQueries({ queryKey: ["notifications"] });
      }, 3000);
    };
    const onChannelStatus = (status: string) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        recoverAfterRealtimeFailure();
      }
    };

    const clientChannel = supabase
      .channel(`app-bookings-client-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings", filter: `client_id=eq.${user.id}` }, refreshBookings)
      .subscribe(onChannelStatus);
    const providerChannel = supabase
      .channel(`app-bookings-provider-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings", filter: `provider_id=eq.${user.id}` }, refreshBookings)
      .subscribe(onChannelStatus);
    const notificationsChannel = supabase
      .channel(`app-notifications-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `profile_id=eq.${user.id}` }, refreshNotifications)
      .subscribe(onChannelStatus);

    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void queryClient.refetchQueries({ queryKey: ["bookings"] });
        void queryClient.refetchQueries({ queryKey: ["booking"] });
        void queryClient.refetchQueries({ queryKey: ["maestro-visits"] });
        void queryClient.refetchQueries({ queryKey: ["job-requests"] });
        void queryClient.refetchQueries({ queryKey: ["notifications"] });
      }
    });

    return () => {
      if (recoveryTimer) clearTimeout(recoveryTimer);
      appState.remove();
      void supabase.removeChannel(clientChannel);
      void supabase.removeChannel(providerChannel);
      void supabase.removeChannel(notificationsChannel);
    };
  }, [queryClient, user]);
}
