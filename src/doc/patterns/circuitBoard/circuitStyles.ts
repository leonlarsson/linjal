import {
	CIRCUIT_STYLES,
	CircuitPartSchema,
	type TCircuitBoard,
	type TCircuitPart,
	type TCircuitStyle,
} from "#/doc/patterns/circuitBoard/circuitSchema";
import { thousandths } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { type TLatticeName } from "../shared/lattice";

interface ICircuitLook {
	label: string;
	corners?: TLatticeName;
	chips: "scattered" | "middle" | "rows" | "none";
	isRound?: boolean;
	pull?: "out" | "along" | "round";
	setsOff?: "side" | "middle";
	fullness?: number;
	length?: number;
	straightness?: number;
	togetherness?: number;
	windings?: number;
}

export const CIRCUITS: Record<TCircuitStyle, ICircuitLook> = {
	board: { label: "Board", chips: "scattered" },
	processor: { label: "Processor", chips: "middle", pull: "out", length: 1.6 },
	round: { label: "Round chip", chips: "middle", isRound: true, pull: "out", length: 1.6 },
	modules: { label: "Modules", chips: "rows", length: 0.7 },
	traces: { label: "Traces alone", chips: "none", length: 1.2 },
	bus: {
		label: "Bus",
		chips: "none",
		pull: "along",
		setsOff: "side",
		length: 6,
		straightness: 0.2,
		togetherness: 0.3,
	},
	ribbon: {
		label: "Ribbon",
		chips: "none",
		pull: "out",
		setsOff: "middle",
		length: 5,
		togetherness: 0.4,
	},
	vortex: { label: "Vortex", chips: "middle", isRound: true, pull: "round", length: 3 },
	windings: { label: "Windings", chips: "none", windings: 1, length: 3 },
	streets: { label: "Square corners", chips: "scattered", corners: "square", length: 1.2 },
	honey: { label: "Six ways", chips: "none", corners: "hex", length: 1.3 },
	calm: {
		label: "A few traces",
		chips: "none",
		pull: "along",
		setsOff: "side",
		length: 4,
		fullness: -0.6,
		straightness: 0.3,
		togetherness: 0.4,
	},
};

export const styleOfCircuit = (variant: string) =>
	CIRCUITS[CIRCUIT_STYLES.find((one) => one === variant) ?? "board"];

export const CIRCUIT_NAMES = CIRCUIT_STYLES.map((value) => ({
	value,
	label: CIRCUITS[value].label,
	...(CIRCUITS[value].chips === "none" && {
		leavesOut: { count: "This style has no chips of its own. Add some under Parts." },
	}),
}));

export const CIRCUIT_PART_NAMES: Record<TCircuitPart["kind"], string> = {
	chip: "Chip",
	round: "Round chip",
	strip: "Connector",
	hole: "Hole",
	bare: "Bare board",
};

/** A new part of a kind, in the middle of the picture. */
export const newCircuitPart = (id: string, kind: TCircuitPart["kind"]): TCircuitPart =>
	CircuitPartSchema.parse({
		id,
		kind,
		...(kind === "strip" && { size: 0.08, stretch: 5 }),
		...(kind === "hole" && { size: 0.1 }),
	});

/** A random look of Circuit board: a style as it is most of the time, often with one odd thing. */
export const circuitLook = <T extends Omit<TPattern, "box">>(
	thrown: T,
	sets: { name: string; colors: string[] }[],
	random: () => number,
): T => {
	const [kind, dealt, isOwn, large, odd, much, turned, chips, wide, how, round, glows] = Array.from(
		{ length: 12 },
		random,
	);
	const variant = CIRCUIT_STYLES[Math.floor(kind * CIRCUIT_STYLES.length)];
	const colors = isOwn < 0.9 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors;
	const bare = { padSize: 0, partShare: 0, lightShare: 0 };
	const oddities: Partial<TCircuitBoard>[] = [
		{ mirror: much < 0.5 ? "sides" : "four" },
		{ mirror: "four" },
		{ bulge: thousandths(much < 0.5 ? 0.3 + much : -0.1 - much * 0.5) },
		{ melt: thousandths(0.15 + much * 0.5), cornerRounding: 0.6 },
		{ relief: thousandths(0.4 + much * 0.5) },
		{ traceStyle: "hollow", traceWidth: 0.6 },
		{ traceColoring: "bundles", cornerRounding: 1, traceWidth: 0.55 },
		{ ...bare, traceColoring: "across", cornerRounding: 1, traceWidth: 0.8 },
		{ ...bare, traceColoring: "lengths", cornerRounding: 1, traceWidth: 0.7 },
		{ viaShare: 1, fullness: 0.25, togetherness: 1 },
		{ corners: "square" },
		{ corners: "hex" },
		{ windings: thousandths(0.2 + much * 0.4) },
		{ chipDetail: 1 },
	];

	return {
		...thrown,
		variant,
		size: Math.round(15 + large ** 1.7 * 27),
		count: 1 + Math.floor(chips * (variant === "modules" ? 14 : variant === "board" ? 6 : 4)),
		angle: turned < 0.7 ? 0 : [45, 90, -45, 30, 180][Math.floor(turned * 997) % 5],
		hasLines: false,
		colors,
		circuitBoard: {
			...thrown.circuitBoard,
			traceWidth: thousandths(0.2 + wide * 0.2),
			cornerRounding: round < 0.3 ? thousandths(round / 0.3) : 0,
			lightShare: thousandths(how * 0.5),
			glow: thousandths(0.5 + glows * 0.7),
			...(odd < 0.55 ? oddities[Math.floor((odd / 0.55) * oddities.length)] : {}),
		},
	};
};
