/**
 * How finely a marbled sheet can be drawn while it plays, going by how fast the graphics card has been.
 * It's as fine as there's time for, and finer again as soon as there's more.
 */

/** `fineness` is the share of the pixels each way, `looks` how many places in each are looked at. */
export interface IInkLevel {
	fineness: number;
	looks: number;
}

const LEVELS: IInkLevel[] = [
	{ fineness: 0.5, looks: 1 },
	{ fineness: 0.7, looks: 1 },
	{ fineness: 1, looks: 1 },
	{ fineness: 1, looks: 2 },
	{ fineness: 1, looks: 4 },
];
const FIRST_LEVEL = 2;

/** What a frame may take, in ms, so that there's room for the rest at 120 a second. */
const FRAME_TIME = 6;
/** It gets finer only where that leaves so much to spare, or it'd go back and forth. */
const TO_SPARE = 0.75;
/** It goes by the middle one of so many frames, so one that's late changes nothing. */
const FRAMES_KNOWN = 9;
/** So many frames in a row have to have time to spare before it gets finer. */
const QUICK_FRAMES = 12;

const costOf = ({ fineness, looks }: IInkLevel) => fineness ** 2 * looks;

export const newInkPace = () => {
	let level = FIRST_LEVEL;
	/** How many ms the last sheets would've taken with one look at every pixel. */
	let known: number[] = [];
	let quick = 0;

	return {
		levelNow: () => LEVELS[level],

		/** Takes how long a sheet took, in ms, and the level that it was drawn at. */
		add: (took: number, drawnAt: IInkLevel) => {
			known = [...known.slice(1 - FRAMES_KNOWN), took / costOf(drawnAt)];
			const whole = [...known].sort((one, other) => one - other)[Math.floor(known.length / 2)];
			const timeAt = (at: number) =>
				at < LEVELS.length ? whole * costOf(LEVELS[at]) : Number.POSITIVE_INFINITY;

			if (known.length < FRAMES_KNOWN) {
				return;
			}

			while (level > 0 && timeAt(level) > FRAME_TIME) {
				level -= 1;
				quick = 0;
			}

			quick = timeAt(level + 1) < FRAME_TIME * TO_SPARE ? quick + 1 : 0;

			if (quick >= QUICK_FRAMES) {
				level += 1;
				quick = 0;
			}
		},

		/** Where a browser doesn't tell how long a sheet took, only that the card is behind. */
		fallBehind: () => {
			level = Math.max(level - 1, 0);
		},

		startOver: () => {
			level = FIRST_LEVEL;
			known = [];
			quick = 0;
		},
	};
};
