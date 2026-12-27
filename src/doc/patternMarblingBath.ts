import { type IBounds, TAU, type TVec } from "#/lib/math";

/**
 * Ink on water, worked out exactly. Every step (a drop let fall, a comb drawn through, a stylus,
 * a swirl, a ripple) is a map of the whole plane that never tears or folds it, so an outline
 * carried through any number of them stays one clean loop, and two loops that didn't cross never
 * will. Outlines are curves the whole way: a curve is carried by its ends and its headings there,
 * and is cut in two only where one curve no longer says how the ink runs, or where the tooth of a
 * comb leaves a tip.
 */

/** A drop: everything there is moves out of its way, and keeps its area. */
export interface IDropStep {
	kind: "drop";
	x: number;
	y: number;
	radius: number;
	/** Which ink it is, by its place among the colors. */
	ink: number;
}

/** A comb drawn right across: each tooth takes the ink along with it, less the farther off. */
export interface ICombStep {
	kind: "comb";
	/** The way it's drawn, one long. */
	along: TVec;
	/** From tooth to tooth, and where one of them is across the way it's drawn, in px. */
	spacing: number;
	offset: number;
	/** How much farther the ink goes at a tooth than halfway between two, in px. */
	pull: number;
	/** How closely the ink keeps to the teeth: near 0 it hangs between them in arches, high up it's drawn out in thin spikes. */
	grip: number;
	/** How far the comb sways to either side as it's drawn, how long a sway is, and where in one it starts (in turns). */
	sway: number;
	swayLength: number;
	swayShift: number;
}

/** The ink turned round a place, most in the middle and not at all at its reach. */
export interface ISwirlStep {
	kind: "swirl";
	x: number;
	y: number;
	reach: number;
	/** How far the middle turns, in radians. */
	turn: number;
}

/** A stylus drawn from place to place: it takes ink with it, which closes up again behind. */
export interface IStrokeStep {
	kind: "stroke";
	places: TVec[];
	/** How far to either side it takes ink along. */
	reach: number;
}

/** Everything swayed along one way, by a wave that runs across it. */
export interface IRippleStep {
	kind: "ripple";
	along: TVec;
	height: number;
	length: number;
	/** Where in the wave it starts, in turns. */
	shift: number;
}

export type TInkStep = IDropStep | ICombStep | ISwirlStep | IStrokeStep | IRippleStep;

/** A closed loop of curves: for each point where it is and its two handles, `x y inX inY outX outY`. */
export type TLoop = number[];
export const NODE = 6;

/** A place on its way through a step, with the heading of the line it's on. */
interface IMoving {
	x: number;
	y: number;
	dx: number;
	dy: number;
}

const sway = (
	at: IMoving,
	ax: number,
	ay: number,
	height: number,
	length: number,
	shift: number,
) => {
	const turn = TAU * ((ax * at.y - ay * at.x) / length + shift);
	const off = height * Math.sin(turn);
	const slope = ((height * TAU) / length) * Math.cos(turn) * (ax * at.dy - ay * at.dx);
	at.x += ax * off;
	at.y += ay * off;
	at.dx += ax * slope;
	at.dy += ay * slope;
};

const swirled = (at: IMoving, { x, y, reach }: ISwirlStep, turn: number) => {
	const [px, py] = [at.x - x, at.y - y];
	const far = Math.sqrt(px * px + py * py);
	if (far >= reach) {
		return;
	}
	const left = 1 - far / reach;
	const angle = turn * left * left;
	const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
	const change = far > 1e-9 ? ((-2 * turn * left) / (reach * far)) * (px * at.dx + py * at.dy) : 0;
	const [qx, qy] = [px * cos - py * sin, px * sin + py * cos];
	const [ex, ey] = [at.dx * cos - at.dy * sin, at.dx * sin + at.dy * cos];
	at.x = x + qx;
	at.y = y + qy;
	at.dx = ex - qy * change;
	at.dy = ey + qx * change;
};

/** How blunt a stylus is, as a share of its reach: the ink nearest it goes along whole. */
const BLUNT = 0.35;
/** How far off the ink still feels it, in reaches. */
const FELT = 7;

/** Where a stylus pushes on its way and how far each time: often enough that ink flows round it rather than jumping. */
const pushesOf = ({ places, reach }: IStrokeStep) => {
	const pushes: number[] = [];
	for (let i = 1; i < places.length; i++) {
		const [[ax, ay], [bx, by]] = [places[i - 1], places[i]];
		const long = Math.hypot(bx - ax, by - ay);
		if (long < 1e-6) {
			continue;
		}
		const count = Math.min(Math.ceil(long / (reach * 0.35)), 120);
		for (let k = 0; k < count; k++) {
			const share = (k + 0.5) / count;
			pushes.push(ax + (bx - ax) * share, ay + (by - ay) * share);
			pushes.push((bx - ax) / long, (by - ay) / long, long / count);
		}
	}
	return pushes;
};
const PUSH = 5;

/** What one push does: a stream along with it, and back again to either side, so no ink is made or lost. */
const pushed = (at: IMoving, pushes: number[], i: number, reach: number) => {
	const px = at.x - pushes[i];
	const py = at.y - pushes[i + 1];
	const blunt = reach * BLUNT;
	const square = px * px + py * py + blunt * blunt;
	if (square > reach * reach * FELT * FELT) {
		return;
	}
	const far = Math.sqrt(square);
	const mx = pushes[i + 2];
	const my = pushes[i + 3];
	// Ahead and to the side of it, and how those change along the line.
	const a = mx * px + my * py;
	const b = mx * py - my * px;
	const da = mx * at.dx + my * at.dy;
	const db = mx * at.dy - my * at.dx;
	// The stream is b * g(far), turned a quarter.
	const g = pushes[i + 4] * Math.exp((blunt - far) / reach);
	const k = -g / (reach * far);
	const dFar = (px * at.dx + py * at.dy) / far;
	const dg = (-g / reach) * dFar;
	const dk = k * (-dFar / reach - dFar / far);
	const forward = g + k * b * b;
	const side = -k * a * b;
	const dForward = dg + dk * b * b + 2 * k * b * db;
	const dSide = -(dk * a * b + k * (da * b + a * db));
	at.x += mx * forward - my * side;
	at.y += my * forward + mx * side;
	at.dx += mx * dForward - my * dSide;
	at.dy += my * dForward + mx * dSide;
};

/** Where across a comb's way a place is, in teeth: whole numbers are at a tooth. */
const teethAt = ({ x, y }: IMoving, { along, spacing, offset }: ICombStep) =>
	(along[0] * y - along[1] * x - offset) / spacing;

/** A comb that sways is a straight one, drawn while everything else sways the other way. */
const intoSway = (at: IMoving, comb: ICombStep, sign: number) => {
	if (comb.sway !== 0) {
		const [ax, ay] = comb.along;
		sway(at, ay, -ax, comb.sway * sign, comb.swayLength, comb.swayShift);
	}
};

/** Ink between two teeth of a comb, `cell` counting them: it goes on past both, so a tip has two sides. */
const combed = (at: IMoving, comb: ICombStep, cell: number, pull: number) => {
	const { along, spacing, grip } = comb;
	const h = (teethAt(at, comb) - cell - 0.5) * 2;
	const across = (along[0] * at.dy - along[1] * at.dx) / spacing;
	const isLoose = grip < 0.02;
	const most = isLoose ? 1 : Math.cosh(grip) - 1;
	const share = isLoose ? h * h : (Math.cosh(grip * h) - 1) / most;
	const slope = isLoose ? 4 * h : (2 * grip * Math.sinh(grip * h)) / most;
	const off = pull * (share - 0.5);
	const change = pull * slope * across;
	at.x += along[0] * off;
	at.y += along[1] * off;
	at.dx += along[0] * change;
	at.dy += along[1] * change;
};

/** One step, or a run of drops, ready to carry places. */
interface ICarrier {
	/** Carries a place, between the teeth it's told or finds, and says which those were. */
	carry: (at: IMoving, cell: number | null) => number;
	/** Where across the comb a place is, in teeth, and how fast that changes along the line. */
	across?: (at: IMoving) => { teeth: number; speed: number };
	/** How far it moves anything at most, in px. */
	most: number;
	/** Outside this it moves nothing at all; everywhere it does without one. */
	felt?: IBounds;
}

const carrierOf = (step: TInkStep): ICarrier => {
	switch (step.kind) {
		case "drop":
			return dropsCarrier([step]);
		case "swirl":
			return {
				carry: (at) => {
					swirled(at, step, step.turn);
					return 0;
				},
				most: step.reach * 2,
				felt: {
					minX: step.x - step.reach,
					minY: step.y - step.reach,
					maxX: step.x + step.reach,
					maxY: step.y + step.reach,
				},
			};
		case "ripple":
			return {
				carry: (at) => {
					sway(at, step.along[0], step.along[1], step.height, step.length, step.shift);
					return 0;
				},
				most: Math.abs(step.height),
			};
		case "stroke": {
			const pushes = pushesOf(step);
			let most = 0;
			for (let i = 0; i < pushes.length; i += PUSH) {
				most += pushes[i + 4];
			}
			return {
				carry: (at) => {
					for (let i = 0; i < pushes.length; i += PUSH) {
						pushed(at, pushes, i, step.reach);
					}
					return 0;
				},
				most,
				felt: {
					minX: Math.min(...step.places.map(([x]) => x)) - step.reach * (FELT + 1),
					minY: Math.min(...step.places.map(([, y]) => y)) - step.reach * (FELT + 1),
					maxX: Math.max(...step.places.map(([x]) => x)) + step.reach * (FELT + 1),
					maxY: Math.max(...step.places.map(([, y]) => y)) + step.reach * (FELT + 1),
				},
			};
		}
		case "comb":
			return {
				carry: (at, told) => {
					intoSway(at, step, 1);
					const cell = told ?? Math.floor(teethAt(at, step));
					combed(at, step, cell, step.pull);
					intoSway(at, step, -1);
					return cell;
				},
				across: (at) => {
					intoSway(at, step, 1);
					return {
						teeth: teethAt(at, step),
						speed: (step.along[0] * at.dy - step.along[1] * at.dx) / step.spacing,
					};
				},
				most: Math.abs(step.pull) + Math.abs(step.sway) * 2,
			};
	}
};

/** Drops one after another, from the `first` of them on. */
const dropsCarrier = (drops: IDropStep[]): ICarrier & { first: number } => {
	const all = new Float64Array(drops.length * 3);
	drops.forEach(({ x, y, radius }, i) => {
		all.set([x, y, radius * radius], i * 3);
	});
	const carrier = {
		first: 0,
		carry: (at: IMoving) => {
			let { x, y, dx, dy } = at;
			for (let i = carrier.first * 3; i < all.length; i += 3) {
				const px = x - all[i];
				const py = y - all[i + 1];
				const q = Math.max(px * px + py * py, 1e-12);
				const share = all[i + 2] / q;
				const grown = Math.sqrt(1 + share);
				const change = (-share * (px * dx + py * dy)) / (q * grown);
				x = all[i] + px * grown;
				y = all[i + 1] + py * grown;
				dx = dx * grown + px * change;
				dy = dy * grown + py * change;
			}
			at.x = x;
			at.y = y;
			at.dx = dx;
			at.dy = dy;
			return 0;
		},
		most: drops.reduce((sum, { radius }) => sum + radius, 0),
	};
	return carrier;
};

/** How far a curve may lie from where the ink truly is, in px. */
const TOLERANCE = 0.06;
/** How often a curve is cut in two at most. */
const DEEPEST = 40;

/** A place on a curve once it's carried, how far along the curve it is, and between which teeth it went. */
interface ICarried extends IMoving {
	t: number;
	cell: number;
}

/** Whether one curve says well enough how the line runs between two carried places, given its middle. */
const isTrue = (from: ICarried, to: ICarried, middle: IMoving, tolerance: number) => {
	const span = to.t - from.t;
	const x = (from.x + to.x) / 2 + ((from.dx - to.dx) * span) / 8;
	const y = (from.y + to.y) / 2 + ((from.dy - to.dy) * span) / 8;
	// Its heading in the middle, which tells of a curve that's off to both sides in turn.
	const hx = (1.5 * (to.x - from.x)) / span - (from.dx + to.dx) / 4;
	const hy = (1.5 * (to.y - from.y)) / span - (from.dy + to.dy) / 4;
	return (
		Math.abs(x - middle.x) + Math.abs(y - middle.y) < tolerance &&
		(Math.abs(hx - middle.dx) + Math.abs(hy - middle.dy)) * span * 0.1 < tolerance
	);
};

/** Which side of the box all four of a curve's points lie beyond by more than `by`: 0 for none. */
const sideBeyond = (loop: TLoop, a: number, b: number, box: IBounds, by: number) => {
	const [x0, y0, x3, y3] = [loop[a], loop[a + 1], loop[b], loop[b + 1]];
	const [x1, y1] = [x0 + loop[a + 4], y0 + loop[a + 5]];
	const [x2, y2] = [x3 + loop[b + 2], y3 + loop[b + 3]];
	if (Math.max(x0, x1, x2, x3) < box.minX - by) {
		return 1;
	}
	if (Math.min(x0, x1, x2, x3) > box.maxX + by) {
		return 2;
	}
	if (Math.max(y0, y1, y2, y3) < box.minY - by) {
		return 3;
	}
	return Math.min(y0, y1, y2, y3) > box.maxY + by ? 4 : 0;
};

/**
 * An outline carried through a step. What lies so far beyond a side of the box that nothing still
 * to come (`by`, in px) could bring it back is drawn straight, out there where it isn't seen.
 */
const loopCarried = (
	loop: TLoop,
	{ carry, across, felt }: ICarrier,
	box: IBounds,
	by: number,
	tolerance: number,
): TLoop => {
	const nodes: TLoop = [];
	const count = loop.length / NODE;
	const onCurve = (a: number, b: number, t: number, out: IMoving) => {
		const [x0, y0, x3, y3] = [loop[a], loop[a + 1], loop[b], loop[b + 1]];
		const [x1, y1] = [x0 + loop[a + 4], y0 + loop[a + 5]];
		const [x2, y2] = [x3 + loop[b + 2], y3 + loop[b + 3]];
		const u = 1 - t;
		const [uu, ut, tt] = [3 * u * u, 6 * u * t, 3 * t * t];
		const [k0, k1, k2, k3] = [(uu * u) / 3, uu * t, tt * u, (tt * t) / 3];
		out.x = k0 * x0 + k1 * x1 + k2 * x2 + k3 * x3;
		out.y = k0 * y0 + k1 * y1 + k2 * y2 + k3 * y3;
		out.dx = uu * (x1 - x0) + ut * (x2 - x1) + tt * (x3 - x2);
		out.dy = uu * (y1 - y0) + ut * (y2 - y1) + tt * (y3 - y2);
	};
	const carriedTo = (a: number, b: number, t: number, told: number | null): ICarried => {
		const at: ICarried = { x: 0, y: 0, dx: 0, dy: 0, t, cell: 0 };
		onCurve(a, b, t, at);
		at.cell = carry(at, told);
		return at;
	};
	/** Where along a curve the line passes a tooth. */
	const passing = (a: number, b: number, from: ICarried, to: ICarried, tooth: number) => {
		let [low, high] = [from.t, to.t];
		const rises = to.cell > from.cell;
		let t = (low + high) / 2;
		const at: IMoving = { x: 0, y: 0, dx: 0, dy: 0 };
		for (let step = 0; step < 30; step++) {
			onCurve(a, b, t, at);
			const { teeth, speed } = across?.(at) ?? { teeth: tooth, speed: 1 };
			const off = teeth - tooth;
			if (Math.abs(off) < 1e-7) {
				break;
			}
			if (off > 0 === rises) {
				high = t;
			} else {
				low = t;
			}
			const next = t - off / speed;
			t = next > low && next < high ? next : (low + high) / 2;
		}
		return t;
	};
	const curveTo = (from: ICarried, to: ICarried) => {
		const share = (to.t - from.t) / 3;
		const last = nodes.length - NODE;
		nodes[last + 4] = from.dx * share;
		nodes[last + 5] = from.dy * share;
		nodes.push(to.x, to.y, -to.dx * share, -to.dy * share, 0, 0);
	};
	const lay = (a: number, b: number, from: ICarried, to: ICarried, depth: number) => {
		if (from.cell !== to.cell && depth < DEEPEST) {
			const rises = to.cell > from.cell;
			const next = from.cell + (rises ? 1 : -1);
			const t = passing(a, b, from, to, rises ? next : from.cell);
			if (t - from.t > 1e-6) {
				lay(a, b, from, carriedTo(a, b, t, from.cell), depth + 1);
			}
			if (to.t - t > 1e-6) {
				lay(a, b, carriedTo(a, b, t, next), to, depth + (next === to.cell ? 1 : 0));
			}
			return;
		}
		const middle = carriedTo(a, b, (from.t + to.t) / 2, null);
		if (
			depth >= DEEPEST ||
			to.t - from.t < 1e-4 ||
			(middle.cell === from.cell && isTrue(from, to, middle, tolerance))
		) {
			curveTo(from, to);
			return;
		}
		lay(a, b, from, middle, depth + 1);
		lay(a, b, middle, to, depth + 1);
	};
	let sideBefore = 0;
	for (let i = 0; i < count; i++) {
		const a = i * NODE;
		const b = ((i + 1) % count) * NODE;
		const side = sideBeyond(loop, a, b, box, by);
		if (side === 0 && felt && sideBeyond(loop, a, b, felt, 0) !== 0) {
			// Too far off to feel it: as it was.
			const last = nodes.length - NODE;
			if (
				last < 0 ||
				Math.abs(nodes[last] - loop[a]) + Math.abs(nodes[last + 1] - loop[a + 1]) > 1e-6
			) {
				nodes.push(loop[a], loop[a + 1], 0, 0, 0, 0);
			}
			const from = nodes.length - NODE;
			nodes[from + 4] = loop[a + 4];
			nodes[from + 5] = loop[a + 5];
			nodes.push(loop[b], loop[b + 1], loop[b + 2], loop[b + 3], 0, 0);
		} else if (side !== 0) {
			if (side !== sideBefore || nodes.length === 0) {
				nodes.push(loop[a], loop[a + 1], 0, 0, 0, 0);
			} else {
				nodes.length -= NODE;
			}
			nodes.push(loop[b], loop[b + 1], 0, 0, 0, 0);
		} else {
			const from = carriedTo(a, b, 0, null);
			const last = nodes.length - NODE;
			if (last < 0 || Math.abs(nodes[last] - from.x) + Math.abs(nodes[last + 1] - from.y) > 1e-6) {
				nodes.push(from.x, from.y, 0, 0, 0, 0);
			}
			lay(a, b, from, carriedTo(a, b, 1, null), 0);
		}
		sideBefore = side;
	}
	const last = nodes.length - NODE;
	if (
		last >= NODE &&
		Math.abs(nodes[last] - nodes[0]) + Math.abs(nodes[last + 1] - nodes[1]) < 1e-6
	) {
		nodes[2] = nodes[last + 2];
		nodes[3] = nodes[last + 3];
		nodes.length = last;
	}
	return nodes;
};

/** A drop's outline as it falls. */
const roundLoop = ({ x, y, radius }: IDropStep): TLoop => {
	const count = radius < 80 ? 4 : 8;
	const handle = (4 / 3) * Math.tan(TAU / count / 4) * radius;
	return Array.from({ length: count }, (_, i) => {
		const [cos, sin] = [Math.cos((i * TAU) / count), Math.sin((i * TAU) / count)];
		return [
			x + radius * cos,
			y + radius * sin,
			sin * handle,
			-cos * handle,
			-sin * handle,
			cos * handle,
		];
	}).flat();
};

/** Takes a place back to where it was before a step; false when a drop fell there and nothing was. */
const takeBack = (at: IMoving, step: TInkStep): boolean => {
	switch (step.kind) {
		case "drop": {
			const [px, py] = [at.x - step.x, at.y - step.y];
			const left = 1 - (step.radius * step.radius) / (px * px + py * py);
			if (!(left > 0)) {
				return false;
			}
			const share = Math.sqrt(left);
			at.x = step.x + px * share;
			at.y = step.y + py * share;
			return true;
		}
		case "swirl":
			swirled(at, step, -step.turn);
			return true;
		case "ripple":
			sway(at, step.along[0], step.along[1], -step.height, step.length, step.shift);
			return true;
		case "comb":
			intoSway(at, step, 1);
			combed(at, step, Math.floor(teethAt(at, step)), -step.pull);
			intoSway(at, step, -1);
			return true;
		case "stroke": {
			const pushes = pushesOf(step);
			for (let i = pushes.length - PUSH; i >= 0; i -= PUSH) {
				const [toX, toY] = [at.x, at.y];
				// Each push is small, so where it came from is soon closed in on.
				for (let k = 0; k < 12; k++) {
					const probe: IMoving = { x: at.x, y: at.y, dx: 0, dy: 0 };
					pushed(probe, pushes, i, step.reach);
					at.x += toX - probe.x;
					at.y += toY - probe.y;
				}
			}
			return true;
		}
	}
};

/** Where a place on the sheet was before all the steps from `first` on but the drops. */
export const undone = (place: TVec, steps: TInkStep[], first = 0): TVec => {
	const at: IMoving = { x: place[0], y: place[1], dx: 0, dy: 0 };
	for (let i = steps.length - 1; i >= first; i--) {
		if (steps[i].kind !== "drop") {
			takeBack(at, steps[i]);
		}
	}
	return [at.x, at.y];
};

/** Which drop's ink is at a place once the first `count` steps are done, by its step: -1 for bare water. */
export const dropAt = (place: TVec, steps: TInkStep[], count = steps.length) => {
	const at: IMoving = { x: place[0], y: place[1], dx: 0, dy: 0 };
	for (let i = count - 1; i >= 0; i--) {
		if (!takeBack(at, steps[i])) {
			return i;
		}
	}
	return -1;
};

export interface IInk {
	/** Which step dropped it, and which ink that was. */
	step: number;
	ink: number;
	/** The drop it lies in, by its place in this list: -1 on bare water. */
	inside: number;
	/** Its outline; empty once it's all outside the box. */
	loop: TLoop;
}

/** Whether an outline is so thin all along that there's nothing of it to see. */
const isHair = (loop: TLoop, width: number) => {
	let [area, long] = [0, 0];
	for (let i = 0; i < loop.length; i += NODE) {
		const b = (i + NODE) % loop.length;
		area += loop[i] * loop[b + 1] - loop[b] * loop[i + 1];
		long += Math.hypot(loop[b] - loop[i], loop[b + 1] - loop[i + 1]);
	}
	return Math.abs(area) < width * long;
};

/** From how many places on outlines are said more roughly. */
const MANY = 9000;

/** Every drop's outline once all the steps are done, in the order they fell: true inside the box alone. */
export const marbled = (steps: TInkStep[], box: IBounds, tolerance = TOLERANCE): IInk[] => {
	const inks: IInk[] = [];
	const placeOf = new Map<number, number>([[-1, -1]]);
	/** The drops in runs, and every other step by itself. */
	const runs: { first: number; carrier: ICarrier; drops: IDropStep[] }[] = [];
	for (let i = 0; i < steps.length; i++) {
		const drops: IDropStep[] = [];
		const first = i;
		for (let step = steps[i]; step?.kind === "drop"; step = steps[++i]) {
			drops.push(step);
		}
		if (drops.length > 0) {
			runs.push({ first, carrier: dropsCarrier(drops), drops });
			i--;
		} else {
			runs.push({ first, carrier: carrierOf(steps[i]), drops });
		}
	}
	let closeness = tolerance;
	runs.forEach(({ first, carrier, drops }, r) => {
		const by = runs.slice(r).reduce((sum, run) => sum + run.carrier.most, 1);
		const carried = (loop: TLoop) => {
			const count = loop.length / NODE;
			let side = count === 0 ? 0 : sideBeyond(loop, 0, NODE % loop.length, box, by);
			for (let i = 1; i < count && side !== 0; i++) {
				side = sideBeyond(loop, i * NODE, ((i + 1) % count) * NODE, box, by) === side ? side : 0;
			}
			return count === 0 || side !== 0 ? [] : loopCarried(loop, carrier, box, by, closeness);
		};
		for (const one of inks) {
			one.loop = carried(one.loop);
		}
		// The more there is to say, the more roughly the rest is said: it's all the finer to look at.
		const said = inks.reduce((sum, { loop }) => sum + loop.length / NODE, 0);
		closeness = tolerance * Math.max(1, (said / MANY) ** 2);
		drops.forEach((drop, k) => {
			const step = first + k;
			placeOf.set(step, inks.length);
			(carrier as ReturnType<typeof dropsCarrier>).first = k + 1;
			inks.push({
				step,
				ink: drop.ink,
				inside: placeOf.get(dropAt([drop.x, drop.y], steps, step)) ?? -1,
				loop: carried(roundLoop(drop)),
			});
		});
	});
	for (const one of inks) {
		if (isHair(one.loop, tolerance * 2)) {
			one.loop = [];
		}
	}
	return inks;
};

/** The places along a curve, in order, where it crosses a line x or y = `line`. */
const crossingsOf = (
	p0: number,
	p1: number,
	p2: number,
	p3: number,
	line: number,
	out: number[],
) => {
	if (Math.min(p0, p1, p2, p3) > line || Math.max(p0, p1, p2, p3) < line) {
		return;
	}
	const at = (t: number) => {
		const u = 1 - t;
		return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3 - line;
	};
	// Between the places where it turns round it goes one way only.
	const [a, b, c] = [p3 - 3 * p2 + 3 * p1 - p0, 2 * (p2 - 2 * p1 + p0), p1 - p0];
	const turns = [0];
	if (Math.abs(a) < 1e-9) {
		if (Math.abs(b) > 1e-9) {
			turns.push(-c / b);
		}
	} else {
		const under = b * b - 4 * a * c;
		if (under > 0) {
			const root = Math.sqrt(under);
			turns.push(...[(-b - root) / (2 * a), (-b + root) / (2 * a)].sort((s, t) => s - t));
		}
	}
	turns.push(1);
	const inside = turns.filter((t, i) => i === 0 || i === turns.length - 1 || (t > 0 && t < 1));
	for (let i = 1; i < inside.length; i++) {
		let [low, high] = [inside[i - 1], inside[i]];
		const rises = at(low) < 0;
		if (rises === at(high) < 0) {
			continue;
		}
		for (let step = 0; step < 40; step++) {
			const middle = (low + high) / 2;
			if (at(middle) < 0 === rises) {
				low = middle;
			} else {
				high = middle;
			}
		}
		out.push((low + high) / 2);
	}
};

/** A stretch of an outline inside the box, from where it comes in to where it goes out. */
interface IStretch {
	nodes: TLoop;
	/** Where on the box's edge it comes in and goes out, going round from the top left corner. */
	from: number;
	to: number;
}

/**
 * What of an outline lies in the box, as loops of their own: where it goes out, the box's edge is
 * followed round to where it comes in again.
 */
export const loopsInBox = (loop: TLoop, box: IBounds): TLoop[] => {
	const count = loop.length / NODE;
	if (count === 0) {
		return [];
	}
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const isIn = (x: number, y: number) =>
		x > box.minX && x < box.maxX && y > box.minY && y < box.maxY;
	const edgeAt = (x: number, y: number) => {
		const off = [y - box.minY, box.maxX - x, box.maxY - y, x - box.minX].map(Math.abs);
		const nearest = off.indexOf(Math.min(...off));
		return nearest === 0
			? x - box.minX
			: nearest === 1
				? width + y - box.minY
				: nearest === 2
					? width + height + box.maxX - x
					: 2 * width + height + box.maxY - y;
	};
	const stretches: IStretch[] = [];
	let nodes: TLoop | null = null;
	let from = -1;
	/** The first stretch, when the outline starts inside: it's the end of the last one. */
	let opening: IStretch | null = null;
	const cuts: number[] = [];
	for (let i = 0; i < count; i++) {
		const a = i * NODE;
		const b = ((i + 1) % count) * NODE;
		const [x0, y0, x3, y3] = [loop[a], loop[a + 1], loop[b], loop[b + 1]];
		const [x1, y1] = [x0 + loop[a + 4], y0 + loop[a + 5]];
		const [x2, y2] = [x3 + loop[b + 2], y3 + loop[b + 3]];
		cuts.length = 0;
		cuts.push(0);
		crossingsOf(x0, x1, x2, x3, box.minX, cuts);
		crossingsOf(x0, x1, x2, x3, box.maxX, cuts);
		crossingsOf(y0, y1, y2, y3, box.minY, cuts);
		crossingsOf(y0, y1, y2, y3, box.maxY, cuts);
		cuts.push(1);
		if (cuts.length > 3) {
			cuts.sort((s, t) => s - t);
		}
		const placeAt = (t: number) => {
			const u = 1 - t;
			const [uu, ut, tt] = [3 * u * u, 6 * u * t, 3 * t * t];
			const [k0, k1, k2, k3] = [(uu * u) / 3, uu * t, tt * u, (tt * t) / 3];
			return [
				k0 * x0 + k1 * x1 + k2 * x2 + k3 * x3,
				k0 * y0 + k1 * y1 + k2 * y2 + k3 * y3,
				uu * (x1 - x0) + ut * (x2 - x1) + tt * (x3 - x2),
				uu * (y1 - y0) + ut * (y2 - y1) + tt * (y3 - y2),
			];
		};
		for (let k = 1; k < cuts.length; k++) {
			const [low, high] = [cuts[k - 1], cuts[k]];
			if (high - low < 1e-9 && cuts.length > 2) {
				continue;
			}
			const [mx, my] = placeAt((low + high) / 2);
			if (!isIn(mx, my)) {
				if (nodes) {
					const end = nodes.length - NODE;
					const one = { nodes, from, to: edgeAt(nodes[end], nodes[end + 1]) };
					if (from < 0) {
						opening = one;
					} else {
						stretches.push(one);
					}
					nodes = null;
				}
				from = 0;
				continue;
			}
			const start = placeAt(low);
			const end = placeAt(high);
			const share = (high - low) / 3;
			if (!nodes) {
				const x = Math.min(Math.max(start[0], box.minX), box.maxX);
				const y = Math.min(Math.max(start[1], box.minY), box.maxY);
				// Never been outside yet: it's in the middle of a stretch.
				from = from < 0 ? -1 : edgeAt(x, y);
				nodes = [x, y, 0, 0, 0, 0];
			}
			const last = nodes.length - NODE;
			nodes[last + 4] = start[2] * share;
			nodes[last + 5] = start[3] * share;
			nodes.push(
				Math.min(Math.max(end[0], box.minX), box.maxX),
				Math.min(Math.max(end[1], box.minY), box.maxY),
				-end[2] * share,
				-end[3] * share,
				0,
				0,
			);
		}
	}
	if (nodes && from < 0) {
		// It never went out.
		return [loop];
	}
	if (nodes) {
		if (opening) {
			// The end of the last stretch and the start of the first are one place.
			const last = nodes.length - NODE;
			nodes[last + 4] = opening.nodes[4];
			nodes[last + 5] = opening.nodes[5];
			nodes.push(...opening.nodes.slice(NODE));
			stretches.push({ nodes, from, to: opening.to });
		} else {
			const end = nodes.length - NODE;
			stretches.push({ nodes, from, to: edgeAt(nodes[end], nodes[end + 1]) });
		}
	}
	const corners: [number, number, number][] = [
		[0, box.minX, box.minY],
		[width, box.maxX, box.minY],
		[width + height, box.maxX, box.maxY],
		[2 * width + height, box.minX, box.maxY],
	];
	const whole = 2 * (width + height);
	if (stretches.length === 0) {
		return isRound(loop, [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2])
			? [corners.flatMap(([, x, y]) => [x, y, 0, 0, 0, 0])]
			: [];
	}
	// Along the edge, every place the outline comes in or goes out turns ink into none or back, so
	// what's inked is every other piece. Which way the outline runs isn't asked: two of its sides
	// that lie closer than they're drawn can come out in either order.
	const ends = stretches
		.flatMap((one) => [
			{ one, isStart: true, at: one.from },
			{ one, isStart: false, at: one.to },
		])
		.sort((a, b) => a.at - b.at);
	const gapAfter = (k: number) =>
		k === ends.length - 1 ? ends[0].at + whole - ends[k].at : ends[k + 1].at - ends[k].at;
	let widest = 0;
	for (let k = 1; k < ends.length; k++) {
		if (gapAfter(k) > gapAfter(widest)) {
			widest = k;
		}
	}
	const isInked = isRound(loop, onEdge(box, (ends[widest].at + gapAfter(widest) / 2) % whole));
	/** Whether the piece of the edge after an end is inked: known for the widest, so for them all. */
	const isInkedAfter = (k: number) => ((k - widest) % 2 === 0) === isInked;
	const placeOf = new Map(ends.map(({ one, isStart }, k) => [isStart ? one.nodes : one, k]));
	const left = new Set(stretches);
	const loops: TLoop[] = [];
	for (const first of stretches) {
		if (!left.has(first)) {
			continue;
		}
		const joined: TLoop = [];
		let one: IStretch = first;
		let isForward = true;
		while (left.delete(one)) {
			joined.push(...(isForward ? one.nodes : reversed(one.nodes)));
			const k: number = placeOf.get(isForward ? one : one.nodes) ?? 0;
			const isOn = isInkedAfter(k);
			const next: number = (k + (isOn ? 1 : ends.length - 1)) % ends.length;
			const start = ends[k].at;
			const far = isOn ? gapAfter(k) : gapAfter(next);
			const passed = corners
				.map(([place, x, y]) => ({
					off: (((isOn ? place - start : start - place) % whole) + whole) % whole,
					x,
					y,
				}))
				.filter(({ off }) => off > 1e-6 && off < far - 1e-6)
				.sort((a, b) => a.off - b.off);
			for (const { x, y } of passed) {
				joined.push(x, y, 0, 0, 0, 0);
			}
			one = ends[next].one;
			isForward = ends[next].isStart;
		}
		loops.push(joined);
	}
	return loops;
};

/** A place along a box's edge, from its first corner on. */
const onEdge = ({ minX, minY, maxX, maxY }: IBounds, at: number): TVec => {
	const [width, height] = [maxX - minX, maxY - minY];
	if (at < width) {
		return [minX + at, minY];
	}
	if (at < width + height) {
		return [maxX, minY + at - width];
	}
	return at < 2 * width + height
		? [maxX - (at - width - height), maxY]
		: [minX, maxY - (at - 2 * width - height)];
};

/** A line walked from its other end. */
const reversed = (line: TLoop) => {
	const back: TLoop = [];
	for (let i = line.length - NODE; i >= 0; i -= NODE) {
		back.push(line[i], line[i + 1], line[i + 4], line[i + 5], line[i + 2], line[i + 3]);
	}
	return back;
};

/** Whether an outline goes round a place, each of its curves taken as a few straight sides. */
const isRound = (loop: TLoop, [x, y]: TVec) => {
	const SIDES = 8;
	let inside = false;
	for (let i = 0; i < loop.length; i += NODE) {
		const b = (i + NODE) % loop.length;
		const [x0, y0, x3, y3] = [loop[i], loop[i + 1], loop[b], loop[b + 1]];
		const [x1, y1] = [x0 + loop[i + 4], y0 + loop[i + 5]];
		const [x2, y2] = [x3 + loop[b + 2], y3 + loop[b + 3]];
		let [xj, yj] = [x0, y0];
		for (let k = 1; k <= SIDES; k++) {
			const t = k / SIDES;
			const u = 1 - t;
			const [k0, k1, k2, k3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
			const xi = k0 * x0 + k1 * x1 + k2 * x2 + k3 * x3;
			const yi = k0 * y0 + k1 * y1 + k2 * y2 + k3 * y3;
			if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
				inside = !inside;
			}
			[xj, yj] = [xi, yi];
		}
	}
	return inside;
};

/** Outlines of one ink that can be laid down at once, over all those before. */
export interface IInkLayer {
	ink: number;
	loops: TLoop[];
}

/**
 * The inks in as few layers as they can be laid down in: each drop over the one it lies in, all of
 * a layer in one ink and none of them touching. A drop in ink of its own color doesn't show, so
 * what lies in it lies in the one around.
 */
export const layersOf = (inks: IInk[], waterInk: number): IInkLayer[] => {
	const shows = inks.map(() => true);
	const under = inks.map(() => -1);
	inks.forEach((one, i) => {
		const around = one.inside;
		const holder = around < 0 || shows[around] ? around : under[around];
		shows[i] = one.ink !== (holder < 0 ? waterInk : inks[holder].ink);
		under[i] = holder;
	});
	/** How many layers there still have to be from a drop on. */
	const height = inks.map(() => 1);
	for (let i = inks.length - 1; i >= 0; i--) {
		if (shows[i] && under[i] >= 0) {
			height[under[i]] = Math.max(height[under[i]], height[i] + 1);
		}
	}
	const waiting = new Set<number>();
	inks.forEach((_, i) => {
		if (shows[i]) {
			waiting.add(i);
		}
	});
	const layers: IInkLayer[] = [];
	while (waiting.size > 0) {
		const free = new Map<number, { drops: number[]; highest: number }>();
		for (const i of waiting) {
			if (under[i] >= 0 && waiting.has(under[i])) {
				continue;
			}
			const known = free.get(inks[i].ink) ?? { drops: [], highest: 0 };
			known.drops.push(i);
			known.highest = Math.max(known.highest, height[i]);
			free.set(inks[i].ink, known);
		}
		const [ink, { drops }] = [...free].reduce((best, one) =>
			one[1].highest > best[1].highest ||
			(one[1].highest === best[1].highest && one[1].drops.length > best[1].drops.length)
				? one
				: best,
		);
		for (const i of drops) {
			waiting.delete(i);
		}
		layers.push({ ink, loops: drops.map((i) => inks[i].loop) });
	}
	return layers;
};
