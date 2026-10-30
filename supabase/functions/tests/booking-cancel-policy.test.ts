import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import {
  type CancellationPolicy,
  evaluateCancellation,
  loadCancellationPolicy,
} from "../booking-cancel/policy.ts";

const CLIENT_ID = "41000000-0000-4000-8000-000000000001";
const PROVIDER_ID = "41000000-0000-4000-8000-000000000002";
const BOOKING_ID = "52000000-0000-4000-8000-000000000001";

const fixturePolicy: CancellationPolicy = {
  version: "fixture-obs68-v1",
  providerRefund: "full",
  legalShortWindowEnabled: true,
  legalDisclosureVersion: "fixture-legal-disclosure-v1",
  clientWindows: [
    { minimumHoursBeforeService: 24, refundPercent: 100, rounding: "floor" },
    { minimumHoursBeforeService: 0, refundPercent: 50, rounding: "floor" },
  ],
};

function booking(overrides: Record<string, unknown> = {}) {
  return {
    id: BOOKING_ID,
    clientId: CLIENT_ID,
    providerId: PROVIDER_ID,
    status: "accepted" as const,
    paymentStatus: "paid",
    confirmationStatus: "not_requested",
    scheduledAt: "2031-06-02T15:00:00.000Z",
    grossAmountClp: 10_001,
    holdActive: false,
    ...overrides,
  };
}

Deno.test("client cancellation uses the 50% band at 10 hours", () => {
  assertEquals(
    evaluateCancellation(
      booking(),
      CLIENT_ID,
      fixturePolicy,
      new Date("2031-06-02T05:00:00.000Z"),
    ),
    {
      actor: "client",
      refundAmountClp: 5_000,
      policyVersion: "fixture-obs68-v1",
    },
  );
});

Deno.test("client cancellation uses the 100% band at the exact 24-hour boundary", () => {
  assertEquals(
    evaluateCancellation(
      booking(),
      CLIENT_ID,
      fixturePolicy,
      new Date("2031-06-01T15:00:00.000Z"),
    ),
    {
      actor: "client",
      refundAmountClp: 10_001,
      policyVersion: "fixture-obs68-v1",
    },
  );
});

Deno.test("not-yet-accepted cancellation refunds the remaining captured balance", () => {
  assertEquals(
    evaluateCancellation(
      booking({ status: "requested", successfulRefundedAmountClp: 2_000 }),
      CLIENT_ID,
      fixturePolicy,
      new Date("2031-06-01T15:00:00.000Z"),
    ),
    {
      actor: "client",
      refundAmountClp: 8_001,
      policyVersion: "fixture-obs68-v1",
    },
  );
});

Deno.test("provider cancellation is full refund only when the policy explicitly enables it", () => {
  assertEquals(
    evaluateCancellation(
      booking(),
      PROVIDER_ID,
      fixturePolicy,
      new Date("2031-06-02T14:00:00.000Z"),
    ),
    {
      actor: "provider",
      refundAmountClp: 10_001,
      policyVersion: "fixture-obs68-v1",
    },
  );
});

Deno.test("missing policy fails closed before a paid cancellation can be created", () => {
  assertThrows(
    () =>
      evaluateCancellation(
        booking(),
        CLIENT_ID,
        null,
        new Date("2031-06-01T14:00:00.000Z"),
      ),
    Error,
    "POLICY_NOT_CONFIGURED",
  );
});

Deno.test("production ignores an accidental cancellation policy configuration", () => {
  const previousEnvironment = Deno.env.get("WEBPAY_ENVIRONMENT");
  const previousPolicy = Deno.env.get("OBS68_CANCELLATION_POLICY_JSON");
  const previousEnabled = Deno.env.get("OBS68_CANCELLATION_POLICY_ENABLED");
  try {
    Deno.env.set("WEBPAY_ENVIRONMENT", "production");
    Deno.env.set(
      "OBS68_CANCELLATION_POLICY_JSON",
      JSON.stringify(fixturePolicy),
    );
    Deno.env.set("OBS68_CANCELLATION_POLICY_ENABLED", "true");
    assertEquals(loadCancellationPolicy(), null);
  } finally {
    if (previousEnvironment === undefined) {
      Deno.env.delete("WEBPAY_ENVIRONMENT");
    } else Deno.env.set("WEBPAY_ENVIRONMENT", previousEnvironment);
    if (previousPolicy === undefined) {
      Deno.env.delete("OBS68_CANCELLATION_POLICY_JSON");
    } else Deno.env.set("OBS68_CANCELLATION_POLICY_JSON", previousPolicy);
    if (previousEnabled === undefined) {
      Deno.env.delete("OBS68_CANCELLATION_POLICY_ENABLED");
    } else Deno.env.set("OBS68_CANCELLATION_POLICY_ENABLED", previousEnabled);
  }
});

Deno.test("requires explicit non-production policy activation", () => {
  const previousEnvironment = Deno.env.get("WEBPAY_ENVIRONMENT");
  const previousPolicy = Deno.env.get("OBS68_CANCELLATION_POLICY_JSON");
  const previousEnabled = Deno.env.get("OBS68_CANCELLATION_POLICY_ENABLED");
  try {
    Deno.env.set("WEBPAY_ENVIRONMENT", "integration");
    Deno.env.set(
      "OBS68_CANCELLATION_POLICY_JSON",
      JSON.stringify(fixturePolicy),
    );
    Deno.env.delete("OBS68_CANCELLATION_POLICY_ENABLED");
    assertEquals(loadCancellationPolicy(), null);
    Deno.env.set("OBS68_CANCELLATION_POLICY_ENABLED", "true");
    assertEquals(loadCancellationPolicy(), fixturePolicy);
  } finally {
    if (previousEnvironment === undefined) {
      Deno.env.delete("WEBPAY_ENVIRONMENT");
    } else Deno.env.set("WEBPAY_ENVIRONMENT", previousEnvironment);
    if (previousPolicy === undefined) {
      Deno.env.delete("OBS68_CANCELLATION_POLICY_JSON");
    } else Deno.env.set("OBS68_CANCELLATION_POLICY_JSON", previousPolicy);
    if (previousEnabled === undefined) {
      Deno.env.delete("OBS68_CANCELLATION_POLICY_ENABLED");
    } else Deno.env.set("OBS68_CANCELLATION_POLICY_ENABLED", previousEnabled);
  }
});

Deno.test("hold, confirmation and terminal states cannot use the automatic path", () => {
  for (
    const overrides of [
      { holdActive: true },
      { confirmationStatus: "pending" },
      { status: "in_progress" },
      { status: "completed" },
      { status: "cancelled" },
    ]
  ) {
    assertThrows(() =>
      evaluateCancellation(
        booking(overrides),
        CLIENT_ID,
        fixturePolicy,
        new Date("2031-06-01T14:00:00.000Z"),
      )
    );
  }
});

Deno.test("a non-participant cannot cancel a booking", () => {
  assertThrows(
    () =>
      evaluateCancellation(
        booking(),
        "41000000-0000-4000-8000-000000000099",
        fixturePolicy,
        new Date("2031-06-01T14:00:00.000Z"),
      ),
    Error,
    "BOOKING_FORBIDDEN",
  );
});
