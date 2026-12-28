import { seededRandom, type TVec } from "#/lib/math";

import type { IFace } from "../../shared/horizon";
import type { IVolume } from "../cityBuildings";
import { facePart } from "../citySheet";
import type { IPane } from "../cityWater";

import type { TCityPen } from "./cityPen";

const FLOOR = 0.34;
const WINDOW_STEP = 0.3;
/** The least a floor and a window's place measure, in px of a picture 1080 px along its shorter side. */
const LEAST_FLOOR = 11;
const LEAST_WINDOW = 9;

/** A window that can have a light on: what's seen of it, and how many have to be lit for it to be. */
export interface ICityWindow {
	loops: TVec[][];
	/** What the lakes before it show of it. */
	inWater: TVec[][];
	litFrom: number;
	turn: number;
	/** Which of the city's lights it has, as a number from 0 to 1. */
	deal: number;
}

/** Puts windows on walls, and keeps those that can have a light on. */
export const cityWindowsOf = ({ view, unit, seen, withinTop, horizon, shareOf }: TCityPen) => {
	const floors = FLOOR * Math.max(Math.ceil((LEAST_FLOOR * unit) / (FLOOR * view.rise)), 1);
	const steps =
		WINDOW_STEP * Math.max(Math.ceil((LEAST_WINDOW * unit) / (WINDOW_STEP * view.halfWidth)), 1);
	const windows: ICityWindow[] = [];
	/** A window where one can be lit, over the wall or the dark window that's there without. */
	const lightIn = (face: IFace, litFrom: number, random: () => number) => {
		const loops = withinTop(horizon.seenOf(face));

		if (loops.length === 0) {
			return null;
		}

		const inWater: TVec[][] = [];
		windows.push({ loops, inWater, litFrom, turn: random(), deal: random() });

		return inWater;
	};

	/** The windows of the houses a lake mirrors, kept for the water. */
	const panes = new Map<IVolume, IPane[]>();

	/** What's on a wall: `along` gives the place on the page so far along it and so high up. */
	const windowsOn = (
		one: IVolume,
		facing: "light" | "shade",
		long: number,
		along: (at: number, z: number) => TVec,
		level: number,
	) => {
		const share = shareOf(one.shade);
		const random = seededRandom(one.salt * 2 + (facing === "light" ? 1 : 0));
		const [tall, wide] = [one.z1 - one.z0, long];
		const count = Math.floor((tall - 0.12) / floors);
		const columns = Math.floor((wide - 0.08) / steps);

		if (count < 1 || columns < 1 || one.windows === "none") {
			return;
		}

		const quad = (from: number, to: number, low: number, high: number): IFace => ({
			upper: [along(from, high), along(to, high)],
			lower: [along(from, low), along(to, low)],
		});
		const margin = (wide - columns * steps) / 2;
		const unlit = facePart(share, facing, facing === "light" ? -0.2 : -0.26, one.wallSet);
		const turns = seededRandom(one.salt * 2 + (facing === "light" ? 1 : 0) + 7e6);
		const zOf = (floor: number) => one.z0 + 0.1 + floor * floors;
		const own = panes.get(one);
		const note = (
			[from, to]: [number, number],
			low: number,
			high: number,
			light: () => TVec[][] | null,
		) => {
			const inWater = light();

			if (inWater) {
				own?.push({ facing, from, to, low, high, inWater });
			}
		};

		if (one.windows === "strips") {
			for (let column = 0; column < columns; column++) {
				const from = margin + (column + 0.28) * steps;
				seen(level, unlit, quad(from, from + steps * 0.44, one.z0 + 0.1, one.z1 - 0.1));
			}
		}

		for (let floor = 0; floor < count; floor++) {
			const low = zOf(floor) + floors * 0.2;
			const high = low + floors * 0.52;
			const wholeFrom = random() / 0.22;

			if (one.windows === "bands") {
				const face = quad(margin * 0.6 + 0.02, wide - margin * 0.6 - 0.02, low, high);
				seen(level, unlit, face);
				note([margin * 0.6 + 0.02, wide - margin * 0.6 - 0.02], low, high, () =>
					lightIn(face, wholeFrom, turns),
				);
				continue;
			}

			for (let column = 0; column < columns; column++) {
				const from = margin + (column + 0.24) * steps;
				const face = quad(from, from + steps * 0.52, low, high);
				const own = random();

				if (one.windows === "grid") {
					seen(level, unlit, face);
				}

				note([from, from + steps * 0.52], low, high, () =>
					lightIn(face, Math.min(own / 0.55, Math.max(wholeFrom, own / 3)), turns),
				);
			}
		}
	};

	return { floors, windows, panes, lightIn, windowsOn };
};

export type TCityWindows = ReturnType<typeof cityWindowsOf>;
