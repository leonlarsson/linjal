/**
 * Lines as triangles: a box along each straight piece, and at each corner and end what a canvas
 * draws there. The triangles lie over each other at corners, so whoever draws them has to paint
 * what they cover as one (`play.ts` does).
 */

export interface ILine {
	/** Two numbers a place, of which the first `count` places are the line's. */
	places: Float32Array;
	count: number;
	isClosed: boolean;
	/** Half its width. */
	half: number;
	cap: "butt" | "round" | "square";
	join: "miter" | "round" | "bevel";
	miterLimit: number;
	dash: [number, number] | null;
	dashOffset: number;
	/** How many of the canvas's pixels a px is: round ends are as fine as that needs. */
	scale: number;
}

interface IInto {
	at: number;
	all: Float32Array;
	room: (count: number) => void;
}

const triangle = (
	into: IInto,
	ax: number,
	ay: number,
	bx: number,
	by: number,
	cx: number,
	cy: number,
) => {
	into.room(6);
	const { all, at } = into;
	all[at] = ax;
	all[at + 1] = ay;
	all[at + 2] = bx;
	all[at + 3] = by;
	all[at + 4] = cx;
	all[at + 5] = cy;
	into.at = at + 6;
};

/** A slice of a disk round `x`, `y`, from one angle round to another. */
const slice = (
	into: IInto,
	x: number,
	y: number,
	half: number,
	from: number,
	turn: number,
	scale: number,
) => {
	const step = 2 * Math.acos(1 - Math.min(0.12 / (half * scale + 1e-6), 0.9));
	const pieces = Math.max(Math.ceil(Math.abs(turn) / step), 1);
	let [px, py] = [x + Math.cos(from) * half, y + Math.sin(from) * half];
	for (let i = 1; i <= pieces; i++) {
		const angle = from + (turn * i) / pieces;
		const [nx, ny] = [x + Math.cos(angle) * half, y + Math.sin(angle) * half];
		triangle(into, x, y, px, py, nx, ny);
		px = nx;
		py = ny;
	}
};

const strokePlain = (
	{ places, count: given, isClosed, half, cap, join, miterLimit, scale }: ILine,
	into: IInto,
) => {
	// Places on top of each other have no direction between them.
	const xs: number[] = [];
	const ys: number[] = [];
	for (let i = 0; i < given; i++) {
		const [x, y] = [places[i * 2], places[i * 2 + 1]];
		const last = xs.length - 1;
		if (last < 0 || Math.abs(x - xs[last]) + Math.abs(y - ys[last]) > 1e-4) {
			xs.push(x);
			ys.push(y);
		}
	}
	let count = xs.length;
	if (
		isClosed &&
		count > 1 &&
		Math.abs(xs[0] - xs[count - 1]) + Math.abs(ys[0] - ys[count - 1]) < 1e-4
	) {
		count -= 1;
	}
	if (count === 1) {
		if (cap === "round") {
			slice(into, xs[0], ys[0], half, 0, Math.PI * 2, scale);
		}
		return;
	}
	const loops = isClosed && count > 2;
	const pieces = loops ? count : count - 1;
	let [beforeX, beforeY] = [0, 0];
	const corner = (x: number, y: number, ux: number, uy: number, vx: number, vy: number) => {
		const turn = ux * vy - uy * vx;
		const along = ux * vx + uy * vy;
		if (Math.abs(turn) < 1e-3 && along > 0) {
			return;
		}
		// The side that opens as the line turns.
		const side = turn > 0 ? -1 : 1;
		const [ax, ay] = [x - uy * half * side, y + ux * half * side];
		const [bx, by] = [x - vy * half * side, y + vx * half * side];
		if (join === "round") {
			slice(into, x, y, half, Math.atan2(ay - y, ax - x), Math.atan2(turn, along), scale);
			return;
		}
		triangle(into, x, y, ax, ay, bx, by);
		// How long the point is, in half widths, is one over the cosine of half the turn.
		const cosHalf = Math.sqrt(Math.max((1 + along) / 2, 0));
		if (join === "miter" && cosHalf * miterLimit >= 1) {
			const [mx, my] = [ax + bx - 2 * x, ay + by - 2 * y];
			const long = Math.hypot(mx, my) || 1;
			const reach = half / cosHalf;
			triangle(into, ax, ay, x + (mx / long) * reach, y + (my / long) * reach, bx, by);
		}
	};
	let [firstX, firstY] = [0, 0];
	for (let i = 0; i < pieces; i++) {
		const next = (i + 1) % count;
		let [x0, y0, x1, y1] = [xs[i], ys[i], xs[next], ys[next]];
		const long = Math.hypot(x1 - x0, y1 - y0) || 1;
		const [ux, uy] = [(x1 - x0) / long, (y1 - y0) / long];
		if (i === 0) {
			[firstX, firstY] = [ux, uy];
		} else {
			corner(x0, y0, beforeX, beforeY, ux, uy);
		}
		if (!loops && cap === "square") {
			if (i === 0) {
				x0 -= ux * half;
				y0 -= uy * half;
			}
			if (i === pieces - 1) {
				x1 += ux * half;
				y1 += uy * half;
			}
		}
		const [nx, ny] = [-uy * half, ux * half];
		triangle(into, x0 + nx, y0 + ny, x0 - nx, y0 - ny, x1 + nx, y1 + ny);
		triangle(into, x1 + nx, y1 + ny, x0 - nx, y0 - ny, x1 - nx, y1 - ny);
		beforeX = ux;
		beforeY = uy;
	}
	if (loops) {
		corner(xs[0], ys[0], beforeX, beforeY, firstX, firstY);
	} else if (cap === "round") {
		const last = count - 1;
		slice(into, xs[0], ys[0], half, Math.atan2(firstX, -firstY), Math.PI, scale);
		slice(into, xs[last], ys[last], half, Math.atan2(-beforeX, beforeY), Math.PI, scale);
	}
};

/** Writes a line's triangles, three places each, its dashes one by one if it has any. */
export const strokeOutline = (line: ILine, into: IInto) => {
	const { dash, places, count, isClosed } = line;
	const whole = dash ? dash[0] + dash[1] : 0;
	if (!dash || whole < 0.01) {
		strokePlain(line, into);
		return;
	}
	let along = ((line.dashOffset % whole) + whole) % whole;
	let isOn = along < dash[0];
	let left = isOn ? dash[0] - along : whole - along;
	along = 0;
	let own: number[] = isOn ? [places[0], places[1]] : [];
	const end = () => {
		if (own.length >= 4) {
			strokePlain(
				{ ...line, places: Float32Array.from(own), count: own.length / 2, isClosed: false },
				into,
			);
		}
		own = [];
	};
	const pieces = isClosed ? count : count - 1;
	for (let i = 0; i < pieces; i++) {
		const next = (i + 1) % count;
		const [x0, y0, x1, y1] = [
			places[i * 2],
			places[i * 2 + 1],
			places[next * 2],
			places[next * 2 + 1],
		];
		const long = Math.hypot(x1 - x0, y1 - y0);
		let at = 0;
		while (long - at > left) {
			at += left;
			const [x, y] = [x0 + ((x1 - x0) * at) / long, y0 + ((y1 - y0) * at) / long];
			if (isOn) {
				own.push(x, y);
				end();
			} else {
				own = [x, y];
			}
			isOn = !isOn;
			left = isOn ? dash[0] : dash[1];
			if (left <= 0) {
				isOn = !isOn;
				left = isOn ? dash[0] : dash[1];
			}
		}
		left -= long - at;
		if (isOn) {
			own.push(x1, y1);
		}
	}
	end();
};
