import { clamp, mod, TAU, type TVec } from "#/lib/math";

import { simplified } from "../shared/outlines";

/**
 * A magnet in a wind.
 * Inside is its own field, whose lines leave one pole and come back to the other.
 * The wind presses that field in on the side it comes from, and draws it out behind.
 */
export interface IMagnet {
	at: TVec;
	/** How far off its edge is on the side the wind meets. */
	reach: number;
	/** How it leans, in radians. */
	tilt: number;
	/** How far the wind draws it out, from 0 (round) up. */
	tail: number;
	/** How large the body itself is. */
	body: number;
}

/** The furthest its edge gets, next to its reach: a drawn out tail has no end. */
const FURTHEST = 9;

/** How far off its edge is, that many radians round from the side the wind meets. */
export const edgeAt = ({ reach, tail }: IMagnet, angle: number) =>
	reach * (((1 + Math.cos(angle)) / 2) ** (tail * 1.24) + FURTHEST ** -2) ** -0.5;

/**
 * Where something is about a magnet: the angle from the side the wind meets, and how far out.
 * At 1 it's on the edge.
 */
export const placeIn = (magnet: IMagnet, [x, y]: TVec) => {
	const [dx, dy] = [x - magnet.at[0], y - magnet.at[1]];
	const far = Math.sqrt(dx * dx + dy * dy);
	const angle = Math.atan2(dy, -dx);

	return { angle, far, share: far / edgeAt(magnet, angle) };
};

const spotAt = (magnet: IMagnet, angle: number, share: number): TVec => {
	const far = edgeAt(magnet, angle) * share;

	return [magnet.at[0] - Math.cos(angle) * far, magnet.at[1] + Math.sin(angle) * far];
};

/**
 * One line of its field, out to `reach` of the way to its edge at its middle.
 * Past 1 it's cut where it meets the edge, and comes back in two halves.
 */
export const fieldLine = (magnet: IMagnet, reach: number, side: 1 | -1, pieces = 200): TVec[][] => {
	const least = (magnet.body / magnet.reach) * 0.92;
	const runs: TVec[][] = [];
	let run: TVec[] = [];

	for (let i = 0; i <= pieces; i++) {
		// Closer together by the poles, where it bends most.
		const even = i / pieces;
		const round = (even - Math.sin(even * TAU) / TAU / 1.6) * Math.PI;
		const share = reach * Math.sin(round) ** 2;

		if (share < least || share > 1) {
			if (run.length > 1) {
				runs.push(run);
			}

			run = [];
			continue;
		}

		run.push(spotAt(magnet, magnet.tilt + side * round, share));
	}

	if (run.length > 1) {
		runs.push(run);
	}

	return runs.map((spots) => simplified(spots, magnet.reach * 0.0012));
};

/**
 * Its edge, from one side round the front to the other.
 * With `off`, a line that far off it at the front, which meets it again at both ends.
 */
export const edgeLine = (magnet: IMagnet, off: number, to: number, pieces = 90): TVec[] =>
	Array.from({ length: pieces + 1 }, (_, i) => {
		const along = (i / pieces) * 2 - 1;

		return spotAt(magnet, along * to * Math.PI, 1 + off * (1 - along * along));
	});

/** How high the wind is at `across`, that would be `level` off the magnet's middle were it not there. */
export const windAt = (magnet: IMagnet, across: number, level: number) => {
	const up = Math.abs(level);
	const way = level < 0 ? -1 : 1;
	const pressed = (high: number) => {
		const { share } = placeIn(magnet, [across, magnet.at[1] + high]);

		return share <= 1 ? 0 : high * (1 - 1 / (share * share));
	};
	let [low, high] = [up, up + 0.001];

	for (let i = 0; i < 40 && pressed(high) < up; i++) {
		high = up + (high - up) * 2 + magnet.reach * 0.02;
	}

	for (let i = 0; i < 22; i++) {
		const middle = (low + high) / 2;

		if (pressed(middle) < up) {
			low = middle;
		} else {
			high = middle;
		}
	}

	return way * high - level;
};

export const orbitAt = ([x, y]: TVec, [wide, high]: TVec, turn: number, share: number): TVec => {
	const angle = mod(share, 1) * TAU;
	const [across, down] = [Math.cos(angle) * wide, Math.sin(angle) * high];

	return [
		x + across * Math.cos(turn) - down * Math.sin(turn),
		y + across * Math.sin(turn) + down * Math.cos(turn),
	];
};

/** How near the front something is: 1 on it, 0 far off to either side. */
export const nearFront = (share: number, width: number) =>
	clamp(1 - Math.abs(share - 1.12) / width, 0, 1);
