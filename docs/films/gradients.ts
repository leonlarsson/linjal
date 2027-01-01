import type { IFilm } from "../../scripts/film/film";
import { type IHand, pulledBy } from "../../scripts/film/hand";
import { READY_GRADIENTS } from "../../src/editor/gradients/readyGradients";

const SIZE = { width: 1080, height: 1230 };
/** One bar of the music, which each picture comes in on. */
const BAR = 2;

const gradientOf = (id: string) => {
	const found = READY_GRADIENTS.find((ready) => ready.id === id);

	if (!found) {
		throw new Error(`There's no gradient ${id}.`);
	}

	return found.gradient;
};

const silkHand: IHand = {
	start: [930, 1020],
	moves: [
		{ from: 0.2, until: 0.6, to: [760, 560], bow: 0.12 },
		{ from: 0.68, until: 1.5, to: [330, 860], bow: -0.3, isPressed: true },
		{ from: 1.6, until: 1.95, to: [420, 330], bow: -0.1 },
		{ from: 2.03, until: 2.85, to: [800, 640], bow: 0.35, isPressed: true },
	],
};

const metalHand: IHand = {
	start: [180, 1080],
	moves: [
		{ from: 0.2, until: 0.65, to: [250, 380], bow: 0.1 },
		{ from: 0.75, until: 1.6, to: [840, 560], bow: 0.35, isPressed: true },
		{ from: 1.62, until: 2.75, to: [330, 860], bow: 0.35, isPressed: true },
	],
};

const metal = gradientOf("blue-mirror");
const silk = gradientOf("royal-robe");

/** Gradients to a beat, two of them stirred by a cursor. */
export const film: IFilm = {
	width: 1080,
	height: 1350,
	framesPerSecond: 60,
	plainSeconds: 0,
	finishedSeconds: 0,
	slideSeconds: 0,
	morphSeconds: 1.1,
	shots: [
		{
			gradient: silk,
			names: ["Gradients", "Silk"],
			seconds: 2 * BAR,
			speed: 0.5,
			hand: silkHand,
			changed: pulledBy(silk, silkHand, SIZE, { kind: "stir", reach: 0.6 }),
		},
		{
			gradient: gradientOf("cloudbreak"),
			names: ["Gradients", "Clouds"],
			seconds: 2 * BAR,
		},
		{
			gradient: gradientOf("taxi-home"),
			names: ["Gradients", "Rain on glass"],
			seconds: 2 * BAR,
			speed: 1.4,
		},
		{
			gradient: gradientOf("violet-sky"),
			names: ["Gradients", "Northern lights"],
			seconds: BAR,
			speed: 2.4,
		},
		{
			gradient: metal,
			names: ["Gradients", "Liquid metal"],
			seconds: 2 * BAR,
			speed: 1.2,
			hand: metalHand,
			changed: pulledBy(metal, metalHand, SIZE, { kind: "stir", reach: 0.45 }),
		},
		{
			gradient: gradientOf("sun-through-cloud"),
			names: ["Gradients", "Clouds"],
			seconds: 2 * BAR,
			speed: 1.6,
		},
		{
			gradient: gradientOf("opera-curtain"),
			names: ["Gradients", "Red silk"],
			seconds: 2 * BAR,
			speed: 1.5,
		},
		{
			gradient: gradientOf("dahlia"),
			names: ["Gradients", "Petals"],
			seconds: BAR,
			speed: 2.2,
		},
		{
			gradient: gradientOf("blue-maelstrom"),
			names: ["Gradients", "Whirl"],
			seconds: BAR,
			speed: 2.2,
		},
		{
			gradient: gradientOf("fighting-fish"),
			names: ["Gradients", "Feathers"],
			seconds: BAR,
			speed: 2.2,
		},
	],
};
