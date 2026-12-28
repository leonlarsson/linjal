import type { TOneLine } from "#/doc/patterns/oneLine/lineBends";
import type { TStretch } from "#/doc/patterns/oneLine/lineDashes";
import { contrastOn, mixColors } from "#/lib/color";
import { degToRad, mod, TAU, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { cornersOf } from "../shared/outlines";
import { markColorsOf } from "../shared/shares";

import { smoothStep } from "./lineAmounts";
import { amountsOf } from "./lineCarried";
import { A_HAIR } from "./lineDashes";
import { boxOfLine, type IOneLine } from "./oneLineCourse";

/** However thick it's asked for, so much of its room stays bare: it never touches itself. */
export const FULLEST = 0.95;

const COLOR_STEPS = 48;

const PULSE_STEPS = 80;

const MOST_DIMMED = 0.74;

const PULSE_SWELL = 0.3;

export interface ILook {
	color: string;
	width: number;
	pulse: number;
}

/** How much of the line is there: from where to where, as shares of its length. */
export const drawnPartOf = ({ drawnShare, drawShift }: TOneLine): TStretch => {
	const turn = mod(drawShift, 1);

	if (turn < 1e-6 || turn > 1 - 1e-6) {
		return [0, drawnShare];
	}

	// Never quite nothing: at its shortest it's a dot, where the pen would rest.
	return turn < 0.5
		? [drawnShare * Math.min(turn * 2, 1 - A_HAIR), drawnShare]
		: [0, drawnShare * Math.max(turn * 2 - 1, A_HAIR)];
};

/** How bright one lot of pulses is at a share of the line, from 0 to 1: comets, their tails behind. */
const pulseAt = (
	share: number,
	{ count, length, speed }: TOneLine["pulses"][number],
	flowShift: number,
	line: IOneLine,
) => {
	const way = speed < 0 ? 1 - share : share;
	const behind = mod(0.62 + flowShift * Math.abs(speed) - way * count, 1);
	// Its head is round, about as long as the line has room, and never blinks in at once.
	const head = Math.min((line.square * 1.2 * count) / line.length, 0.25);
	const ahead = 1 - behind;

	return ahead < head
		? smoothStep(1 - ahead / head)
		: Math.max(Math.exp((-3.4 * behind) / length) - Math.exp(-3.4 / length), 0);
};

export const lookOf = (options: TPattern, line: IOneLine) => {
	const { oneLine, colors, lineColor, colorOffset, flowShift } = options;
	const box = boxOfLine(options);
	const { thickness, evenWidth, nib, coloring, colorRuns } = oneLine;
	const marks = lineColor ? [lineColor] : markColorsOf(colors);
	const count = marks.length;
	const ground = colors[0];
	const focuses = amountsOf(options, box);
	const swelling = focuses.filter(({ focus }) => focus.swell !== 0);
	const pulses = oneLine.pulses.filter(({ strength }) => strength > 0);
	const hasPulses = pulses.length > 0;
	const pulseStrength = Math.max(0, ...pulses.map(({ strength }) => strength));
	const brightestAt = (share: number) =>
		pulses.reduce(
			(most, one) =>
				Math.max(
					most,
					(one.strength / pulseStrength) * pulseAt(share, one, options.flowShift, line),
				),
			0,
		);
	const turn = degToRad(options.angle);
	const along: TVec = [Math.cos(turn), Math.sin(turn)];
	const spans = cornersOf(box).map(([x, y]) => x * along[0] + y * along[1]);
	const [low, high] = [Math.min(...spans), Math.max(...spans)];
	const swells = oneLine.swells
		.filter(({ strength }) => strength > 0)
		.map(({ strength, spacing }) => ({
			strength,
			waves: Math.max(Math.round(line.length / line.square / spacing), 1),
			// As far as the short ones go in a turn of Flow, in whole swells.
			shift: flowShift * Math.max(Math.round(6 / spacing), 1),
		}));
	// The colors run from the first to the last and back again.
	// So there's no jump from the last to the first where they start over or a closed line meets itself.
	// Bands take them in turn.
	const isBanded = coloring === "bands";
	const ring = isBanded || count < 3 ? marks : [...marks, ...marks.slice(1, -1).reverse()];
	const around = ring.length;
	const isRound = line.isClosed && oneLine.drawnShare === 1;
	const reach = isBanded || isRound ? colorRuns : (colorRuns * (count - 1)) / around;
	const known = new Map<string, string>();
	const colorAt = (step: number, pulse: number) => {
		const key = `${step}|${pulse}`;
		const held = known.get(key);

		if (held) {
			return held;
		}

		const at = mod(step / COLOR_STEPS, around);
		const index = Math.floor(at);
		const own =
			isBanded || around === 1
				? ring[index]
				: mixColors(ring[index], ring[(index + 1) % around], at - index);
		// Off its pulses the line sinks towards the ground; at a pulse's head it's all but white.
		const share = pulse / PULSE_STEPS;
		const color = !hasPulses
			? own
			: share < 0.75
				? mixColors(mixColors(own, ground, pulseStrength * MOST_DIMMED), own, share / 0.75)
				: mixColors(own, contrastOn(ground), ((share - 0.75) / 0.25) * pulseStrength * 0.6);
		known.set(key, color);

		return color;
	};
	const base = line.square;
	/** Where its squares are far from square, the line is thinner, or it all but fills the narrow way. */
	const oblong = Math.min(line.roomShare / 0.8, 1);
	/** The width without what runs along it: where companions and dots take theirs from. */
	const plainWidth = (room: number) =>
		oblong * thickness * room ** (1 - evenWidth) * (base * line.finest) ** evenWidth;
	const at: TLookAt = (share, place, room, way) => {
		let round = 0;

		if (count > 1) {
			if (coloring === "length" || coloring === "bands") {
				round = share * reach;
			} else if (coloring === "place") {
				const off = (place[0] * along[0] + place[1] * along[1] - low) / Math.max(high - low, 1e-6);
				round = off * ((colorRuns * (count - 1)) / around);
			} else if (coloring === "focus") {
				const much = Math.max(0, ...focuses.map(({ amountAt }) => amountAt(place)));
				round = much * ((colorRuns * (count - 1)) / around);
			}

			round += colorOffset;
		}

		const raw = mod(round, 1) * around * COLOR_STEPS;
		const step = isBanded
			? Math.floor(raw / COLOR_STEPS + A_HAIR) * COLOR_STEPS
			: Math.round(raw + A_HAIR);
		const pulse = hasPulses ? brightestAt(share) : 0;
		let much = 1;

		for (const { focus, amountAt } of swelling) {
			much *=
				focus.swell > 0
					? 1 + focus.swell * 2 * amountAt(place)
					: 1 + focus.swell * 0.94 * amountAt(place);
		}

		for (const { strength, waves, shift } of swells) {
			const wave = 0.5 + 0.5 * Math.cos(TAU * (share * waves - shift));
			much *= 1 - strength * 0.92 * (1 - wave);
		}

		if (nib > 0) {
			const [onto, by] = [
				way[0] * along[0] + way[1] * along[1],
				way[1] * along[0] - way[0] * along[1],
			];
			much *= Math.hypot(by, onto * (1 - nib * 0.92));
		}

		const plain = plainWidth(room) * much;
		const wide = hasPulses
			? plain * (1 + pulseStrength * PULSE_SWELL * (1.5 * pulse - 0.5))
			: plain;
		const pulseStep = Math.round(pulse * PULSE_STEPS);

		return {
			color: colorAt(step % (around * COLOR_STEPS), pulseStep),
			pulse: pulseStep,
			width: Math.max(Math.min(wide, room * line.roomShare * FULLEST), 0.1),
		};
	};
	const runs = Math.max(reach, 1 / around) * around * COLOR_STEPS;
	const isPlaced = (coloring === "place" || coloring === "focus") && count > 1;
	const finest = Math.max(base * 0.3, 3);
	const step = Math.min(
		count > 1 && (coloring === "length" || coloring === "bands")
			? coloring === "bands"
				? finest * 1.5
				: Math.max(line.length / runs, finest)
			: Number.POSITIVE_INFINITY,
		hasPulses || isPlaced || swelling.length > 0 ? finest : Number.POSITIVE_INFINITY,
		...oneLine.swells
			.filter(({ strength }) => strength > 0)
			.map(({ spacing }) => Math.max((spacing * base) / 24, finest)),
	);
	const isManyColored =
		hasPulses ||
		(count > 1 && coloring !== "single" && (coloring !== "focus" || focuses.length > 0));

	return { at, step, plainWidth, isManyColored };
};

export type TLookAt = (share: number, place: TVec, room: number, way: TVec) => ILook;
