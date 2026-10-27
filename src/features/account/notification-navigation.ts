const BOOKING_DEEPLINK = /^\/(?:booking|reserva)\/([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;

export function notificationDestination(deeplink?: string): string | undefined {
  const match = deeplink?.match(BOOKING_DEEPLINK);
  return match && match[0] === deeplink ? `/reserva/${match[1]}` : undefined;
}
