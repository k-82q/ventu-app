import { createClient } from "@supabase/supabase-js";
import { createCommandHandler } from "../_shared/command.ts";
import { bookingCreatedNotification } from "../_shared/booking-notifications.ts";
import { HttpError } from "../_shared/http.ts";
import { notify, supabaseNotifyStore } from "../_shared/notify.ts";
import { createSupabaseJwtVerifier } from "../_shared/supabase-auth.ts";
import { requireActiveActor } from "../_shared/moderation.ts";
function adminClient() {
  return createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
}
function validate(body: unknown) {
  const b = body as Record<string, unknown> | null;
  if (typeof b?.serviceId !== "string" || !b.serviceId) {
    throw new HttpError(400, "INVALID_INPUT", "serviceId es requerido.");
  }
  if (typeof b?.scheduledAt !== "string" || !b.scheduledAt) {
    throw new HttpError(400, "INVALID_INPUT", "scheduledAt es requerido.");
  }
  const d = new Date(b.scheduledAt);
  if (isNaN(d.getTime()) || d.getTime() < Date.now()) {
    throw new HttpError(400, "INVALID_INPUT", "scheduledAt debe ser una fecha futura.");
  }
  return {
    serviceId: b.serviceId,
    scheduledAt: b.scheduledAt,
    addressId: typeof b.addressId === "string" ? b.addressId : undefined,
    notes: typeof b.notes === "string" ? b.notes : ""
  };
}
export function createBookingCreateHandler(verifyJwt = createSupabaseJwtVerifier()) {
  return createCommandHandler({
    verifyJwt,
    requireIdempotency: true,
    handler: async (ctx)=>{
      const input = validate(await ctx.request.json());
      const db = adminClient();
      await requireActiveActor(db, ctx.userId);
      const { data: service, error: svcErr } = await db.from("services").select("id, provider_id, title, price_clp, is_active").eq("id", input.serviceId).single();
      if (svcErr || !service) {
        throw new HttpError(404, "SERVICE_NOT_FOUND", "Servicio no encontrado.");
      }
      if (!service.is_active) {
        throw new HttpError(409, "SERVICE_INACTIVE", "Este servicio no está disponible.");
      }
      if (service.provider_id === ctx.userId) {
        throw new HttpError(409, "SELF_BOOKING", "No puedes reservar tu propio servicio.");
      }
      // Idempotency: check existing
      if (ctx.idempotencyKey) {
        const { data: existing } = await db.from("idempotency_keys").select("response").eq("key", ctx.idempotencyKey).eq("endpoint", "booking-create").maybeSingle();
        if (existing?.response) {
          return {
            data: existing.response
          };
        }
      }
      const { data: booking, error: bookErr } = await db.from("bookings").insert({
        service_id: input.serviceId,
        client_id: ctx.userId,
        provider_id: service.provider_id,
        address_id: input.addressId ?? null,
        scheduled_at: input.scheduledAt,
        amount_clp: service.price_clp,
        notes: input.notes ?? ""
      }).select("id, status, payment_status, confirmation_status, amount_clp, scheduled_at").single();
      if (bookErr) {
        if (bookErr.code === "23505") {
          throw new HttpError(409, "DOUBLE_BOOKING", "Ya tienes una reserva en esa franja.");
        }
        throw new HttpError(500, "BOOKING_FAILED", "No se pudo crear la reserva.");
      }
      await db.from("booking_events").insert({
        booking_id: booking.id,
        type: "created",
        actor_id: ctx.userId,
        to_status: "requested",
        payload: {
          service_id: input.serviceId
        }
      });
      // Aviso al maestro (Requirement 1.1). notify() nunca lanza (R-09).
      await notify(supabaseNotifyStore(db), ctx.logger, bookingCreatedNotification({
        id: booking.id,
        clientId: ctx.userId,
        providerId: service.provider_id,
        serviceTitle: service.title,
        amountClp: booking.amount_clp,
        scheduledAt: booking.scheduled_at
      }));
      if (ctx.idempotencyKey) {
        await db.from("idempotency_keys").upsert({
          key: ctx.idempotencyKey,
          profile_id: ctx.userId,
          endpoint: "booking-create",
          response: booking
        });
      }
      ctx.logger.info("booking.created", {
        status: 201
      });
      return {
        data: booking,
        status: 201
      };
    }
  });
}
if (import.meta.main) {
  Deno.serve(createBookingCreateHandler());
}
