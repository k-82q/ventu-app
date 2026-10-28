import { expect, test, type Page } from "@playwright/test";

type Credentials = { email: string; password: string };
type Telemetry = { realtimeAt?: number; queryAt?: number };

function credentials(): { client?: Credentials; provider?: Credentials } {
  const clientEmail = process.env.VENTU_E2E_CLIENT_EMAIL;
  const clientPassword = process.env.VENTU_E2E_CLIENT_PASSWORD;
  const providerEmail = process.env.VENTU_E2E_PROVIDER_EMAIL;
  const providerPassword = process.env.VENTU_E2E_PROVIDER_PASSWORD;
  return {
    client: clientEmail && clientPassword ? { email: clientEmail, password: clientPassword } : undefined,
    provider: providerEmail && providerPassword ? { email: providerEmail, password: providerPassword } : undefined,
  };
}

function observeSync(page: Page): Telemetry {
  const telemetry: Telemetry = {};
  page.on("websocket", (socket) => {
    socket.on("framereceived", () => {
      telemetry.realtimeAt ??= Date.now();
    });
  });
  page.on("response", (response) => {
    const url = response.url();
    if (url.includes("/rest/v1/bookings") || url.includes("/rest/v1/notifications")) {
      telemetry.queryAt = Date.now();
    }
  });
  return telemetry;
}

async function login(page: Page, account: Credentials) {
  await page.goto("/");
  await page.getByLabel("Correo", { exact: true }).fill(account.email);
  await page.getByLabel("Contraseña", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
  await expect(page.getByText("Explora por oficio", { exact: true })).toBeVisible();
}

async function elapsedSince(telemetry: Telemetry, startedAt: number): Promise<number | undefined> {
  return telemetry.realtimeAt || telemetry.queryAt ? Math.min(telemetry.realtimeAt ?? Infinity, telemetry.queryAt ?? Infinity) - startedAt : undefined;
}

test("smoke: localhost carga la APP web", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toContainText("Ventu");
  await expect(page.getByRole("button", { name: "Iniciar sesión", exact: true })).toBeVisible();
});

test("OBS-69 E2E: cliente y proveedor en contextos aislados", async ({ browser }) => {
  const accounts = credentials();
  test.skip(!accounts.client || !accounts.provider, "BLOCKED: faltan las cuatro variables VENTU_E2E_* requeridas.");

  const clientContext = await browser.newContext();
  const providerContext = await browser.newContext();
  const clientPage = await clientContext.newPage();
  const providerPage = await providerContext.newPage();
  const clientSync = observeSync(clientPage);
  const providerSync = observeSync(providerPage);

  try {
    await test.step("login independiente e identidad", async () => {
      await Promise.all([
        login(clientPage, accounts.client!),
        login(providerPage, accounts.provider!),
      ]);
      await expect(clientPage.getByText("Explora por oficio", { exact: true })).toBeVisible();
      await providerPage.getByRole("tab", { name: "Perfil", exact: true }).click();
      await providerPage.getByRole("button", { name: "Modo maestro", exact: true }).click();
      await expect(providerPage.getByRole("tab", { name: "Solicitudes", exact: true })).toBeVisible();
    });

    let serviceName = "";
    await test.step("categoría y servicio explícito", async () => {
      await clientPage.getByText("Gasfitería", { exact: true }).first().click();
      await expect(clientPage.getByText("Gasfitería", { exact: true }).first()).toBeVisible();
      await clientPage.getByRole("button").filter({ hasText: /./ }).first().waitFor();
      await clientPage.getByText(/maestros$/).first().waitFor();
      await clientPage.getByRole("button", { name: /Perfil del maestro/ }).first().click();
      await expect(clientPage.getByText("Servicios y precios", { exact: true })).toBeVisible();
      const service = clientPage.getByRole("radio").first();
      serviceName = (await service.innerText()).split("\n")[0].trim();
      expect(serviceName).not.toBe("");
      await service.click();
      await expect(clientPage.getByText(serviceName, { exact: true })).toBeVisible();
      await clientPage.getByRole("button", { name: /Reservar/ }).click();
      await expect(clientPage.getByText("Confirmar reserva", { exact: true })).toBeVisible();
      await expect(clientPage.getByText(serviceName, { exact: true })).toBeVisible();
      await expect(clientPage.getByText(/Confirmar y pagar/)).toHaveCount(0);
    });

    await test.step("crear reserva sin Webpay", async () => {
      const button = clientPage.getByRole("button", { name: "Confirmar reserva", exact: true });
      await expect(button).toBeVisible();
      await clientPage.getByLabel("Móvil de contacto", { exact: true }).fill("+56900000000");
      await button.click();
      await expect(clientPage.getByText("Reservas", { exact: true })).toBeVisible();
    });

    await test.step("aceptar y observar actualización sin reload", async () => {
      const accept = providerPage.getByRole("button", { name: /^Aceptar/ });
      await expect(accept).toHaveCount(1);
      await accept.click();
      const startedAt = Date.now();
      await expect(clientPage.getByText("Aceptada", { exact: true })).toBeVisible();
      const elapsed = await elapsedSince(clientSync, startedAt);
      test.info().annotations.push({ type: "sync-accepted-ms", description: String(elapsed ?? "unknown") });
    });

    await test.step("iniciar visita y observar estado", async () => {
      await providerPage.getByRole("tab", { name: "Agenda", exact: true }).click();
      await providerPage.getByRole("button", { name: "Iniciar ruta", exact: true }).click();
      const startedAt = Date.now();
      await expect(clientPage.getByText("En curso", { exact: true })).toBeVisible();
      const elapsed = await elapsedSince(clientSync, startedAt);
      test.info().annotations.push({ type: "sync-in-progress-ms", description: String(elapsed ?? "unknown") });
      await providerPage.getByRole("button", { name: "Llegué a la visita", exact: true }).click();
      await expect(providerPage.getByRole("button", { name: "Ingresar código", exact: true })).toBeVisible();
    });

    await test.step("notificación y código autorizado", async () => {
      await clientPage.goto("/notificaciones");
      await expect(clientPage.getByText(/confirmar el servicio|código/i).first()).toBeVisible();
      const notificationText = await clientPage.locator("body").innerText();
      const code = notificationText.match(/\b\d{6}\b/)?.[0];
      expect(code, "No se encontró un código visible en la interfaz autorizada").toBeTruthy();
      test.info().annotations.push({ type: "otp-ui", description: "Código obtenido en memoria; no se registra." });
      await providerPage.getByRole("button", { name: "Ingresar código", exact: true }).click();
      await providerPage.getByLabel("Código de confirmación de seis dígitos", { exact: true }).fill(code!);
      await providerPage.getByRole("button", { name: "Confirmar servicio", exact: true }).click();
    });

    await test.step("confirmación sin liberar pago y modal no irreversible", async () => {
      await clientPage.goto("/reservas");
      await expect(clientPage.getByText("Código verificado", { exact: true })).toBeVisible();
      await expect(clientPage.getByText(/Pago liberado/)).toHaveCount(0);
      await clientPage.getByText(serviceName, { exact: true }).click();
      await expect(clientPage.getByText("Firmar conformidad", { exact: true })).toBeVisible();
      await clientPage.getByRole("button", { name: "Firmar conformidad", exact: true }).click();
      await expect(clientPage.getByText("Confirmar conformidad", { exact: true })).toBeVisible();
      await expect(clientPage.getByText(/estado del pago se actualizará/)).toBeVisible();
    });
  } finally {
    await clientContext.close();
    await providerContext.close();
  }
});
