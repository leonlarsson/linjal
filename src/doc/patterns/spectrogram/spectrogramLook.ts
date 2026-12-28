import { type TPattern } from "#/doc/patterns/patternSchema";
import {
	MOST_SPECTROGRAM_VOICES,
	SPECTROGRAM_SOUNDS,
	SpectrogramSchema,
	SpectrogramVoiceSchema,
} from "#/doc/patterns/spectrogram/spectrogramSchema";
import { clamp, seededRandom } from "#/lib/math";

import type { TPatternOptions } from "../shared/parts";

import type { TSpectrogramVoice } from "./spectrogramSound";

/**
 * What a Spectrogram is given: the sounds each style is made of and where its seed puts them,
 * what one more sound is like, and what a random throw makes.
 */

type TSpectrogram = TPattern["spectrogram"];
type TWanted = Partial<Omit<TSpectrogramVoice, "id">>;

const thousandths = (value: number) => Math.round(value * 1000) / 1000;

/** What a style is dealt by. */
const throwsOf = (seed: number) => {
	const random = seededRandom(seed);
	const between = (from: number, to: number) => thousandths(from + random() * (to - from));
	const whole = (from: number, to: number) => Math.floor(from + random() * (to - from + 1));
	const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)];
	const chance = (share: number) => random() < share;

	return { between, whole, pick, chance };
};

type TThrows = ReturnType<typeof throwsOf>;

/** From where a sound starts and how long it lasts to where its middle is. */
const lasting = (from: number, length: number) => ({
	x: thousandths(from + length / 2),
	length: thousandths(length),
});

/** A sentence: words of a few vowels each, the hiss of an s or a t before some, and silence. */
const spoken = ({ between, whole, pick, chance }: TThrows): TWanted[] => {
	const sounds: TWanted[] = [];
	const lowest = between(0.03, 0.05);
	let at = between(0.03, 0.09);
	const end = between(0.9, 0.97);
	let isFirst = true;

	while (at < end - 0.09) {
		if (chance(isFirst ? 0.75 : 0.6)) {
			const length = between(0.03, 0.06);
			sounds.push({
				sound: "hiss",
				...lasting(at, length),
				y: between(0.1, 0.38),
				reach: between(0.4, 0.75),
				breath: between(0.15, 0.4),
				strength: between(0.8, 1),
			});
			at += length + between(0.004, 0.018);
		}

		// One word of the sentence is held, the rest go by.
		const vowels = isFirst ? 1 : whole(1, 2);

		for (let i = 0; i < vowels && at < end - 0.05; i++) {
			const length = Math.min(isFirst ? between(0.22, 0.34) : between(0.09, 0.22), end - at);
			sounds.push({
				sound: "voice",
				...lasting(at, length),
				y: thousandths(1 - lowest * between(0.85, 1.25)),
				curve: pick(isFirst ? ["arch", "arch", "song"] : ["arch", "slide", "song", "hook"]),
				bend: between(0.35, 0.8) * (chance(0.4) ? -0.7 : 1),
				echoes: whole(26, 34),
				echoFade: 0.12,
				resonance: 0.9,
				breath: between(0.25, 0.45),
				wobble: chance(0.25) ? between(0.1, 0.3) : 0,
				strength: between(0.9, 1.05),
			});
			at += length + between(0.004, 0.02);
		}

		at += between(0.04, 0.12);
		isFirst = false;
	}

	return sounds;
};

/** A bird on a branch: a few phrases, each a figure of its own, and another bird far off. */
const sung = ({ between, whole, pick, chance }: TThrows): TWanted[] => {
	const sounds: TWanted[] = [];
	const own = { echoes: 2, echoFade: between(0.55, 0.85), breath: 0.3 };
	const home = between(0.6, 0.76);
	let at = between(0.04, 0.1);
	let last = "";

	while (at < 0.9) {
		const figure = pick(
			["trill", "hook", "song", "chirps", "warble", "whistle"].filter((one) => one !== last),
		);
		last = figure;
		const y = thousandths(clamp(home + between(-0.12, 0.1), 0.2, 0.86));
		const [length, made]: [number, TWanted] = {
			trill: (): [number, TWanted] => {
				const repeats = whole(5, 11);

				return [
					repeats * between(0.026, 0.042),
					{ repeats, repeatGap: 0.4, curve: "arch", bend: between(0.6, 1.1), thickness: 2.6 },
				];
			},
			hook: (): [number, TWanted] => [
				between(0.1, 0.19),
				{ curve: "hook", bend: between(0.7, 1.3), thickness: 3.2 },
			],
			song: (): [number, TWanted] => [
				between(0.16, 0.28),
				{ curve: "song", bend: between(0.5, 0.95), thickness: 3 },
			],
			chirps: (): [number, TWanted] => {
				const repeats = whole(3, 5);

				return [
					repeats * between(0.03, 0.05),
					{ repeats, repeatGap: 0.35, curve: "slide", bend: -between(0.7, 1.4), thickness: 3 },
				];
			},
			warble: (): [number, TWanted] => [
				between(0.1, 0.18),
				{
					curve: "level",
					bend: 0.3,
					wobble: between(0.6, 1),
					wobblePace: between(4, 8),
					thickness: 2.4,
				},
			],
			whistle: (): [number, TWanted] => [
				between(0.1, 0.17),
				{ curve: pick(["arch", "slide"]), bend: between(-0.4, 0.4), thickness: 3.2 },
			],
		}[figure as "trill"]();
		const fits = Math.min(length, 0.97 - at);
		sounds.push({ sound: "call", ...lasting(at, fits), y, ...own, ...made });
		at += fits + between(0.03, 0.09);
	}

	if (chance(0.7)) {
		const repeats = whole(3, 6);
		sounds.push({
			sound: "call",
			...lasting(between(0.1, 0.5), between(0.3, 0.45)),
			y: between(0.14, 0.26),
			repeats,
			repeatGap: 0.7,
			curve: pick(["slide", "arch"]),
			bend: between(-0.3, 0.3),
			strength: 0.42,
			thickness: 1.4,
		});
	}

	return sounds;
};

/** Something large in deep water: long slow glides that lie over each other. */
const deep = ({ between, whole, pick, chance }: TThrows): TWanted[] => {
	const sounds: TWanted[] = [];
	let at = between(-0.02, 0.06);
	let isLow = chance(0.5);

	while (at < 0.8) {
		const length = between(0.26, 0.48);
		const height = isLow ? between(0.06, 0.13) : between(0.2, 0.32);
		sounds.push({
			sound: "glide",
			...lasting(at, length),
			y: thousandths(1 - height),
			curve: pick(["song", "arch", "song", "hook"]),
			bend: between(0.5, 1) * (chance(0.4) ? -1 : 1),
			echoes: isLow ? whole(6, 9) : whole(2, 4),
			echoFade: between(0.04, 0.16),
			resonance: 0.55,
			breath: 0.4,
			thickness: isLow ? between(2, 3) : between(2.8, 3.8),
			strength: between(0.95, 1.1),
		});
		at += length * between(0.72, 1.05);
		isLow = !isLow;
	}

	if (chance(0.5)) {
		// Clicks, as they look for the bottom.
		const repeats = whole(9, 18);
		sounds.push({
			sound: "beat",
			...lasting(between(0.1, 0.6), between(0.14, 0.3)),
			y: between(0.3, 0.45),
			repeats,
			repeatGap: 0.7,
			reach: between(0.5, 0.8),
			breath: 1,
			strength: 0.62,
		});
	}

	return sounds;
};

/** Where in a bar of sixteen the low drum falls. */
const KICKS = [
	[0, 8],
	[0, 3, 8, 10],
	[0, 6, 10],
	[0, 4, 8, 12],
	[0, 7, 8, 14],
	[0, 3, 6, 11],
];

/** A bar of drums: low ones, two loud ones across all pitches, and something thin that keeps time. */
const drummed = ({ between, whole, pick, chance }: TThrows): TWanted[] => {
	const step = 1 / 16;
	const start = 0.008;
	const kick = pick(KICKS);
	const sounds: TWanted[] = kick.map((at) => ({
		sound: "beat",
		...lasting(start + at * step, step * between(1.4, 2)),
		y: 0.955,
		reach: between(0.16, 0.24),
		breath: 0.25,
		bend: between(1.3, 2),
		echoes: 2,
		thickness: 2,
		strength: at === 0 ? 1.1 : between(0.85, 1),
	}));

	for (const at of chance(0.7) ? [4, 12] : [8]) {
		sounds.push({
			sound: "beat",
			...lasting(start + at * step, step * between(2, 2.8)),
			y: between(0.5, 0.7),
			reach: between(0.75, 1),
			breath: 0.85,
			bend: 0.4,
			thickness: 1.4,
			strength: between(0.95, 1.1),
		});
	}

	const often = pick([8, 16, 16]);
	sounds.push({
		sound: "beat",
		...lasting(start, 1),
		y: between(0.03, 0.1),
		repeats: often,
		repeatGap: often === 8 ? 0.72 : 0.5,
		reach: between(0.26, 0.42),
		breath: 1,
		strength: between(0.55, 0.7),
	});

	if (chance(0.75)) {
		// One of them is let ring.
		sounds.push({
			sound: "beat",
			...lasting(start + pick([6, 10, 14]) * step, step * between(2.6, 4)),
			y: 0.1,
			reach: between(0.5, 0.75),
			breath: 1,
			strength: between(0.62, 0.8),
		});
	}

	if (chance(0.6)) {
		// Three that go down, one after the other.
		const from = pick([9, 13]);

		for (let i = 0; i < 3; i++) {
			sounds.push({
				sound: "beat",
				...lasting(start + (from + i) * step, step * 1.5),
				y: thousandths(0.8 + i * 0.05),
				reach: 0.1,
				breath: 0.1,
				bend: 0.6,
				echoes: whole(2, 3),
				echoFade: 0.3,
				thickness: 1.8,
				strength: 0.9,
			});
		}
	}

	return sounds;
};

/** Chords as shares of the height, low notes first. */
const CHORDS = [
	[0.036, 0.045, 0.054],
	[0.032, 0.0405, 0.048],
	[0.036, 0.0432, 0.054],
	[0.027, 0.0405, 0.0506],
	[0.03, 0.0379, 0.0455],
];

/** A few players: chords held one after another, and one line of its own that climbs over them. */
const bowed = ({ between, whole, pick, chance }: TThrows): TWanted[] => {
	const sounds: TWanted[] = [];
	const count = whole(2, 4);
	const pitched = between(0.9, 1.15);

	for (let i = 0; i < count; i++) {
		const length = 1 / count;

		for (const [j, note] of pick(CHORDS).entries()) {
			sounds.push({
				sound: "string",
				...lasting(i * length + j * 0.006, length * between(0.9, 0.99)),
				y: thousandths(1 - note * pitched),
				curve: "level",
				bend: 0.3,
				echoes: 26,
				echoFade: between(0.14, 0.22),
				wobble: between(0.06, 0.16),
				wobblePace: between(1.6, 2.6),
				resonance: 0.8,
				breath: 0.12,
				thickness: 0.8,
				strength: between(0.68, 0.8),
			});
		}
	}

	if (chance(0.8)) {
		const from = between(0.08, 0.3);
		sounds.push({
			sound: "glide",
			...lasting(from, between(0.45, 0.62)),
			y: thousandths(1 - between(0.1, 0.18)),
			curve: pick(["slide", "arch", "song"]),
			bend: between(1.1, 1.9),
			echoes: 2,
			echoFade: 0.4,
			wobble: between(0.1, 0.25),
			wobblePace: 1.6,
			thickness: 2.4,
			strength: 1.15,
		});
	}

	return sounds;
};

/** A stretch of the dial: stations that never stop, some that tap, blocks of data, a sweep across. */
const tuned = ({ between, whole, pick, chance }: TThrows): TWanted[] => {
	const sounds: TWanted[] = [];
	// Every station has a place on the dial to itself.
	const places = Array.from({ length: 9 }, (_, i) => 0.07 + (i * 0.86) / 8);
	const taken = () => {
		const [place] = places.splice(whole(0, places.length - 1), 1);

		return thousandths(place + between(-0.02, 0.02));
	};
	sounds.push({
		sound: "signal",
		x: 0.5,
		length: 1,
		y: taken(),
		curve: "level",
		bend: 0.3,
		echoes: pick([7, 9, 11]),
		echoFade: between(0.2, 0.4),
		thickness: 1.1,
	});
	sounds.push({
		sound: "signal",
		x: 0.5,
		length: 1,
		y: taken(),
		curve: "wave",
		bend: between(0.01, 0.05),
		wobble: chance(0.4) ? 0.04 : 0,
		wobblePace: 3,
		echoes: 1,
		thickness: between(0.8, 1.4),
		strength: between(0.7, 1),
	});

	for (let i = whole(1, 2); i > 0; i--) {
		sounds.push({
			sound: "signal",
			x: 0.5,
			length: 1,
			y: taken(),
			repeats: whole(24, 56),
			repeatGap: 0.2,
			curve: "level",
			bend: 0.3,
			echoes: pick([1, 1, 3]),
			thickness: between(1, 1.6),
		});
	}

	for (let i = whole(2, 4); i > 0; i--) {
		const isBurst = chance(0.4);
		const length = isBurst ? between(0.16, 0.5) : between(0.12, 0.3);
		sounds.push({
			sound: "data",
			...lasting(between(0.02, 0.96 - length), length),
			y: taken(),
			reach: between(0.05, 0.13),
			breath: between(0.35, 0.7),
			...(isBurst && { repeats: whole(3, 9), repeatGap: between(0.2, 0.5) }),
		});
	}

	const down = chance(0.5) ? -1 : 1;
	sounds.push({
		sound: "signal",
		...lasting(between(0.05, 0.3), between(0.45, 0.65)),
		y: down > 0 ? between(0.9, 0.96) : between(0.08, 0.2),
		curve: "slide",
		bend: down * between(2.4, 3),
		echoes: 1,
		thickness: 1.3,
		strength: between(0.75, 0.95),
	});

	return sounds;
};

/** How a style sounds in the room it's in: what a throw and another style bring along. */
type TRoom = Pick<TSpectrogram, "tailLength" | "noiseStrength">;

interface IStyle {
	deals: (throws: TThrows) => TWanted[];
	room: TRoom;
}

const STYLES = {
	voice: { deals: spoken, room: { tailLength: 0.04, noiseStrength: 0.15 } },
	birdsong: { deals: sung, room: { tailLength: 0.03, noiseStrength: 0.25 } },
	whale: { deals: deep, room: { tailLength: 0.2, noiseStrength: 0.4 } },
	drums: { deals: drummed, room: { tailLength: 0.03, noiseStrength: 0.1 } },
	strings: { deals: bowed, room: { tailLength: 0.12, noiseStrength: 0.15 } },
	radio: { deals: tuned, room: { tailLength: 0, noiseStrength: 0.7 } },
} satisfies Record<string, IStyle>;

type TStyle = keyof typeof STYLES;

const styleOf = (variant: string): IStyle => STYLES[variant as TStyle] ?? STYLES.voice;

/** The room a style is in, where a link names the style alone. */
export const roomOfStyle = (variant: string): TRoom => styleOf(variant).room;

type TThrown = Omit<TPatternOptions, "box">;

/** Another style, in its own room unless somebody changed that of the last. */
export const withSpectrogramStyle = <T extends TThrown>(settings: T, variant: string): T => {
	const { spectrogram } = settings;
	const [last, next] = [roomOfStyle(settings.variant), roomOfStyle(variant)];

	return {
		...settings,
		variant,
		spectrogram: {
			...spectrogram,
			...(spectrogram.tailLength === last.tailLength && { tailLength: next.tailLength }),
			...(spectrogram.noiseStrength === last.noiseStrength && {
				noiseStrength: next.noiseStrength,
			}),
		},
	};
};

/** What the sounds are dealt by. */
type TDealtBy = Pick<TPatternOptions, "seed" | "variant" | "spectrogram">;

/** The sounds a seed puts in, each lane its own. */
export const dealtVoices = ({ seed, variant, spectrogram }: TDealtBy): TSpectrogramVoice[] => {
	const { laneCount } = spectrogram;
	const { deals } = styleOf(variant);

	return Array.from({ length: laneCount }, (_, lane) =>
		deals(throwsOf(seed * 7919 + lane * 104729 + 31))
			.slice(0, Math.floor(MOST_SPECTROGRAM_VOICES / laneCount))
			.map((voice) => ({ ...voice, y: thousandths((lane + (voice.y ?? 0.5)) / laneCount) })),
	)
		.flat()
		.map((voice, i) =>
			SpectrogramVoiceSchema.parse({ ...voice, x: clamp(voice.x ?? 0.5, 0, 1), id: `v${i + 1}` }),
		);
};

/** The sounds in one: somebody's own, or what the seed deals. */
export const voicesIn = (settings: TDealtBy): TSpectrogramVoice[] =>
	settings.spectrogram.dealsVoices ? dealtVoices(settings) : settings.spectrogram.voices;

const SOUND_NAMES: Record<TSpectrogramVoice["sound"], string> = {
	call: "Call",
	voice: "Voice",
	glide: "Glide",
	string: "String",
	beat: "Beat",
	hiss: "Hiss",
	signal: "Signal",
	data: "Data",
};

export const soundNameOf = ({ sound }: Pick<TSpectrogramVoice, "sound">) => SOUND_NAMES[sound];

/** What can be added, by what its button says. */
export const SOUND_ADDS = SPECTROGRAM_SOUNDS.map((value) => ({ value, label: SOUND_NAMES[value] }));

/** What each sound is like when it's put in by hand. */
const NEW_SOUNDS: Record<TSpectrogramVoice["sound"], TWanted> = {
	call: { length: 0.16, curve: "hook", bend: 1, echoes: 2, echoFade: 0.7, thickness: 3 },
	voice: {
		...{ length: 0.24, curve: "arch", bend: 0.6, echoes: 28, echoFade: 0.12 },
		...{ resonance: 0.9, breath: 0.35 },
	},
	glide: {
		...{ length: 0.4, curve: "arch", bend: 0.8, echoes: 4, echoFade: 0.1 },
		...{ resonance: 0.55, breath: 0.4, thickness: 3, strength: 1.05 },
	},
	string: {
		...{ length: 0.34, curve: "level", bend: 0.3, echoes: 26, echoFade: 0.18 },
		...{ wobble: 0.12, resonance: 0.8, breath: 0.12, thickness: 0.9 },
	},
	beat: { length: 0.14, reach: 0.4, breath: 0.6, bend: 1.4, echoes: 2, thickness: 1.8 },
	hiss: { length: 0.06, reach: 0.6, breath: 0.35 },
	signal: { length: 0.6, curve: "level", bend: 0.3, repeats: 24, repeatGap: 0.2, thickness: 1.4 },
	data: { length: 0.2, reach: 0.1, breath: 0.5 },
};

/** How far down each is put when it isn't put anywhere: where it sounds the most like itself. */
const USUAL_HEIGHTS: Record<TSpectrogramVoice["sound"], number> = {
	...{ call: 0.5, voice: 0.96, glide: 0.84, string: 0.955 },
	...{ beat: 0.6, hiss: 0.3, signal: 0.25, data: 0.4 },
};

/** One more sound, at a place or where the others leave the most time free. */
export const newVoice = (settings: TDealtBy, id: string, what?: string): TSpectrogramVoice => {
	const voices = voicesIn(settings);
	const own = voices.at(0)?.sound ?? "call";
	const sound = SPECTROGRAM_SOUNDS.find((one) => one === what) ?? own;
	const { laneCount } = settings.spectrogram;
	const roomAt = (x: number) =>
		Math.min(...voices.map((one) => Math.abs(one.x - x) - one.length / 2), 1);
	const free = [0.5, 0.2, 0.8, 0.35, 0.65, 0.08, 0.92].reduce((best, x) =>
		roomAt(x) > roomAt(best) + 0.01 ? x : best,
	);

	return SpectrogramVoiceSchema.parse({
		...NEW_SOUNDS[sound],
		id,
		sound,
		x: free,
		y: thousandths(USUAL_HEIGHTS[sound] / laneCount),
	});
};

/** What's in its small picture where it's picked: one word, of few echoes. */
export const PICTURED_SPECTROGRAM = SpectrogramSchema.parse({
	dealsVoices: false,
	voices: [
		{
			...{ id: "v1", sound: "voice", x: 0.56, y: 0.9, length: 0.72, curve: "arch", bend: 0.75 },
			...{ echoes: 12, echoFade: 0.06, resonance: 0.6, breath: 0.15, thickness: 2.2 },
		},
		{ id: "v2", sound: "hiss", x: 0.1, y: 0.3, length: 0.11, reach: 0.7, breath: 0.4 },
	],
	noiseStrength: 0,
});

/** The styles as often as each is thrown. */
const THROWN_STYLES: TStyle[] = [
	...(["voice", "voice", "voice", "birdsong", "birdsong", "birdsong", "whale", "whale"] as const),
	...(["whale", "drums", "drums", "strings", "strings", "radio"] as const),
];

/** A throw with its sounds, the way it's drawn and its colors picked to go together. */
export const spectrogramLook = <T extends TThrown>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const { between, whole, pick, chance } = throwsOf(Math.floor(random() * 1e9));
	const variant = pick(THROWN_STYLES);
	const isWritten = variant === "birdsong" || variant === "voice";
	const colors = chance(0.92) && sets.length > 0 ? pick(sets).colors : thrown.colors;
	const drawnAs = pick(["cells", "cells", "cells", "cells", "cells", "lines", "dots"] as const);
	const layout = chance(0.22) ? "round" : "straight";
	const isCoarse = drawnAs === "cells" && layout === "straight" && chance(0.14);
	const laneCount =
		layout === "round" ? pick([1, 1, 1, 2]) : chance(isWritten ? 0.34 : 0.14) ? whole(2, 4) : 1;
	const { size } = {
		cells: { size: between(3, 5) },
		lines: { size: between(5, 8) },
		dots: { size: between(6, 9) },
	}[drawnAs];

	return {
		...thrown,
		variant,
		colors,
		size: Math.round((isCoarse ? between(9, 15) : size) * 2) / 2,
		spectrogram: {
			...thrown.spectrogram,
			...roomOfStyle(variant),
			drawnAs,
			layout,
			laneCount,
			roundSize: chance(0.7) ? 0.92 : between(1.1, 1.7),
			holeSize: between(0.12, 0.42),
			cellStretch: isCoarse ? whole(2, 4) : 1,
			pitchStretch: chance(0.14) ? between(0.2, 0.6) : 0,
		},
	};
};
