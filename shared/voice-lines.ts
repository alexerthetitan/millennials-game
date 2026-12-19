// How long each of Sebi's recorded lines lasts, in seconds (from shared/audio/sebi/manifest.json, `duration_s`;
// regenerate when the manifest changes). The server uses it so he never starts a line over the end of the last.
export const LINE_SECONDS: Record<string, number> = {
  L01: 5.91, L02: 4.91, L03: 4.04, L04: 4.73, L05: 5.67, L06: 5.79, L07: 2.87, L08: 2.92, L09: 4.69, L10: 4.58, L11: 3.23, L12: 3.22, L13: 2.23, L14: 2.95, L15: 3.87, L16: 4.47, L17_alex: 2.44, L17_rada: 2.36, L17_marica: 2.43, L17_klax: 2.42, L18: 4.07, L19: 5.96, L20: 4.53, L21: 2.84, L22: 3.17, L23: 2.65, L24: 5.0,
};
