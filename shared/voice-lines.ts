// How long each of Sebi's recorded lines lasts, in seconds (from shared/audio/sebi/manifest.json: `duration_s` and
// `horror_duration_s`; regenerate when the manifest changes). The server uses it so he never starts a line over the end
// of the last. Every line has two takes: the normal one, and from 16 °C on the possessed one (M-057: slower, up to 8 s).
export const LINE_SECONDS: Record<string, number> = {
  L01: 5.91, L02: 4.91, L03: 4.04, L04: 4.73, L05: 5.67, L06: 5.79, L07: 2.87, L08: 2.92, L09: 4.69, L10: 4.58,
  L11: 3.23, L12: 3.22, L13: 2.23, L14: 2.95, L15: 3.87, L16: 4.47, L17_alex: 2.44, L17_rada: 2.36, L17_marica: 2.43,
  L17_klax: 2.42, L18: 4.07, L19: 5.96, L20: 4.53, L21: 2.84, L22: 3.17, L23: 2.65, L24: 5, R1: 3.61, R2: 3.98,
  R3: 3.99, R4: 3, R5: 2.7, T1: 3.27, T2: 3.6, T3: 3, H1: 1.9, H2: 1.81, H3: 1.35, H4: 4.3, C1: 1.92, C2: 1.96,
  C3: 2.18, P1: 2.92, P2: 2.76, P3: 2.49, E1: 2.74, E2: 4.97, V1: 3.98, V2: 3.51, V3: 2.03, I1: 3.25, I2: 2.87,
  I3: 3.42, I4: 3.39, I5: 1.7, I7: 4.17, I8: 3.27, I9: 3.47, I10: 3.43, X1: 2.54, X2: 3.37, X3: 3.69,
  X4: 1.44, X5: 3.54, D1: 5.14, D2: 2.27, D3: 3.13, B1: 2.38, B2: 4.88, B3: 2.62, U1: 3.98, U2: 2.33, S1: 3.2,
  S2: 3.42, S3: 2.88, F1: 2.54, J1: 3.74, J2: 2.83, K1: 2.68, W01: 3.46, M1: 2.89, M2: 2.12, M3: 2.69, M4: 1.77,
  C4: 2.34, C5: 2.37, C6: 3.24, D4: 3.99, D5: 3.06, D6: 3.34, G1: 2.26, G2: 2.22, G3: 1.92, G4: 2.41,
  N1: 2.67, N2: 1.77, N3: 2.79, N4: 2.99, N5: 1.99, N6: 2.46, N7: 1.63, N8: 2.98, N9: 3.21, N10: 2.31, N11: 2.78,
  N12: 4.16, N13: 2.74, N14: 2.18, N15: 3.06, N16: 3.3, N17: 1.87, N18: 3.2, N19: 3.1, N20: 3.83, N21: 1.84,
  N22: 1.27, N23: 2.95, N24: 2.09, O1: 2.24, O2: .95, O3: 4,
};
export const HORROR_SECONDS: Record<string, number> = {
  L01: 5.69, L02: 4.73, L03: 6.59, L04: 7.26, L05: 8.26, L06: 8.04, L07: 2.79, L08: 2.84, L09: 4.53, L10: 6.96,
  L11: 5.7, L12: 5.74, L13: 4.98, L14: 5.55, L15: 5.95, L16: 4.31, L17_alex: 2.39, L17_rada: 2.31, L17_marica: 2.37,
  L17_klax: 2.36, L18: 6.38, L19: 8.13, L20: 4.76, L21: 3.01, L22: 3.07, L23: 4.85, R1: 5.99, R2: 5.92, R3: 6.5,
  R4: 5.47, R5: 4.91, T1: 5.96, T2: 3.48, T3: 5.16, H1: 1.98, H2: 2.24, H3: 2.02, H4: 4.15, C1: 1.88, C2: 1.92,
  C3: 2.13, P1: 5.03, P2: 4.8, P3: 4.8, E1: 5.03, E2: 7.01, V1: 6.61, V2: 6.21, V3: 4.17, I1: 5.96, I2: 5.12,
  I3: 6.19, I4: 5.43, I5: 1.66, I7: 4.02, I8: 6.01, I9: 3.35, I10: 3.32, X1: 2.47, X2: 6.1, X3: 6.21,
  X4: 1.96, X5: 5.87, D1: 7.63, D2: 4.44, D3: 5.25, B1: 2.33, B2: 7.22, B3: 4.65, U1: 3.85, U2: 2.28, F1: 2.48,
  J1: 3.62, J2: 4.81, K1: 2.61, W01: 3.36, M1: 5.76, M2: 5.01, M3: 5.24, M4: 4.26, C4: 2.29, C5: 2.31, C6: 3.15,
  D4: 6.45, D5: 5.85, D6: 6.24, G1: 4.88, G2: 4.61, G3: 1.89, G4: 4.86,
  N1: 2.6, N2: 1.74, N3: 5.35, N4: 2.91, N5: 1.96, N6: 2.4, N7: 1.61, N8: 5.59, N9: 5.71, N10: 4.48, N11: 5.14,
  N12: 6.68, N13: 5.39, N14: 2.14, N15: 2.97, N16: 3.2, N17: 1.84, N18: 3.1, N19: 5.55, N20: 5.58, N21: 4.5,
  N22: 3.98, N23: 5.26, N24: 5.1,
};

/** M-118: the jokes that break off in act 2, and after how many seconds: in the pause the recording has there. */
export const BROKEN: Record<string, number> = { D1: 4.15, D4: 2.7, D5: 2.15, D6: 2.4, L04: 3.25, L06: 4.7 };

/** Whether line `id`, said in the horror act (`horror`), is heard in its possessed take. L24 (the win) has none: it is
 *  comedy again; nor do S1 to S3, O1 to O3, which are only said below 16 °C. */
export const isPossessed = (id: string, horror: boolean) => horror && id in HORROR_SECONDS;

/** The length of line `id` as it is heard. */
export const lineSeconds = (id: string, horror: boolean): number | undefined => (isPossessed(id, horror) ? HORROR_SECONDS : LINE_SECONDS)[id];
