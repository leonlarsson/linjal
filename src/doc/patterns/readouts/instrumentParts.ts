import { type READOUT_INSTRUMENTS } from "#/doc/patterns/readouts/readoutSchema";
import { lerp, TAU, type TVec } from "#/lib/math";

import { type IRect, type TPen } from "../shared/pen";

/** The instruments of Readouts. */

export type TInstrument = (typeof READOUT_INSTRUMENTS)[number];

export interface IInks {
	ground: string;
	ink: string;
	mid: string;
	faint: string;
	accent: string;
	tint: string;
}

export interface IFact {
	label: string;
	value: string;
	isLive?: boolean;
}

export interface ISheet {
	pen: TPen;
	box: IRect;
	/** How far round the loop it is: 0 and 1 are one. */
	time: number;
	seed: number;
	inks: IInks;
	detail: number;
	accentShare: number;
	thin: number;
	type: number;
	hasWords: boolean;
}

export interface IInstrument {
	title: string;
	code: string;
	isRound: boolean;
	draw: (sheet: ISheet) => IFact[];
}

export const count = (from: number, to: number, detail: number) =>
	Math.round(lerp(from, to, detail));

export const fixed = (value: number, digits = 2) =>
	(Math.abs(value) < 0.5 / 10 ** digits ? 0 : value).toFixed(digits);

export const padded = (value: number, length = 3) =>
	String(Math.round(value)).padStart(length, "0");

export const middleIn = ({ x, y, width, height }: IRect): TVec => [x + width / 2, y + height / 2];

export const reachIn = ({ width, height }: IRect) => Math.min(width, height) / 2;

export const spanOf = (from: number, to: number, pieces: number, at: (share: number) => TVec) =>
	Array.from({ length: pieces + 1 }, (_, i) => at(lerp(from, to, i / pieces)));

/** A smooth line of chance that comes back after a loop, about -1 to 1. */
export const swaying = (random: () => number, waves = 5, most = 4) => {
	const parts = Array.from({ length: waves }, (_, i) => ({
		often: (i + 1) * (0.7 + random() * 0.6),
		size: 1 / (1 + i * 0.8),
		from: random() * TAU,
		laps: (random() < 0.5 ? -1 : 1) * (1 + Math.floor(random() * Math.min(i + 1, most))),
	}));
	const whole = parts.reduce((sum, { size }) => sum + size, 0) * 0.62;

	return (at: number, time: number) =>
		parts.reduce(
			(sum, { often, size, from, laps }) =>
				sum + size * Math.sin(often * at * TAU + from + laps * time * TAU),
			0,
		) / whole;
};

/** Short lines round a circle, every so many of them longer. */
export const ticksRound = (
	{ pen, inks, thin }: ISheet,
	[cx, cy]: TVec,
	radius: number,
	amount: number,
	every: number,
	long: number,
	turn = 0,
) => {
	for (let i = 0; i < amount; i++) {
		const angle = (i / amount) * TAU + turn;
		const isLong = i % every === 0;
		const inner = radius - (isLong ? long : long * 0.45);
		pen.line(
			[
				[cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner],
				[cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius],
			],
			{ color: isLong ? inks.ink : inks.mid, width: thin },
		);
	}
};

export const turned = ([x, y, z]: number[], across: number, over: number) => {
	const [cosA, sinA, cosO, sinO] = [
		Math.cos(across),
		Math.sin(across),
		Math.cos(over),
		Math.sin(over),
	];
	const [x1, z1] = [x * cosA + z * sinA, z * cosA - x * sinA];

	return [x1, y * cosO - z1 * sinO, z1 * cosO + y * sinO];
};
