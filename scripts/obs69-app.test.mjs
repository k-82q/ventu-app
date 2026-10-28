import assert from "node:assert/strict";
import fs from "node:fs";
import { getSelectedProviderService } from "../src/features/catalog/service-selection.ts";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const booking = read("src/app/(app)/booking/[providerId].tsx");
const provider = read("src/app/(app)/provider/[id].tsx");
const availability = read("src/api/availability-api.ts");
const detail = read("src/app/(app)/reserva/[id].tsx");
const realtime = read("src/features/realtime/use-app-realtime.ts");
const services = [
  { id: "filtraciones", name: "Reparación de filtraciones", priceClp: 22000, note: "" },
  { id: "cerradura", name: "Cambio de cerradura", priceClp: 18000, note: "" },
];

assert.equal(getSelectedProviderService(services, "filtraciones")?.name, "Reparación de filtraciones");
assert.equal(getSelectedProviderService(services, "cerradura")?.priceClp, 18000);
assert.equal(getSelectedProviderService(services, undefined), undefined);

assert.match(provider, /serviceId: selectedServiceId/);
assert.match(booking, /useSlots\(providerId, serviceId\)/);
assert.match(booking, /serviceId: slot\.serviceId/);
assert.match(availability, /serviceQuery = serviceQuery\.eq\("id", serviceId\)/);
assert.doesNotMatch(detail, /Liberamos el pago a .*Te enviamos la boleta/);
assert.match(realtime, /client_id=eq\.\$\{user\.id\}/);
assert.match(realtime, /provider_id=eq\.\$\{user\.id\}/);
assert.match(realtime, /profile_id=eq\.\$\{user\.id\}/);

console.log("OBS-69 APP self-check: OK");
