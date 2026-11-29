/**
 * Índices da malha facial do MediaPipe Face Landmarker (478 pontos, com íris refinada).
 * Referência: canonical face model / face_mesh_connections do MediaPipe.
 */
export const LANDMARK_COUNT = 478;

/** Contornos da abertura dos olhos (pálpebras). */
export const EYE_CONTOUR_A = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
export const EYE_CONTOUR_B = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];

/** Íris: centro + 4 pontos na borda. */
export const IRIS_A = { center: 468, ring: [469, 470, 471, 472] };
export const IRIS_B = { center: 473, ring: [474, 475, 476, 477] };

/** Bochechas (abaixo dos olhos, longe de nariz, boca e barba) e testa (acima das sobrancelhas). */
export const CHEEK_A = [117, 118, 101, 36, 205, 187, 123];
export const CHEEK_B = [346, 347, 330, 266, 425, 411, 352];
export const FOREHEAD = [109, 10, 338, 337, 151, 108];

/** Pontos de referência geométrica. */
export const NOSE_TIP = 1;
export const EYE_OUTER_A = 33;
export const EYE_OUTER_B = 263;
export const EYE_INNER_A = 133;
export const EYE_INNER_B = 362;
export const UPPER_LID_A = 159;
export const LOWER_LID_A = 145;
export const UPPER_LID_B = 386;
export const LOWER_LID_B = 374;
