import { type IRun, type ISide, QUARTER } from "#/doc/geometry/pathRuns";
import { type TVec } from "#/lib/math";

const areBothNear = (one: TVec, other: TVec, within: number) =>
	Math.abs(one[0] - other[0]) < within && Math.abs(one[1] - other[1]) < within;

const quarterOf = ({ from, to, handles }: ISide) => {
	if (!handles) {
		return null;
	}

	const [dx, dy] = [to[0] - from[0], to[1] - from[1]];

	if (Math.abs(dx) < 0.05 || Math.abs(dy) < 0.05) {
		return null;
	}

	const out: TVec = [handles[0][0] - from[0], handles[0][1] - from[1]];
	const back: TVec = [handles[1][0] - to[0], handles[1][1] - to[1]];
	const within = 0.02;
	const isAcrossFirst =
		areBothNear(out, [dx * QUARTER, 0], within) && areBothNear(back, [0, -dy * QUARTER], within);
	const isDownFirst =
		areBothNear(out, [0, dy * QUARTER], within) && areBothNear(back, [-dx * QUARTER, 0], within);

	if (!isAcrossFirst && !isDownFirst) {
		return null;
	}

	return { rx: Math.abs(dx), ry: Math.abs(dy), isForward: dx * dy > 0 === isAcrossFirst };
};

/** Path data from numbers and letters, with no more between them than reading them back takes. */
class Pen {
	private text = "";
	private letter = "";
	private last = "";
	private x = 0;
	private y = 0;
	private readonly unit: number;

	constructor(decimals: number) {
		this.unit = 10 ** decimals;
	}

	/** A length in whole steps of the smallest number written, so nothing drifts. */
	private steps(value: number) {
		return Math.round(value * this.unit);
	}

	private write(letter: string, numbers: string[]) {
		if (letter !== this.letter) {
			this.text += letter;
			this.last = "";
		}

		for (const number of numbers) {
			// A minus, or a point after a number that has one, starts the next number by itself.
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

	private said(steps: number) {
		return String(steps / this.unit).replace(/^(-?)0\./, "$1.");
	}

	private way([x, y]: TVec): TVec {
		return [this.steps(x) - this.x, this.steps(y) - this.y];
	}

	private go([dx, dy]: TVec) {
		this.x += dx;
		this.y += dy;
	}

	move(to: TVec) {
		const way = this.way(to);
		this.letter = "";
		this.write(
			"m",
			way.map((steps) => this.said(steps)),
		);
		this.go(way);
	}

	line(to: TVec) {
		const [dx, dy] = this.way(to);

		if (dx === 0 && dy === 0) {
			return;
		}

		if (dy === 0) {
			this.write("h", [this.said(dx)]);
		} else if (dx === 0) {
			this.write("v", [this.said(dy)]);
		} else {
			this.write("l", [this.said(dx), this.said(dy)]);
		}

		this.go([dx, dy]);
	}

	curve(one: TVec, two: TVec, to: TVec, isSmooth: boolean) {
		const way = this.way(to);
		const ways = isSmooth ? [this.way(two), way] : [this.way(one), this.way(two), way];
		this.write(
			isSmooth ? "s" : "c",
			ways.flat().map((steps) => this.said(steps)),
		);
		this.go(way);
	}

	private writeArc([rx, ry]: TVec, flags: string, way: TVec) {
		const [dx, dy] = way.map((steps) => this.said(steps));
		// Its two flags are one figure each, so nothing has to part them from what follows.
		this.write("a", [this.said(rx), this.said(ry), "0", `${flags}${dx}`, dy]);
		this.go(way);
	}

	quarter(to: TVec, isForward: boolean) {
		const way = this.way(to);
		this.writeArc([Math.abs(way[0]), Math.abs(way[1])], `0${isForward ? 1 : 0}`, way);
	}

	half(to: TVec, isForward: boolean, radii: TVec) {
		const way = this.way(to);
		const along = Math.abs(way[0]) > Math.abs(way[1]) ? 0 : 1;
		const [rx, ry] = radii.map((radius, axis) =>
			axis === along ? Math.abs(way[axis]) / 2 : this.steps(radius),
		);
		this.writeArc([rx, ry], `1${isForward ? 1 : 0}`, way);
	}

	close(start: TVec) {
		this.text += "z";
		this.letter = "";
		this.last = "";
		this.go(this.way(start));
	}

	get data() {
		return this.text;
	}
}

export const pathDataOf = (runs: IRun[], decimals: number) => {
	const pen = new Pen(decimals);

	for (const { sides, isClosed } of runs) {
		const start = sides[0].from;
		pen.move(start);
		const quarters = sides.map(quarterOf);

		if (isClosed && sides.length === 4 && quarters.every(Boolean)) {
			const [{ rx, ry, isForward }] = quarters as { rx: number; ry: number; isForward: boolean }[];
			pen.half(sides[1].to, isForward, [rx, ry]);
			pen.half(start, isForward, [rx, ry]);
			pen.close(start);
			continue;
		}

		sides.forEach(({ from, to, handles }, i) => {
			const quarter = quarters[i];

			if (quarter) {
				pen.quarter(to, quarter.isForward);
			} else if (handles) {
				// A curve that leaves as the last one arrived says only where it arrives itself.
				const before = quarters[i - 1] ? null : sides[i - 1]?.handles;
				const isSmooth =
					!!before &&
					areBothNear(
						[handles[0][0] - from[0], handles[0][1] - from[1]],
						[from[0] - before[1][0], from[1] - before[1][1]],
						0.01,
					);
				pen.curve(...handles, to, isSmooth);
			} else if (!isClosed || i < sides.length - 1) {
				pen.line(to);
			}
		});

		if (isClosed) {
			pen.close(start);
		}
	}

	return pen.data;
};

const isWhole = (value: number) => Math.abs(value) < 5e-7;

export const numberOf = (value: number, decimals = 2) => {
	const rounded = Math.round(value * 10 ** decimals) / 10 ** decimals;

	return (isWhole(rounded) ? "0" : String(rounded)).replace(/^(-?)0\./, "$1.");
};
