/**
 * The farthest place from `from` to `last` that `fits`, looked for in steps that double and then halve.
 * The first `known` places on are taken to fit.
 */
export const farthestFit = (
	from: number,
	last: number,
	fits: (to: number) => boolean,
	known = 0,
) => {
	let good = Math.min(from + known, last);
	let step = known + 1;
	let bad = last + 1;

	while (good < last) {
		const next = Math.min(from + step, last);

		if (!fits(next)) {
			bad = next;
			break;
		}

		good = next;
		step *= 2;
	}

	while (bad - good > 1) {
		const middle = (good + bad) >> 1;

		if (fits(middle)) {
			good = middle;
		} else {
			bad = middle;
		}
	}

	return good;
};
