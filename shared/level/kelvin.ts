// M-148: the rooms' lamps in one table, in kelvin, as on the box of a bulb: a warm bulb 2700, a cold strip 5000, the sky 10000.
// The camera's white is put between the lamps and the daylight, so the flat's warm bulbs stand higher here than on their box.
export const KELVIN = {
  living: 3500, sebi: 3500, andrei: 3500, gaming: 3500, hall: 3650, kitchen: 3950, bath: 4900, bath2: 5500,
} as const;
// The torches and the lamps of the filmed scenes keep their own colours (keylight.ts): faces are lit by them.
/** The colour of a body that hot, as on a screen (Tanner Helland's fit; 1000 to 6600). */
export function kelvin(k: number) {
  const t = Math.min(k, 6600) / 100, byte = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');
  return '#ff' + byte(99.4708 * Math.log(t) - 161.1196) + byte(t <= 19 ? 0 : 138.5177 * Math.log(t - 10) - 305.0448);
}
