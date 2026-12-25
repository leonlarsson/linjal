export type TSide = readonly [ax: number, ay: number, bx: number, by: number];

/** The sides round a set of pixels, those in a row as one. */
export const sidesRound = (spots: readonly (readonly [number, number])[]): TSide[] => {
	const held = new Set(spots.map(([x, y]) => `${x},${y}`));
	const sides: TSide[] = [];
	const has = (x: number, y: number) => held.has(`${x},${y}`);
	for (const [x, y] of spots) {
		for (const by of [0, 1]) {
			// One runs on from the pixel before unless that one has none there.
			const isOpen = (u: number, v: number, p: number, q: number) =>
				has(u, v) && !has(u + p, v + q);
			const out = by ? 1 : -1;
			if (isOpen(x, y, 0, out) && !isOpen(x - 1, y, 0, out)) {
				let end = x + 1;
				while (isOpen(end, y, 0, out)) {
					end++;
				}
				sides.push([x, y + by, end, y + by]);
			}
			if (isOpen(x, y, out, 0) && !isOpen(x, y - 1, out, 0)) {
				let end = y + 1;
				while (isOpen(x, end, out, 0)) {
					end++;
				}
				sides.push([x + by, y, x + by, end]);
			}
		}
	}
	return sides;
};
