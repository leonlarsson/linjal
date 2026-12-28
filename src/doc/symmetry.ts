import {
	angleOf,
	applyMatrix,
	applyToDirection,
	distance,
	dot,
	invert,
	mod,
	multiply,
	normalize,
	radToDeg,
	sub,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { matrixOfShape, symmetryMatrices } from "./display/posed";
import { type TSymmetry } from "./schema/shape";

/**
 * A symmetry as it lies on the page: where its center is, which way its lines run and where
 * each copy goes. It's what a line is drawn against while it repeats (`editor/commands/symmetry.ts`),
 * worked out by the same matrices the shape is then drawn with.
 */
export interface ISymmetryFrame {
	symmetry: TSymmetry;
	center: TVec;
	/** How far a shape is turned for its copies to lie as these do, in degrees. */
	rotation: number;
	/** From where something is drawn to where each copy of it shows, itself (the identity) first. */
	copies: TMatrix[];
	/** Which way each mirror line runs, through the center and on to both sides of it. */
	mirrors: TVec[];
	/** The rays between which a turned copy repeats, out from the center: none where it mirrors. */
	rays: TVec[];
}

/**
 * How far to turn a kaleidoscope so one of its mirror lines stands upright, in degrees. With
 * 4, 8, 12 … copies they'd lie to either side of that, and what's drawn would stand askew.
 */
export const uprightTurnOf = ({ kind, copyCount, isMirrored }: TSymmetry) =>
	kind === "radial" && isMirrored && copyCount % 4 === 0 ? 180 / copyCount : 0;

/**
 * How far a shape with a symmetry turns before it looks as it did, as a share of a whole turn.
 * A spin by any whole number of these loops without a jump, so a loop needn't be a whole turn.
 */
export const turnStepOf = ({ kind, copyCount, isMirrored }: TSymmetry) => {
	if (kind === "radial") {
		return isMirrored ? 2 / copyCount : 1 / copyCount;
	}

	return kind === "mirrorBoth" ? 1 / 2 : 1;
};

/** Which way the mirror lines of a symmetry run, in the shape's own space. */
const mirrorsOf = ({ kind, copyCount, isMirrored }: TSymmetry): TVec[] => {
	switch (kind) {
		case "none":
			return [];
		case "mirrorX":
			return [[0, 1]];
		case "mirrorY":
			return [[1, 0]];
		case "mirrorBoth":
			return [
				[0, 1],
				[1, 0],
			];
		case "radial": {
			const lines: TVec[] = [];

			for (let i = 1; isMirrored && i < copyCount; i += 2) {
				const angle = (i * Math.PI) / copyCount;
				lines.push([Math.cos(angle), Math.sin(angle)]);
			}

			return lines;
		}
	}
};

/** The frame of a shape's symmetry, given where the shape is on the page (`matrix`). */
export const symmetryFrameOf = (
	symmetry: TSymmetry,
	origin: TVec,
	matrix: TMatrix,
): ISymmetryFrame => {
	const back = invert(matrix);
	const onPage = (direction: TVec) => normalize(applyToDirection(matrix, direction));
	const count = symmetry.kind === "radial" && !symmetry.isMirrored ? symmetry.copyCount : 0;

	return {
		symmetry,
		center: applyMatrix(matrix, origin),
		rotation: radToDeg(angleOf(applyToDirection(matrix, [1, 0]))),
		copies: symmetryMatrices({ symmetry, origin }).map((copy) =>
			multiply(matrix, multiply(copy, back)),
		),
		mirrors: mirrorsOf(symmetry).map(onPage),
		rays: Array.from({ length: count }, (_, i) => {
			const angle = (i / count) * Math.PI * 2;

			return onPage([Math.sin(angle), -Math.cos(angle)]);
		}),
	};
};

/** The frame of a symmetry set down at a center, upright but for `turn` degrees. */
export const symmetryFrameAt = (symmetry: TSymmetry, center: TVec, turn = 0): ISymmetryFrame => {
	const rotation = uprightTurnOf(symmetry) + turn;
	const transform = { x: 0, y: 0, rotation, scaleX: 1, scaleY: 1 };

	return {
		...symmetryFrameOf(symmetry, center, matrixOfShape({ transform, origin: center })),
		center,
		rotation,
	};
};

/** The turn that `symmetryFrameAt()` needs to lie as a frame found on a shape does, in degrees. */
export const turnOfFrame = ({ symmetry, rotation }: ISymmetryFrame) => {
	const step = turnStepOf(symmetry) * 360;
	const turn = mod(rotation - uprightTurnOf(symmetry), step);
	// Whichever way is the shorter; a hair either side of none is none.
	const least = turn > step / 2 ? turn - step : turn;

	return Math.abs(least) < 1e-6 ? 0 : least;
};

/** Somewhere a line meets its own copies. */
export interface ISymmetrySpot {
	at: TVec;
	/**
	 * What's there: the center, where all copies meet; a mirror line, where a line meets its
	 * mirror image; or a copy of the line's own start, where it closes a ring with its copies.
	 */
	kind: "center" | "mirror" | "start";
	/** From the drawn line to the copy it meets there; none at the center. */
	copy: TMatrix | null;
}

const isFlipped = (matrix: TMatrix) => matrix[0] * matrix[3] - matrix[1] * matrix[2] < 0;

/** Where a line would meet its copies within `reach` of a place, if anywhere. */
export const symmetrySpotNear = (
	frame: ISymmetryFrame,
	at: TVec,
	reach: number,
	/** Where the line began, to close a ring with its copies. */
	start: TVec | null = null,
): ISymmetrySpot | null => {
	const { center, copies, mirrors, symmetry } = frame;
	// With one mirror line, everywhere along it is alike: nothing stands out at the middle.
	const hasCenter = symmetry.kind === "radial" || symmetry.kind === "mirrorBoth";

	if (hasCenter && distance(center, at) <= reach) {
		return { at: center, kind: "center", copy: null };
	}

	const nearestOf = (spots: ISymmetrySpot[]) => {
		let nearest: ISymmetrySpot | null = null;
		let least = reach;

		for (const spot of spots) {
			const away = distance(spot.at, at);

			if (away <= least) {
				nearest = spot;
				least = away;
			}
		}

		return nearest;
	};
	// A copy of the start is somewhere in particular: it wins over a line it may lie near.
	const onStart = start
		? nearestOf(
				copies.slice(1).map((copy) => ({ at: applyMatrix(copy, start), kind: "start", copy })),
			)
		: null;

	if (onStart) {
		return onStart;
	}

	return nearestOf(
		mirrors.map((mirror) => {
			const along = dot(sub(at, center), mirror);
			const ahead: TVec = [center[0] + mirror[0], center[1] + mirror[1]];

			return {
				at: [center[0] + mirror[0] * along, center[1] + mirror[1] * along],
				kind: "mirror",
				// The copy that leaves this line where it is: the one mirrored across it.
				copy:
					copies.find(
						(copy) => isFlipped(copy) && distance(applyMatrix(copy, ahead), ahead) < 1e-6,
					) ?? null,
			};
		}),
	);
};
