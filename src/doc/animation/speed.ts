import { z } from "zod";

/** How fast a loop plays, 1 as it was made: at 0.5 it takes twice as long. */
export const SpeedSchema = z.number().min(0.1).max(4);

/** The speeds to pick from. */
export const SPEEDS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 4];

/** What of a loop is set as how fast it plays: none at the speed it was made at. */
export const keptSpeed = (speed: number) => (speed === 1 ? undefined : speed);
