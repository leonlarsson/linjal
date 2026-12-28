import { z } from "zod";

/** Which of the pattern's colors something takes, counted as the panel does: 1 is the background's. */
export const colorNumber = (number: number) => z.number().int().min(1).max(64).default(number);

/** The same, or 0 for a shade that goes with what it lies on. */
export const colorNumberOrAuto = z.number().int().min(0).max(64).default(0);

/** How often one of a list comes up, beside the others in it. */
export const dealtShare = (share: number) => z.number().min(0).max(1).default(share);
