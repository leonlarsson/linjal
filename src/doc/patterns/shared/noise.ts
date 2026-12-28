import { seededRandom, TAU } from "#/lib/math";

import { gridCell, type IWrap, looseGrid } from "./wrap";

const NOISE_SIDE = 256;

const noiseKept: { seed: number; values: Float64Array }[] = [];

const noiseValuesOf = (seed: number) => {
	const known = noiseKept.find((one) => one.seed === seed);

	if (known) {
		return known.values;
	}

	const random = seededRandom(seed * 92821 + 3);
	const values = new Float64Array(NOISE_SIDE * NOISE_SIDE).map(random);
	noiseKept.unshift({ seed, values });
	noiseKept.length = Math.min(noiseKept.length, 4);

	return values;
};

/** How fast each octave of a drifting noise goes round, in whole turns per turn of the drift. */
const DRIFT_PACES = [1, -1, 2, -3];

/** A smooth field of noise from a seed. */
export const noiseField = (
	seed: number,
	scale: number,
	roughness: number,
	shift = 0,
	reach = 0.25,
	wrap?: IWrap,
) => {
	const values = noiseValuesOf(seed);
	// Round and round the square, which is a whole power of two wide, so its last bits say where.
	const valueAt = (x: number, y: number) =>
		values[(y & (NOISE_SIDE - 1)) * NOISE_SIDE + (x & (NOISE_SIDE - 1))];
	const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
	const once = (x: number, y: number) => {
		const ix = Math.floor(x);
		const iy = Math.floor(y);
		const tx = smooth(x - ix);
		const ty = smooth(y - iy);
		const topLeft = valueAt(ix, iy);
		const bottomLeft = valueAt(ix, iy + 1);
		const top = topLeft + (valueAt(ix + 1, iy) - topLeft) * tx;
		const bottom = bottomLeft + (valueAt(ix + 1, iy + 1) - bottomLeft) * tx;

		return top + (bottom - top) * ty;
	};
	const gain = 0.25 + roughness * 0.35;
	const octaves = 4;
	let whole = 0;

	for (let octave = 0; octave < octaves; octave++) {
		whole += gain ** octave;
	}

	// Drifting, each octave goes round a circle of its own at a whole pace.
	// So the land changes as they part and is as it was after a whole turn.
	// None at 0.
	const drift = Array.from({ length: octaves }, (_, octave) => {
		if (shift === 0) {
			return [0, 0];
		}

		const angle = TAU * shift * DRIFT_PACES[octave] + octave * 1.9;
		const start = octave * 1.9;

		return [
			reach * (Math.cos(angle) - Math.cos(start)),
			reach * (Math.sin(angle) - Math.sin(start)),
		];
	});

	if (wrap) {
		return noiseAcross(wrap, { scale, gain, whole, drift, valueAt, smooth });
	}

	const each = drift.map(([dx, dy], octave) => ({
		fine: 2 ** octave / Math.max(scale, 1),
		share: gain ** octave,
		dx,
		dy,
	}));

	// Each octave is moved a little so their grids don't line up.
	return (x: number, y: number) => {
		let sum = 0;

		for (let octave = 0; octave < octaves; octave++) {
			const { fine, share, dx, dy } = each[octave];
			sum += once(x * fine + octave * 31.7 + dx, y * fine - octave * 17.3 + dy) * share;
		}

		return sum / whole;
	};
};

const noiseAcross = (
	wrap: IWrap,
	{
		scale,
		gain,
		whole,
		drift,
		valueAt,
		smooth,
	}: {
		scale: number;
		gain: number;
		whole: number;
		drift: number[][];
		valueAt: (x: number, y: number) => number;
		smooth: (t: number) => number;
	},
) => {
	const { tile } = wrap;
	const [width, height] = [tile.maxX - tile.minX, tile.maxY - tile.minY];
	const octaves = drift.map(([dx, dy], octave) => {
		const side = Math.max(scale, 1) / 2 ** octave;
		// At least a hill and a valley each way, however large the hills are asked for.
		const { columns, rows, cell } = looseGrid(wrap, [
			Math.min(side, width / 2),
			Math.min(side, height / 2),
		]);
		const spotAt = (column: number, row: number) => {
			const own = gridCell(wrap, columns, rows, column, row);

			return valueAt(own.column + octave * 71, own.row + octave * 37);
		};

		return (x: number, y: number) => {
			const [gx, gy] = [
				(x - tile.minX) / cell[0] + octave * 0.37 + dx,
				(y - tile.minY) / cell[1] + octave * 0.61 + dy,
			];
			const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
			const [tx, ty] = [smooth(gx - ix), smooth(gy - iy)];
			const [a, b] = [spotAt(ix, iy), spotAt(ix + 1, iy)];
			const [c, d] = [spotAt(ix, iy + 1), spotAt(ix + 1, iy + 1)];
			const top = a + (b - a) * tx;

			return top + (c + (d - c) * tx - top) * ty;
		};
	});

	return (x: number, y: number) =>
		octaves.reduce((sum, once, octave) => sum + once(x, y) * gain ** octave, 0) / whole;
};
