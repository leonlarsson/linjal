/**
 * Path data in as few letters as it takes, and the same letters for every moment of a path that
 * moves: a browser goes from one to the next only where they're made of the same pieces.
 */

import { PILL_CURVES } from "../geometry/path";

/** A number with nothing before its point when that's nothing: .5 and -.5. */
const said = (steps: number, unit: number) => {
	const text = String(steps / unit);

	return text.startsWith("0.")
		? text.slice(1)
		: text.startsWith("-0.")
			? `-${text.slice(2)}`
			: text;
};

/** Numbers one after the other, parted only where they'd otherwise run together. */
class Words {
	text = "";
	private letter = "";
	private last = "";

	write(letter: string, numbers: string[]) {
		if (letter !== this.letter) {
			this.text += letter;
			this.last = "";
		}

		for (const number of numbers) {
			const isApart =
				this.last === "" ||
				number.startsWith("-") ||
				(number.startsWith(".") && this.last.includes("."));
			this.text += isApart ? number : ` ${number}`;
			this.last = number;
		}

		// After a move, more pairs are lines.
		this.letter = letter === "m" ? "l" : letter;
	}

	close() {
		this.text += "z";
		this.letter = "";
		this.last = "";
	}

	/** An arc's two flags are a figure each, so nothing has to part them from what follows. */
	halfCircle(r: string, across: string) {
		this.write("a", [r, r, "0", `10${across}`, "0"]);
	}
}

/** Where the pen is in one moment's path, in whole steps of the smallest number written. */
interface IPen {
	row: ArrayLike<number>;
	words: Words;
	x: number;
	y: number;
	startX: number;
	startY: number;
	/** Where the last curve's second handle was, seen from where it ended. */
	backX: number;
	backY: number;
}

const newPen = (row: ArrayLike<number>): IPen => ({
	row,
	words: new Words(),
	x: 0,
	y: 0,
	startX: 0,
	startY: 0,
	backX: 0,
	backY: 0,
});

/** Marks alike, each a dot of the line's own width: a line that goes nowhere, with round ends or square. */
export const marksData = (rows: ArrayLike<number>[], decimals: number) => {
	const unit = 10 ** decimals;

	return rows.map((row) => {
		const words = new Words();
		let [x, y] = [0, 0];

		for (let i = 1; i < row.length; i += 2) {
			const toX = Math.round(row[i] * unit);
			const toY = Math.round(row[i + 1] * unit);
			words.write("m", [said(toX - x, unit), said(toY - y, unit)]);
			words.write("h", ["0"]);
			[x, y] = [toX, toY];
		}

		return words.text;
	});
};

/** One mark's outline round its middle, as steps from corner to corner. */
const MARK_WAYS: Record<string, { from: [number, number]; ways: [number, number][] }> = {
	Dsquare: {
		from: [-0.5, -0.5],
		ways: [
			[1, 0],
			[0, 1],
			[-1, 0],
		],
	},
	Ddiamond: {
		from: [0, -0.5],
		ways: [
			[0.5, 0.5],
			[-0.5, 0.5],
			[-0.5, -0.5],
		],
	},
};

const PILL = "Dpill";

/** How many times as tall as wide a pill is, by what its make says; null for other marks. */
export const tallnessOf = (make: string) =>
	make.startsWith(PILL) ? Number(make.slice(PILL.length)) || 1 : null;

const writeMarks = (pens: IPen[], make: string, unit: number) => {
	const tallness = tallnessOf(make);

	for (const pen of pens) {
		const { row, words } = pen;
		const size = row[0];
		const steps = (value: number) => Math.round(value * unit);
		const go = (letter: string, toX: number, toY: number) => {
			const [dx, dy] = [toX - pen.x, toY - pen.y];
			words.write(letter, [said(dx, unit), said(dy, unit)]);
			[pen.x, pen.y] = [toX, toY];
		};

		for (let i = 1; i < row.length; i += 2) {
			const [x, y] = [row[i], row[i + 1]];

			if (make === "Dcircle") {
				const across = steps(size);
				go("m", steps(x - size / 2), steps(y));
				words.halfCircle(said(across / 2, unit), said(across, unit));
				words.halfCircle(said(across / 2, unit), said(-across, unit));
				words.close();
			} else if (tallness !== null) {
				const [r, h] = [size / 2, (size / 2) * tallness];
				go("m", steps(x), steps(y - h));
				const [startX, startY] = [pen.x, pen.y];
				let [atX, atY] = [0, -1];

				for (const curve of PILL_CURVES) {
					const ways = curve.map((value, k) =>
						steps(k % 2 === 0 ? (value - atX) * r : (value - atY) * h),
					);
					words.write(
						"c",
						ways.map((way) => said(way, unit)),
					);
					pen.x += ways[4];
					pen.y += ways[5];
					[atX, atY] = [curve[4], curve[5]];
				}

				words.close();
				[pen.x, pen.y] = [startX, startY];
			} else if (make === "Dcross") {
				go("m", steps(x - size / 2), steps(y));
				words.write("h", [said(steps(size), unit)]);
				pen.x += steps(size);
				go("m", steps(x), steps(y - size / 2));
				words.write("v", [said(steps(size), unit)]);
				pen.y += steps(size);
			} else {
				const { from, ways } = MARK_WAYS[make];
				let at: [number, number] = [x + from[0] * size, y + from[1] * size];
				go("m", steps(at[0]), steps(at[1]));
				const [startX, startY] = [pen.x, pen.y];

				for (const way of ways) {
					at = [at[0] + way[0] * size, at[1] + way[1] * size];
					go("l", steps(at[0]), steps(at[1]));
				}

				words.close();
				[pen.x, pen.y] = [startX, startY];
			}
		}
	}
};

/** Whether a curve from one place to another is as good as the straight line between them. */
const isStraight = (
	x: number,
	y: number,
	row: ArrayLike<number>,
	at: number,
	/** How far off the line may be drawn. */
	allowed: number,
) => {
	const [dx, dy] = [row[at + 4] - x, row[at + 5] - y];
	const length = Math.hypot(dx, dy);

	for (let i = at; i < at + 4; i += 2) {
		const [hx, hy] = [row[i] - x, row[i + 1] - y];

		if (length < 1e-9) {
			if (Math.hypot(hx, hy) > allowed) {
				return false;
			}

			continue;
		}

		const along = (hx * dx + hy * dy) / length;
		const off = Math.abs(hx * dy - hy * dx) / length;

		// A curve goes three quarters of the way to its handles at most.
		if (off * 0.75 > allowed || along < -allowed || along > length + allowed) {
			return false;
		}
	}

	return true;
};

/**
 * A path of one make at several moments (`rows`), as path data written alike: `values` a browser
 * can go between, or just the one for a path that's still.
 */
export const pathData = (make: string, rows: ArrayLike<number>[], decimals: number): string[] => {
	const unit = 10 ** decimals;
	const pens = rows.map(newPen);

	if (make.startsWith("D")) {
		writeMarks(pens, make, unit);

		return pens.map((pen) => pen.words.text);
	}

	const steps = (value: number) => Math.round(value * unit);
	let at = 0;
	let isAfterCurve = false;

	for (let i = 0; i < make.length; i++) {
		let letter = make[i];

		if (
			letter === "C" &&
			pens.every((pen) => isStraight(pen.x / unit, pen.y / unit, pen.row, at, 0.5 / unit))
		) {
			// Only where it ends is left to say.
			letter = "L";
			at += 4;
		}

		if (letter === "Z") {
			for (const pen of pens) {
				pen.words.close();
				[pen.x, pen.y] = [pen.startX, pen.startY];
			}
		} else if (letter === "O") {
			for (const pen of pens) {
				const { row, words } = pen;
				const across = steps(row[at + 2] * 2);
				const [x, y] = [steps(row[at] - row[at + 2]), steps(row[at + 1])];
				words.write("m", [said(x - pen.x, unit), said(y - pen.y, unit)]);
				words.halfCircle(said(across / 2, unit), said(across, unit));
				words.halfCircle(said(across / 2, unit), said(-across, unit));
				words.close();
				[pen.x, pen.y] = [x, y];
			}

			at += 3;
		} else if (letter === "C") {
			// A curve that leaves as the last one arrived says only where it arrives itself.
			const isSmooth =
				isAfterCurve &&
				pens.every(
					(pen) =>
						Math.abs(steps(pen.row[at]) - pen.x + pen.backX) <= 1 &&
						Math.abs(steps(pen.row[at + 1]) - pen.y + pen.backY) <= 1,
				);

			for (const pen of pens) {
				const { row, words } = pen;
				const to = [];

				for (let j = isSmooth ? 2 : 0; j < 6; j += 2) {
					to.push(
						said(steps(row[at + j]) - pen.x, unit),
						said(steps(row[at + j + 1]) - pen.y, unit),
					);
				}

				words.write(isSmooth ? "s" : "c", to);
				const [x, y] = [steps(row[at + 4]), steps(row[at + 5])];
				pen.backX = steps(row[at + 2]) - x;
				pen.backY = steps(row[at + 3]) - y;
				[pen.x, pen.y] = [x, y];
			}

			at += 6;
		} else {
			const next = make[i + 1];
			const ways = pens.map((pen) => [steps(pen.row[at]) - pen.x, steps(pen.row[at + 1]) - pen.y]);
			// A line home just before the path closes is what closing it draws anyway.
			const isHome =
				letter === "L" &&
				next === "Z" &&
				pens.every(
					(pen, j) => pen.x + ways[j][0] === pen.startX && pen.y + ways[j][1] === pen.startY,
				);
			const isAcross = letter === "L" && ways.every(([, dy]) => dy === 0);
			const isDown = letter === "L" && ways.every(([dx]) => dx === 0);
			pens.forEach((pen, j) => {
				const [dx, dy] = ways[j];

				if (!isHome) {
					if (isAcross) {
						pen.words.write("h", [said(dx, unit)]);
					} else if (isDown) {
						pen.words.write("v", [said(dy, unit)]);
					} else {
						pen.words.write(letter === "M" ? "m" : "l", [said(dx, unit), said(dy, unit)]);
					}
				}

				pen.x += dx;
				pen.y += dy;

				if (letter === "M") {
					[pen.startX, pen.startY] = [pen.x, pen.y];
				}
			});
			at += 2;
		}

		isAfterCurve = letter === "C";
	}

	return pens.map((pen) => pen.words.text);
};
