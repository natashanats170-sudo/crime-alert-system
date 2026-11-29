const round3 = (n) => Number(Number(n).toFixed(3));

export function anonymise(input) {
  const t = new Date(input.occurred_at);
  t.setUTCMinutes(Math.floor(t.getUTCMinutes() / 15) * 15, 0, 0);

  const description = String(input.description || '')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}/g, '[removed]')
    .replace(/[+]?[0-9][0-9 -]{7,}[0-9]/g, '[removed]')
    .trim();

  return {
    incident_type: input.incident_type,
    lat: round3(input.lat),
    lng: round3(input.lng),
    occurred_at: t.toISOString(),
    description: description || null,
  };
}