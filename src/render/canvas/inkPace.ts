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
const FIRST_LEVEL = 3;

/** What a frame may take with more than one look at a pixel, in ms: about 120 a second. */
const FRAME_TIME = 8;
/** What it may take before pixels are given up, which is seen at once: 60 a second, just about. */
const MOST_FRAME_TIME = 15;
/** It gets finer only where that leaves so much to spare, or it'd go back and forth. */
const TO_SPARE = 0.75;
/** It goes by the middle one of so many frames, so one that's late changes nothing. */
const FRAMES_KNOWN = 9;
/** So many are enough to go by at first. */
const FEWEST_KNOWN = 5;
/** So many frames in a row have to have time to spare before it gets finer. */
const QUICK_FRAMES = 12;

const timeFor = ({ looks }: IInkLevel) => (looks > 1 ? FRAME_TIME : MOST_FRAME_TIME);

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
			/** How much of the time that a level may take it would. */
			const shareAt = (at: number) => (whole * costOf(LEVELS[at])) / timeFor(LEVELS[at]);

			if (known.length < FEWEST_KNOWN) {
				return;
			}

			while (level > 0 && shareAt(level) > 1) {
				level -= 1;
				quick = 0;
			}

			quick = level + 1 < LEVELS.length && shareAt(level + 1) < TO_SPARE ? quick + 1 : 0;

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
