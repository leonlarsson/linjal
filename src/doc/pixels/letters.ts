/**
 * Letters made of pixels, for text in a pixel picture: drawn here, one pixel thick, so each is as
 * sharp at any whole size. A letter with a mark over it is the plain one and the mark.
 */

export type TLetterFace = "tall" | "small";

type TSpot = [number, number];

/** Text in hand, to be put down in a picture. */
export interface ILettersInHand {
	text: string;
	face: TLetterFace;
	/** How many pixels a side each pixel of a letter is. */
	size: number;
}

export const LETTERS: ILettersInHand = { text: "Hello", face: "tall", size: 1 };

/** Rows of letters side by side, a space between two, from the top of a capital down. */
const TALL_SHEETS: [string, string][] = [
	[
		"ABCDEFGHI",
		`
.###. ####. .###. ####. ##### ##### .###. #...# ###
#...# #...# #...# #...# #.... #.... #...# #...# .#.
#...# #...# #.... #...# #.... #.... #.... #...# .#.
##### ####. #.... #...# ####. ####. #.### ##### .#.
#...# #...# #.... #...# #.... #.... #...# #...# .#.
#...# #...# #...# #...# #.... #.... #...# #...# .#.
#...# ####. .###. ####. ##### #.... .###. #...# ###`,
	],
	[
		"JKLMNOPQR",
		`
..### #...# #.... #...# #...# .###. ####. .###. ####.
....# #..#. #.... ##.## ##..# #...# #...# #...# #...#
....# #.#.. #.... #.#.# #.#.# #...# #...# #...# #...#
....# ##... #.... #.#.# #.#.# #...# ####. #...# ####.
....# #.#.. #.... #...# #..## #...# #.... #.#.# #.#..
#...# #..#. #.... #...# #...# #...# #.... #..#. #..#.
.###. #...# ##### #...# #...# .###. #.... .##.# #...#`,
	],
	[
		"STUVWXYZ",
		`
.#### ##### #...# #...# #...# #...# #...# #####
#.... ..#.. #...# #...# #...# #...# #...# ....#
#.... ..#.. #...# #...# #...# .#.#. .#.#. ...#.
.###. ..#.. #...# #...# #.#.# ..#.. ..#.. ..#..
....# ..#.. #...# #...# #.#.# .#.#. ..#.. .#...
....# ..#.. #...# .#.#. ##.## #...# ..#.. #....
####. ..#.. .###. ..#.. #...# #...# ..#.. #####`,
	],
	[
		"abcdefghi",
		`
..... #.... ..... ....# ..... ..## ..... #.... #
..... #.... ..... ....# ..... .#.. ..... #.... .
.###. #.##. .###. .##.# .###. #### .#### #.##. #
....# ##..# #.... #..## #...# .#.. #...# ##..# #
.#### #...# #.... #...# ##### .#.. #...# #...# #
#...# #...# #...# #...# #.... .#.. .#### #...# #
.#### ####. .###. .#### .###. .#.. ....# #...# #
..... ..... ..... ..... ..... .... #...# ..... .
..... ..... ..... ..... ..... .... .###. ..... .`,
	],
	[
		"jklmnopqr",
		`
...# #... #. ..... ..... ..... ..... ..... ....
.... #... #. ..... ..... ..... ..... ..... ....
...# #..# #. ##.#. #.##. .###. #.##. .##.# #.##
...# #.#. #. #.#.# ##..# #...# ##..# #..## ##..
...# ##.. #. #.#.# #...# #...# #...# #...# #...
...# #.#. #. #.#.# #...# #...# ####. .#### #...
...# #..# .# #.#.# #...# .###. #.... ....# #...
#..# .... .. ..... ..... ..... #.... ....# ....
.##. .... .. ..... ..... ..... #.... ....# ....`,
	],
	[
		"stuvwxyz",
		`
..... .#.. ..... ..... ..... ..... ..... .....
..... .#.. ..... ..... ..... ..... ..... .....
.#### #### #...# #...# #...# #...# #...# #####
#.... .#.. #...# #...# #...# .#.#. #...# ...#.
.###. .#.. #...# #...# #.#.# ..#.. #...# ..#..
....# .#.. #..## .#.#. #.#.# .#.#. .#### .#...
####. ..## .##.# ..#.. .#.#. #...# ....# #####
..... .... ..... ..... ..... ..... #...# .....
..... .... ..... ..... ..... ..... .###. .....`,
	],
	[
		"0123456789",
		`
.###. .#. .###. ##### ...#. ##### ..##. ##### .###. .###.
#...# ##. #...# ...#. ..##. #.... .#... ....# #...# #...#
#..## .#. ....# ..#.. .#.#. ####. #.... ...#. #...# #...#
#.#.# .#. ...#. ...#. #..#. ....# ####. ..#.. .###. .####
##..# .#. ..#.. ....# ##### ....# #...# .#... #...# ....#
#...# .#. .#... #...# ...#. #...# #...# .#... #...# ...#.
.###. ### ##### .###. ...#. .###. .###. .#... .###. .##..`,
	],
	[
		".,:;!?'\"-_+=*/\\",
		`
. .. . .. # .###. # #.# ... ..... ..... ... ..... ....# #....
. .. . .. # #...# # #.# ... ..... ..#.. ... #.#.# ...#. #....
. .. # .# # ....# . ... ... ..... ..#.. ### .###. ...#. .#...
. .. . .. # ...#. . ... ### ..... ##### ... #.#.# ..#.. ..#..
. .. . .. # ..#.. . ... ... ..... ..#.. ### ..... .#... ...#.
. .. . .. . ..... . ... ... ..... ..#.. ... ..... .#... ....#
# .# # .# # ..#.. . ... ... ##### ..... ... ..... #.... ....#
. #. . #. . ..... . ... ... ..... ..... ... ..... ..... .....`,
	],
	[
		"()[]<>#%&@$",
		`
.# #. ## ## ...# #... .#.#. ##..# .##.. .###. ..#..
#. .# #. .# ..#. .#.. .#.#. ##..# #..#. #...# .####
#. .# #. .# .#.. ..#. ##### ...#. #.#.. #.### #.#..
#. .# #. .# #... ...# .#.#. ..#.. .#... #.#.# .###.
#. .# #. .# .#.. ..#. ##### .#... #.#.# #.### ..#.#
#. .# #. .# ..#. .#.. .#.#. #..## #..#. #.... ####.
.# #. ## ## ...# #... .#.#. #..## .##.# .###. ..#..`,
	],
];

const SMALL_SHEETS: [string, string][] = [
	[
		"ABCDEFGHIJKLM",
		`
.#. ##. .## ##. ### ### .## #.# ### ..# #.# #.. #...#
#.# #.# #.. #.# #.. #.. #.. #.# .#. ..# #.# #.. ##.##
### ##. #.. #.# ##. ##. #.# ### .#. ..# ##. #.. #.#.#
#.# #.# #.. #.# #.. #.. #.# #.# .#. #.# #.# #.. #...#
#.# ##. .## ##. ### #.. .## #.# ### .#. #.# ### #...#`,
	],
	[
		"NOPQRSTUVWXYZ",
		`
#..# .#. ##. .#. ##. .## ### #.# #.# #...# #.# #.# ###
##.# #.# #.# #.# #.# #.. .#. #.# #.# #...# #.# #.# ..#
#.## #.# ##. #.# ##. .#. .#. #.# #.# #.#.# .#. .#. .#.
#..# #.# #.. .#. #.# ..# .#. #.# #.# ##.## #.# .#. #..
#..# .#. #.. ..# #.# ##. .#. ### .#. #...# #.# .#. ###`,
	],
	[
		"0123456789",
		`
### .#. ##. ##. #.# ### .## ### ### ###
#.# ##. ..# ..# #.# #.. #.. ..# #.# #.#
#.# .#. .#. .#. ### ##. ### .#. ### ###
#.# .#. #.. ..# ..# ..# #.# .#. #.# ..#
### ### ### ##. ..# ##. ### .#. ### ##.`,
	],
	[
		".,:;!?'\"-_+=*/\\",
		`
. .. . .. # ##. # #.# ... ... ... ... ... ..# #..
. .. # .# # ..# # #.# ... ... .#. ### #.# ..# #..
. .. . .. # .#. . ... ### ... ### ... .#. .#. .#.
. .# # .# . ... . ... ... ... .#. ### #.# #.. ..#
# #. . #. # .#. . ... ... ### ... ... ... #.. ..#`,
	],
	[
		"()[]<>#%&$",
		`
.# #. ## ## ..# #.. #.#.# #.# .#.. .##
#. .# #. .# .#. .#. ##### ..# #.#. ##.
#. .# #. .# #.. ..# #.#.# .#. .#.. .#.
#. .# #. .# .#. .#. ##### #.. #.#. .##
.# #. ## ## ..# #.. #.#.# #.# .#.# ##.`,
	],
];

/** Marks over a letter, row by row, by the character that combines with the one before it. */
const MARKS: Record<string, string> = {
	"\u0300": "#../.#.",
	"\u0301": "..#/.#.",
	"\u0302": ".#./#.#",
	"\u0303": ".#.#/#.#.",
	"\u0308": ".../#.#",
	"\u030a": ".#./#.#/.#.",
	"\u030c": "#.#/.#.",
};

interface ILetter {
	width: number;
	/** Where it's inked, from the top left of a capital. */
	spots: TSpot[];
}

const spotsIn = (rows: readonly string[]): TSpot[] =>
	rows.flatMap((row, y) => [...row].flatMap((one, x): TSpot[] => (one === "#" ? [[x, y]] : [])));

const lettersOf = (sheets: [string, string][]) => {
	const letters = new Map<string, ILetter>();
	for (const [names, sheet] of sheets) {
		const rows = sheet
			.trim()
			.split("\n")
			.map((row) => row.trim().split(" "));
		[...names].forEach((name, i) => {
			letters.set(name, { width: rows[0][i].length, spots: spotsIn(rows.map((row) => row[i])) });
		});
	}
	return letters;
};

const FACES: Record<
	TLetterFace,
	{ letters: Map<string, ILetter>; space: number; line: number; hasLowerCase: boolean }
> = {
	tall: { letters: lettersOf(TALL_SHEETS), space: 3, line: 11, hasLowerCase: true },
	small: { letters: lettersOf(SMALL_SHEETS), space: 2, line: 8, hasLowerCase: false },
};

/** The letters a face has, for whoever checks it. */
export const lettersIn = (face: TLetterFace) => FACES[face].letters;

/**
 * Where a text is inked, from the top left of its first line, each pixel of a letter `size` pixels
 * a side. A character there's no letter for is an empty box, so it's seen to be missing.
 */
export const spotsOfText = (text: string, face: TLetterFace, size = 1): TSpot[] => {
	const { letters, space, line, hasLowerCase } = FACES[face];
	const spots: TSpot[] = [];
	const missing: ILetter = { width: 3, spots: spotsIn(["###", "#.#", "#.#", "#.#", "###"]) };
	const put = (x: number, y: number) => {
		for (let v = 0; v < size; v++) {
			for (let u = 0; u < size; u++) {
				spots.push([x * size + u, y * size + v]);
			}
		}
	};
	text.split("\n").forEach((row, index) => {
		let left = 0;
		let last: ILetter | null = null;
		for (const one of (hasLowerCase ? row : row.toUpperCase()).normalize("NFD")) {
			const mark = MARKS[one];
			if (mark && last) {
				const top = Math.min(...last.spots.map(([, y]) => y));
				const rows = mark.split("/");
				const at = left - 1 - last.width + Math.floor((last.width - rows[0].length + 1) / 2);
				for (const [x, y] of spotsIn(rows)) {
					put(at + x, index * line + top - 1 - rows.length + y);
				}
				continue;
			}
			if (one === " ") {
				left += space + 1;
				last = null;
				continue;
			}
			last = letters.get(one) ?? missing;
			for (const [x, y] of last.spots) {
				put(left + x, index * line + y);
			}
			left += last.width + 1;
		}
	});
	return spots;
};
