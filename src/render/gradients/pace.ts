interface IDrawnAs {
	/** How large the shape is drawn against the picture. */
	fineness: number;
	/** How many looks at it are averaged, which is what makes its edges smooth. */
	looks: number;
}

/** How a gradient can be drawn while it moves, from the quickest to the best. */
const WAYS: IDrawnAs[] = [
	{ fineness: 0.5, looks: 1 },
	{ fineness: 0.7, looks: 1 },
	{ fineness: 0.7, looks: 2 },
	{ fineness: 1, looks: 2 },
	{ fineness: 1, looks: 3 },
	{ fineness: 1, looks: 4 },
	{ fineness: 1, looks: 6 },
];

/** How much there is to draw of one, against a whole picture seen once. */
const costOf = ({ fineness, looks }: IDrawnAs) => fineness * fineness * looks;

/** How long a frame may take, in ms, and how long one takes that has time to spare. */
const LONG = 21;
const SHORT = 18;
/** How many frames in a row are looked at, and how many good ones it takes to try for better. */
const FRAMES = 15;
const GOOD_FRAMES = 45;
/** How long it stays away from what was too much, in ms: twice as long each time that happens. */
const FIRST_REST = 8000;

/**
 * How well a gradient is drawn while it moves: as well as this machine keeps up with.
 * It goes by the middle one of the last frames, so a few long ones change nothing.
 * `best` is the best way it's drawn, for one that shouldn't take all the machine has.
 */
export const createPace = (isSmall: boolean, best = WAYS.length - 1) => {
	let way = isSmall ? 2 : 3;
	let frames: number[] = [];
	let sinceChange = 0;
	let tooMuch = WAYS.length;
	let rest = FIRST_REST;
	let resting = 0;
	const goTo = (next: number) => {
		way = next;
		frames = [];
		sinceChange = 0;
	};

	return {
		/** How to draw it now: one made of two shapes in half as many looks, so its frames take no longer. */
		now: (shapes = 1): IDrawnAs => {
			const most = costOf(WAYS[way]) / shapes;

			return (
				WAYS.slice(0, way + 1)
					.filter((one) => costOf(one) < most * 1.05)
					.at(-1) ?? {
					fineness: Math.sqrt(most),
					looks: 1,
				}
			);
		},
		/** Is told how long each frame took, in ms. */
		took: (ms: number) => {
			// The page was away, or something else held it up.
			if (ms > 250) {
				frames = [];

				return;
			}

			frames = [...frames, ms].slice(-FRAMES);
			sinceChange++;
			resting -= ms;

			if (resting <= 0) {
				tooMuch = WAYS.length;
			}

			if (frames.length < FRAMES) {
				return;
			}

			const middle = [...frames].sort((a, b) => a - b)[Math.floor(FRAMES / 2)];

			if (middle > LONG && way > 0) {
				tooMuch = way;
				resting = rest;
				rest *= 2;
				goTo(way - 1);
			} else if (middle < SHORT && sinceChange > GOOD_FRAMES && way + 1 < tooMuch && way < best) {
				goTo(way + 1);
			}
		},
	};
};
