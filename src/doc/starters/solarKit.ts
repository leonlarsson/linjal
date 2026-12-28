import { TAU, type TVec } from "#/lib/math";

import { easeAlongCurve } from "../animation/easing";
import { combineShapes } from "../geometry/boolean";
import { freshTopologyOf } from "../geometry/topology";
import { WIDTH_PROFILES } from "../geometry/widthProfile";
import { newId } from "../ids";
import { makeEdge, makePoint, newShape } from "../makers";
import { type TKeyframe, type TTrack } from "../schema/animation";
import { type TPaint, type TStrokePaint } from "../schema/paint";
import { type TShape } from "../schema/shape";

/**
 * What the Solar System is drawn with: orbits seen at a slant, the keyframes that carry a
 * group around one, and a few looks (light on a ball, a gradient placed by hand, a ring's
 * near and far halves).
 */

export const WIDTH = 1920;
export const HEIGHT = 1080;
/** One loop, in which the outermost planet goes around once. */
export const LOOP = 90;
/** The sun's middle. */
export const CX = 960;
export const CY = 540;
/** The orbits are seen from above at a slant: this much of their depth is their height on the page. */
export const TILT = 0.44;
/** A quarter circle's handle length, as a share of its radius. */
export const QUARTER = 0.5523;

/** To two decimals, and never the negative zero a file would bring back as zero. */
export const tidy = (value: number) => Math.round(value * 100) / 100 + 0;

export const profile = (id: string) => WIDTH_PROFILES.find((each) => each.id === id)?.stops ?? [];

/** A gradient along a line placed by hand: from one spot of the shape's box to another. */
export const along = (from: TVec, to: TVec, ...colors: string[]): TStrokePaint & TPaint => ({
	kind: "linear",
	stops: colors.map((color, i) => ({ offset: i / (colors.length - 1), color })),
	gradientAngle: 0,
	gradientLine: [from, to],
	span: "shape",
});

/** Light from one side of a ball. */
export const ball = (...colors: string[]): TPaint => ({
	kind: "radial",
	stops: colors.map((color, i) => ({ offset: i / (colors.length - 1), color })),
	gradientCenter: [0.36, 0.3],
	gradientRadius: 0.8,
	span: "shape",
});

/** Light that fades out from the middle of a shape. */
export const fading = (...colors: string[]): TPaint => ({
	kind: "radial",
	stops: colors.map((color, i) => ({ offset: i / (colors.length - 1), color })),
	gradientCenter: [0.5, 0.5],
	gradientRadius: 0.5,
	span: "shape",
});

/** Half of a ring around a planet: the far half over the top, or the near half under it. */
export const halfRing = (
	name: string,
	[cx, cy]: TVec,
	[rx, ry]: TVec,
	rotation: number,
	isNear: boolean,
	look: Partial<TShape>,
) => {
	const side = isNear ? 1 : -1;
	const left = makePoint([cx - rx, cy]);
	const middle = makePoint([cx, cy + ry * side]);
	const right = makePoint([cx + rx, cy]);

	return newShape({
		name,
		points: [left, middle, right],
		edges: [
			makeEdge(left.id, middle.id, [0, ry * QUARTER * side], [-rx * QUARTER, 0]),
			makeEdge(middle.id, right.id, [rx * QUARTER, 0], [0, ry * QUARTER * side]),
		],
		origin: [cx, cy],
		transform: { x: 0, y: 0, rotation, scaleX: 1, scaleY: 1 },
		...look,
	});
};

/** One shape's area with another's taken out of it, as Object → Subtract leaves it. */
export const cutOut = (from: TShape, cutter: TShape): TShape => {
	const result = combineShapes([from, cutter], "subtract");

	if (!result) {
		return from;
	}

	const shape = { ...from, points: result.points, edges: result.edges, surfaces: {} };
	const filled = new Set(result.filledKeys);
	shape.surfaces = Object.fromEntries(
		freshTopologyOf(shape)
			.surfaces.filter((surface) => !filled.has(surface.key))
			.map((surface) => [surface.key, null]),
	);

	return shape;
};

/**
 * An orbit: an ellipse in the plane the planets share, with the sun at one focus, seen at a
 * slant. A planet's is a circle (`stretch` 0); a comet's is long and thin.
 */
export interface IOrbit {
	/** Half its length. */
	reach: number;
	/** How far from a circle: 0 is one, towards 1 it's ever longer and thinner. */
	stretch?: number;
	/** Which way its long side points in the plane, in radians. */
	turn?: number;
}

const partsOf = ({ reach, stretch = 0, turn = 0 }: IOrbit) => {
	const depth = reach * Math.sqrt(1 - stretch * stretch);
	const cos = Math.cos(turn);
	const sin = Math.sin(turn);

	return {
		stretch,
		// Across and down the page, each a swing: so much with the cosine, so much with the sine.
		x: { cos: reach * cos, sin: -depth * sin, middle: -reach * stretch * cos },
		y: { cos: TILT * reach * sin, sin: TILT * depth * cos, middle: -TILT * reach * stretch * sin },
	};
};

/** Where something on an orbit is on the page, at an angle around it. */
export const onOrbit = (orbit: IOrbit, angle: number): TVec => {
	const { x, y } = partsOf(orbit);

	return [
		CX + x.middle + x.cos * Math.cos(angle) + x.sin * Math.sin(angle),
		CY + y.middle + y.cos * Math.cos(angle) + y.sin * Math.sin(angle),
	];
};

/** The four quarters of a turn: where a round orbit's path has its points. */
const QUARTERS = [0, 1, 2, 3].map((quarter) => (quarter * TAU) / 4);

/**
 * An orbit's path as a shape: a curve from each angle to the next and back to the first, exact
 * however the orbit lies. Four quarters by default; a stretched orbit is given the angles its
 * rider is at after equal times (`evenTimeAngles`), so the points lie closer where it's slow.
 */
export const orbitPath = (
	name: string,
	orbit: IOrbit,
	look: Partial<TShape>,
	angles: number[] = QUARTERS,
) => {
	const { x, y } = partsOf(orbit);
	const spots = angles.map((angle, i) => {
		const next = angles[(i + 1) % angles.length];
		// How far round the next point is, the short way in the direction the path runs.
		const first = angles[1] - angles[0];
		let sweep = next - angle;

		if (first > 0 && sweep <= 0) {
			sweep += TAU;
		} else if (first < 0 && sweep >= 0) {
			sweep -= TAU;
		}

		return {
			point: makePoint(onOrbit(orbit, angle)),
			// The way it's heading there, for a quarter turn's handle this is `QUARTER` long.
			heading: [
				-x.cos * Math.sin(angle) + x.sin * Math.cos(angle),
				-y.cos * Math.sin(angle) + y.sin * Math.cos(angle),
			] as TVec,
			handle: Math.abs(sweep - TAU / 4) < 1e-9 ? QUARTER : (4 / 3) * Math.tan(sweep / 4),
		};
	});

	return newShape({
		name,
		points: spots.map((spot) => spot.point),
		edges: spots.map((spot, i) => {
			const next = spots[(i + 1) % spots.length];

			return makeEdge(
				spot.point.id,
				next.point.id,
				[spot.heading[0] * spot.handle + 0, spot.heading[1] * spot.handle + 0],
				[-next.heading[0] * spot.handle + 0, -next.heading[1] * spot.handle + 0],
			);
		}),
		origin: [CX + x.middle, CY + y.middle],
		...look,
	});
};

/** When something that started at `start` is at `angle`, going around `turnCount` times a loop. */
const timeAt = (orbit: IOrbit, start: number, angle: number, turnCount: number) => {
	const stretch = orbit.stretch ?? 0;
	// It sweeps equal areas in equal times: fast near the sun, slow far from it.
	const swept = (at: number) => at - stretch * Math.sin(at);

	return ((swept(start) - swept(angle)) / (TAU * turnCount)) * LOOP;
};

/** A stretched orbit's path has its points at these: it starts nearest the sun and runs the way its rider goes. */
export const FROM_NEAREST = [0, 1, 2, 3].map((quarter) => (-quarter * TAU) / 4);

/**
 * How something rides a stretched orbit's path (four points a quarter turn apart, from nearest
 * the sun, the way it goes, and paced by those points) so that it hurries past the sun as an
 * orbit that shape has it: the ease of one lap, as the curve that comes nearest to it, and
 * where in the lap it is when it's at `start`.
 */
export const paceOnOrbit = (orbit: IOrbit, start: number) => {
	const stretch = orbit.stretch ?? 0;
	const SAMPLES = 48;
	// How much of a turn it has gone by each of a lap's moments, from nearest the sun.
	let angle = 0;
	const wanted = Array.from({ length: SAMPLES + 1 }, (_, i) => {
		const swept = (TAU * i) / SAMPLES;

		for (let step = 0; step < 16; step++) {
			angle -= (angle - stretch * Math.sin(angle) - swept) / (1 - stretch * Math.cos(angle));
		}

		return angle / TAU;
	});
	const missOf = (curve: [number, number, number, number]) =>
		wanted.reduce((sum, share, i) => sum + (easeAlongCurve(curve, i / SAMPLES) - share) ** 2, 0);
	// The nearest of a coarse spread of curves to begin from.
	let curve: [number, number, number, number] = [0.2, 0.5, 0.8, 0.5];
	let miss = missOf(curve);
	const SPREAD = [0.02, 0.15, 0.3, 0.45, 0.55, 0.7, 0.85, 0.98];

	for (const x1 of SPREAD) {
		for (const y1 of SPREAD) {
			for (const x2 of SPREAD) {
				for (const y2 of SPREAD) {
					const tried: [number, number, number, number] = [x1, y1, x2, y2];
					const triedMiss = missOf(tried);

					if (triedMiss < miss) {
						curve = tried;
						miss = triedMiss;
					}
				}
			}
		}
	}

	// Then each handle nudged in turn, by less and less, for as long as that brings it nearer.
	for (let nudge = 0.1; nudge > 0.0005; nudge /= 2) {
		let isNearer = true;

		while (isNearer) {
			isNearer = false;

			for (let part = 0; part < 4; part++) {
				for (const by of [nudge, -nudge]) {
					const tried: [number, number, number, number] = [...curve];
					tried[part] = Math.min(Math.max(tried[part] + by, 0), 1);
					const triedMiss = missOf(tried);

					if (triedMiss < miss - 1e-12) {
						curve = tried;
						miss = triedMiss;
						isNearer = true;
					}
				}
			}
		}
	}

	// The time since it was nearest the sun, as a share of a turn, when it's at `start`.
	const since = -(start - stretch * Math.sin(start)) / TAU;

	return {
		easeCurve: curve.map((part) => Math.round(part * 1e4) / 1e4) as typeof curve,
		startShare: since - Math.floor(since),
	};
};

/**
 * The angles something on an orbit is at after equal times, `count` of them in one turn from
 * `start`: fast near the sun, so further apart there. A path with its points at these carries
 * a rider paced by its points at the speed an orbit that shape has.
 */
export const evenTimeAngles = (orbit: IOrbit, start: number, count: number) => {
	const stretch = orbit.stretch ?? 0;
	const swept = (at: number) => at - stretch * Math.sin(at);
	let angle = start;

	return Array.from({ length: count }, (_, i) => {
		const wanted = swept(start) - (TAU * i) / count;

		// Newton's way to the angle that has swept that much.
		for (let step = 0; step < 12; step++) {
			angle -= (swept(angle) - wanted) / (1 - stretch * Math.cos(angle));
		}

		return angle;
	});
};

/** The angles keyframes are set at, from the start to the end of the loop, `count` to a turn. */
const anglesOf = (start: number, turnCount: number, count: number, from = 0) => {
	const end = start - TAU * turnCount;
	const step = TAU / count;
	const angles = [start];

	// On a grid that starts at `from`, so a swing's turning points can be among them.
	for (let k = Math.floor((start - from) / step); from + k * step > end + 1e-6; k--) {
		const angle = from + k * step;

		if (angle < start - 1e-6) {
			angles.push(angle);
		}
	}

	angles.push(end);

	return angles;
};

/**
 * Keyframes that keep a shape turned from the sun as it goes around (a planet's night side),
 * or turned to trail behind it (a comet's tail).
 */
export const turnedFromSun = (
	shape: TShape,
	orbit: IOrbit,
	start: number,
	turnCount: number,
	keysPerTurn = 16,
	/** Turned to trail behind where it's going instead: a tail left along the path. */
	trailsBehind = false,
) => {
	const angles = anglesOf(start, turnCount, keysPerTurn, start);
	const step = (angles[1] - angles[0] > 0 ? 1 : -1) * 0.002;
	let last = 0;
	const keys: TKeyframe[] = angles.map((angle, i) => {
		const [x, y] = onOrbit(orbit, angle);
		const [nextX, nextY] = onOrbit(orbit, angle + step);
		let degrees =
			((trailsBehind ? Math.atan2(y - nextY, x - nextX) : Math.atan2(y - CY, x - CX)) * 360) / TAU;

		// Never a jump of a whole turn from one keyframe to the next.
		if (i > 0) {
			degrees += 360 * Math.round((last - degrees) / 360);
		}

		last = degrees;

		return {
			id: newId(),
			time:
				i === angles.length - 1 ? LOOP : Math.max(timeAt(orbit, start, angle, turnCount), 0) + 0,
			value: tidy(degrees),
			ease: "linear",
		};
	});
	shape.transform = { ...shape.transform, rotation: keys[0].value as number };

	return {
		track: { id: newId(), shapeId: shape.id, property: "transform.rotation", keys } as TTrack,
		angles,
	};
};

/** How far from the sun something on an orbit is, in the plane, at an angle. */
export const distanceAt = (orbit: IOrbit, angle: number) =>
	orbit.reach * (1 - (orbit.stretch ?? 0) * Math.cos(angle));

/** The time of each of `angles` on an orbit: for tracks that follow one beside `turnedFromSun`. */
export const timesOf = (orbit: IOrbit, start: number, turnCount: number, angles: number[]) =>
	angles.map((angle, i) =>
		i === angles.length - 1 ? LOOP : Math.max(timeAt(orbit, start, angle, turnCount), 0) + 0,
	);
