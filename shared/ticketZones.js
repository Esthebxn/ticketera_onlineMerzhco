export const santaRosaMap = '/maps/complejo-santa-rosa-2027.webp';
export const maxTicketZones = 20;

// The colors on this croquis are fixed, even if the editor reorders the rows.
export function zoneColor(seatMap, name) {
  if (seatMap !== santaRosaMap) return undefined;
  if (/\bvip\b/i.test(name)) return '#ff7900';
  if (/\bgeneral\b/i.test(name)) return '#802900';
  return undefined;
}
