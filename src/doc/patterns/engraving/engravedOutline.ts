import { type IForm } from "./engravedForm";
import { nearIn } from "./engravedJoined";
import { HAIR } from "./engravingLines";
import { SURELY, type THides } from "./inkedLines";

/** From how far off nothing draws in before an edge, in the `about` px it's asked for. */
const UNTOUCHED = 2.5;

/**
 * What one form has in front of a place, or how far its edge is, up to `about` px off.
 * By how much a place is hidden nobody asks, so the first ball that hides it is enough.
 * Nor how far off its edge is once that's more than any line thins over (`thins` in `IStops`).
 */
const coverOf = ({ balls: given, reach, mouth }: IForm, about: number) => {
	// Those that come nearest to whoever looks first, so once one's behind a place all after it are.
	const balls = Float64Array.from(
		Array.from({ length: given.length / 4 }, (_, i) => given.subarray(i * 4, i * 4 + 4))
			.sort((a, b) => b[2] + b[3] - (a[2] + a[3]))
			.flatMap((ball) => [...ball]),
	);
	const minX = reach.minX - about;
	const minY = reach.minY - about;
	const maxX = reach.maxX + about;
	const maxY = reach.maxY + about;
	const { starts, list, squareAt } = nearIn(balls, { minX, minY, maxX, maxY }, 0, about);
	/** The balls cut into by the open end, whose own edge isn't the form's. */
	const byMouth = new Uint8Array(balls.length);

	for (let i = 0; mouth && i < balls.length; i += 4) {
		const [x, y, z] = mouth.at;
		const far = Math.hypot(balls[i] - x, balls[i + 1] - y, balls[i + 2] - z);
		byMouth[i] = far < mouth.radius * 1.3 ? 1 : 0;
	}

	/** `slack` is how much nearer a ball has to be to count as in front, in its own thickness. */
	return (x: number, y: number, depth: number, slack: number) => {
		if (x < minX || x > maxX || y < minY || y > maxY) {
			return -1e6;
		}

		let most = -UNTOUCHED * about;
		const square = squareAt(x, y);
		const end = starts[square + 1];

		for (let near = starts[square]; near < end; near++) {
			const i = list[near];
			const r = balls[i + 3];
			const z = balls[i + 2];

			if (z + r <= depth - HAIR) {
				break;
			}

			const dx = x - balls[i];
			const dy = y - balls[i + 1];
			const far = dx * dx + dy * dy;

			// Farther from this one's edge than from another's, and outside both.
			if (far > (r - most) * (r - most) * (1 + SURELY)) {
				continue;
			}

			const left = r * r - dx * dx - dy * dy;

			// An outline lies right on the edge of what it's the outline of, which isn't before it.
			if (left <= HAIR) {
				// Beside it, and behind where it turns out of sight.
				if (z > depth + r * (slack + 0.1) && byMouth[i] === 0) {
					most = Math.max(most, r - Math.sqrt(far));
				}

				continue;
			}

			const inside = r - Math.sqrt(far);
			let front = z + Math.sqrt(left);

			if (mouth) {
				const { at, facing, radius } = mouth;
				const past =
					(x - at[0]) * facing[0] + (y - at[1]) * facing[1] + (front - at[2]) * facing[2];

				if (past > 0 && byMouth[i] !== 0) {
					if (facing[2] < 0.02) {
						continue;
					}

					front = at[2] - ((x - at[0]) * facing[0] + (y - at[1]) * facing[1]) / facing[2];

					// The cut's own edge isn't under it.
					if (Math.hypot(x - at[0], y - at[1], front - at[2]) > radius - HAIR) {
						continue;
					}
				}
			}

			most = Math.max(most, Math.min(front - depth - Math.max(r * slack, 0.05), inside));

			if (most > 0) {
				return most;
			}
		}

		return most;
	};
};

/** How much nearer a turn of a form has to be to hide what's on it, and to hide its outline. */
const SLACK = 0.02;

const OUTLINE_SLACK = 0.5;

/**
 * Everything that stands in front of a place, of all the forms there are, but for one if given.
 * Of `outlined`, whose outline it's asked for, only what's clearly another turn of it.
 */
export const hidesOf = (forms: IForm[], about: number) => {
	const covers = forms.map((form) => coverOf(form, about));

	return (but: IForm | null = null, outlined: IForm | null = null): THides =>
		(x, y, depth) => {
			let most = -1e6;

			for (let i = 0; i < covers.length && most <= 0; i++) {
				if (forms[i] !== but) {
					const slack = forms[i] === outlined ? OUTLINE_SLACK : SLACK;
					most = Math.max(most, covers[i](x, y, depth, slack));
				}
			}

			return most;
		};
};
