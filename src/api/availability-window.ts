export function availabilityRange(days: number, now = new Date()) {
  const from = new Date(now);
  const to = new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
  return { from: from.toISOString(), to: to.toISOString(), days };
}

export function availabilityRanges(days: number, chunkDays = 7, now = new Date()) {
  return Array.from({ length: Math.ceil(days / chunkDays) }, (_, index) => {
    const offset = index * chunkDays;
    const start = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    return availabilityRange(Math.min(chunkDays, days - offset), start);
  });
}
