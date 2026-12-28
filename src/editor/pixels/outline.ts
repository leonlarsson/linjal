export type TSide = readonly [ax: number, ay: number, bx: number, by: number];

/** The sides round the pixels of a grid that `isThere` says are there, those in a row as one. */
export const sidesOfGrid = (
	width: number,
	height: number,
	isThere: (place: number) => boolean,
): TSide[] => {
	const sides: TSide[] = [];
	/** Goes along every line between two rows, or two columns, for where one side of it is there and the other isn't. */
	const walk = (
		lines: number,
		along: number,
		[lineBy, alongBy]: readonly [number, number],
		sideOf: (line: number, from: number, to: number) => TSide,
	) => {
		for (let line = 0; line <= lines; line++) {
			let from = 0;
			let had = 0;

			for (let i = 0; i <= along; i++) {
				const place = line * lineBy + i * alongBy;
				const after = i < along && line < lines && isThere(place) ? 1 : 0;
				const before = i < along && line > 0 && isThere(place - lineBy) ? 1 : 0;
				const side = after - before;

				if (side !== had) {
					if (had !== 0) {
						sides.push(sideOf(line, from, i));
					}

					from = i;
					had = side;
				}
			}
		}
	};
	walk(height, width, [width, 1], (y, from, to) => [from, y, to, y]);
	walk(width, height, [1, width], (x, from, to) => [x, from, x, to]);

	return sides;
};

/** The sides round a set of pixels, those in a row as one. */
export const sidesRound = (spots: readonly (readonly [number, number])[]): TSide[] => {
	let [left, top, right, bottom] = [0, 0, 0, 0];

	for (const [x, y] of spots) {
		left = Math.min(left, x);
		top = Math.min(top, y);
		right = Math.max(right, x + 1);
		bottom = Math.max(bottom, y + 1);
	}

	const width = right - left;
	const grid = new Uint8Array(width * (bottom - top));

	for (const [x, y] of spots) {
		grid[(y - top) * width + x - left] = 1;
	}

	return sidesOfGrid(width, bottom - top, (place) => grid[place] === 1).map(
		([ax, ay, bx, by]) => [ax + left, ay + top, bx + left, by + top] as const,
	);
};
