import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { MOST_SPECTROGRAM_VOICES } from "#/doc/patterns/spectrogram/spectrogramSchema";
import { clamp, lerp, mod, TAU, type TVec, thousandths } from "#/lib/math";
import type { ISize } from "#/lib/size";

import { freeIdIn, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import { ringOf, turnAt } from "./spectrogram";
import { newVoice, SOUND_ADDS, soundNameOf, voicesIn } from "./spectrogramLook";
import {
	bendsAt,
	heightOfPitch,
	isNoise,
	pitchAtHeight,
	type TSpectrogramVoice,
} from "./spectrogramSound";

const isStraight = ({ spectrogram }: TPatternSettings) => spectrogram.layout === "straight";

const noSweep = ({ spectrogram }: TPatternSettings) =>
	Number.isInteger(spectrogram.sweeps[0]?.at ?? 0)
		? "Move the sweep into the picture first."
		: null;

export const SPECTROGRAM_GROUPS: IOwnGroup[] = [
	{
		id: "spectrogram-layout",
		title: "Layout",
		keywords: "spectrogram round circle disc rows lanes time pitch octave",
		settings: [
			{
				type: "choice",
				path: "spectrogram.layout",
				name: "Layout",
				hint: "Time runs across the picture with high notes at the top, or round a middle with high notes outside.",
				options: [
					{ value: "straight", label: "Straight" },
					{ value: "round", label: "Round" },
				],
				thrown: [],
			},
			percent(
				"spectrogram.roundSize",
				"Disc size",
				"How large the disc is: at 100% it touches the picture's nearest edges, past that it goes over them.",
				{ min: 30, max: 250, isLeftOut: isStraight },
			),
			percent("spectrogram.holeSize", "Hole size", "How much of the disc its empty middle takes.", {
				max: 90,
				isLeftOut: isStraight,
			}),
			{
				type: "number",
				path: "spectrogram.laneCount",
				name: "Rows",
				hint: "How many recordings there are, one over another or one inside another.",
				min: 1,
				max: 8,
				step: 1,
			},
			percent(
				"spectrogram.pitchStretch",
				"Low notes",
				"How much more of the height low notes take than high ones, as in music.",
			),
		],
	},
	{
		id: "spectrogram-drawing",
		title: "Drawing",
		keywords: "spectrogram drawn cells pixels lines dots halftone contrast exposure",
		settings: [
			{
				type: "choice",
				path: "spectrogram.drawnAs",
				name: "Drawn as",
				hint: "Loudness is shown by the color of cells, or by lines or dots that swell with it too.",
				options: [
					{ value: "cells", label: "Cells" },
					{ value: "lines", label: "Lines" },
					{ value: "dots", label: "Dots" },
				],
				thrown: [],
			},
			percent("spectrogram.contrast", "Contrast", "How far apart quiet and loud are.", {
				thrown: [35, 60],
				moods: { loud: 1 },
			}),
			percent(
				"spectrogram.brightness",
				"Loudness",
				"How loud it is all over: turned up, quiet sounds show.",
				{
					min: -100,
					thrown: [-15, 25],
					moods: { busy: 1 },
				},
			),
			{
				type: "number",
				path: "spectrogram.colorSteps",
				name: "Color steps",
				hint: "How many steps there are from the quietest to the loudest: few are flat areas, many a smooth glow.",
				min: 2,
				max: 24,
				step: 1,
			},
			{
				type: "number",
				path: "spectrogram.cellStretch",
				name: "Cell length",
				hint: "How many times as long as it's tall each cell is.",
				min: 0.5,
				max: 12,
				step: 0.5,
				suffix: "×",
			},
		],
	},
	{
		id: "spectrogram-air",
		title: "Glow and noise",
		keywords: "spectrogram glow fray torn echo reverb tail background noise hum",
		settings: [
			percent("spectrogram.glowStrength", "Glow", "How far lines glow up and down.", {
				max: 300,
				thrown: [70, 140],
				moods: { loud: 1 },
			}),
			percent(
				"spectrogram.frayStrength",
				"Fraying",
				"How torn lines and noises are. At 0% they're smooth.",
				{ max: 200, thrown: [80, 125], moods: { wild: 1 } },
			),
			percent(
				"spectrogram.tailLength",
				"Ringing",
				"How long sounds go on ringing after they stop, as a share of the width.",
				{ max: 50 },
			),
			percent(
				"spectrogram.noiseStrength",
				"Noise",
				"How much noise there is where nothing sounds. At 0% that's silence.",
				{ thrown: [5, 60], moods: { busy: 1 } },
			),
		],
	},
	{
		id: "spectrogram-sweep",
		title: "Sweep",
		keywords: "spectrogram line playhead scan radar",
		saysWhatIsOn: true,
		settings: [
			percent(
				"spectrogram.sweeps.*.at",
				"Sweep",
				"How far a line has come over the picture, which has faded ahead of it. At 0% and 100% there's none.",
			),
			percent(
				"spectrogram.sweeps.*.fade",
				"Sweep fade",
				"How much of the picture has faded ahead of it.",
				{
					ownerPath: "spectrogram.sweeps.*.at",
					label: "Fade",
					whyOff: noSweep,
				},
			),
			percent("spectrogram.sweeps.*.strength", "Sweep line", "How bright the line itself is.", {
				ownerPath: "spectrogram.sweeps.*.at",
				label: "Line",
				whyOff: noSweep,
			}),
		],
	},
];

const isStill = ({ curve }: TSpectrogramVoice) => curve === "level";

/** Leaves a setting out for noises, or for what sings. */
const ofSung = { isLeftOut: isNoise };

const ofNoises = { isLeftOut: (voice: TSpectrogramVoice) => !isNoise(voice) };

/** For what has lines over it: a beat has a few of its own. */
const ofLined = {
	isLeftOut: ({ sound }: TSpectrogramVoice) => sound === "hiss" || sound === "data",
};

/** Why nothing about a sound's lines changes it: a beat that's all breath has none. */
const whyNoNote = ({ sound, breath }: TSpectrogramVoice) =>
	sound === "beat" && breath >= 1 ? "At 100% Breath there's only noise, with no note in it." : null;

const ofRepeated = {
	whyOff: ({ repeats }: TSpectrogramVoice) => (repeats === 1 ? "It comes only once." : null),
};

/** The settings of each sound in a Spectrogram (`spectrogram.voices`). */
export const VOICE_SETTINGS: TOwnSetting<TSpectrogramVoice>[] = [
	percent("strength", "Volume", "How loud it is.", { max: 200 }),
	percent("length", "Length", "How long it lasts, as a share of the picture.", {
		min: 0.5,
		step: 0.5,
	}),
	{
		type: "choice",
		path: "curve",
		name: "Melody",
		hint: "The way its pitch goes from its start to its end.",
		options: [
			{ value: "level", label: "Level" },
			{ value: "arch", label: "Arch" },
			{ value: "slide", label: "Slide" },
			{ value: "hook", label: "Hook" },
			{ value: "wave", label: "Wave" },
			{ value: "song", label: "Song" },
		],
		thrown: [],
		...ofSung,
		whyOff: (voice) => (voice.bend === 0 && !isStill(voice) ? "Turn Bend up or down first." : null),
	},
	{
		type: "number",
		path: "bend",
		name: "Bend",
		hint: "How many octaves its pitch goes up, or down below 0.",
		min: -3,
		max: 3,
		step: 0.05,
		isLeftOut: ({ sound }) => sound === "hiss" || sound === "data",
		whyOff: (voice) =>
			voice.sound !== "beat" && isStill(voice)
				? "Level stays on one note. Pick another Melody."
				: whyNoNote(voice),
	},
	percent("reach", "Height", "How far up and down it reaches.", {
		min: 1,
		max: 200,
		...ofNoises,
		whyOff: ({ sound, breath }) =>
			sound === "beat" && breath === 0 ? "At 0% Breath there's only its note." : null,
	}),
	percent("breath", "Breath", "How much breath there is in it, or how dense its noise is.", {
		isUnderAll: true,
		isLeftOut: ({ sound }) => sound === "signal",
	}),
	{
		type: "number",
		path: "echoes",
		isUnderAll: true,
		name: "Echoes",
		hint: "How many lines lie over each other, at one, two, three times its pitch and on.",
		min: 1,
		max: 60,
		step: 1,
		...ofLined,
		whyOff: whyNoNote,
	},
	percent("echoFade", "Echo fade", "How soon the higher lines fade.", {
		ownerPath: "echoes",
		isUnderAll: true,
		label: "Fade",
		...ofLined,
		whyOff: (voice) => (voice.echoes === 1 ? "It has one line only." : whyNoNote(voice)),
	}),
	percent(
		"resonance",
		"Resonance",
		"How much louder some of its lines are than others, which changes as it goes.",
		{
			ownerPath: "echoes",
			isUnderAll: true,
			isLeftOut: ({ sound }) => sound === "signal" || isNoise({ sound }),
			whyOff: ({ echoes }) => (echoes < 4 ? "Needs at least 4 Echoes." : null),
		},
	),
	percent("wobble", "Tremble", "How far its pitch trembles up and down.", {
		...ofSung,
		isUnderAll: true,
	}),
	{
		type: "number",
		path: "wobblePace",
		name: "Tremble pace",
		label: "Pace",
		ownerPath: "wobble",
		isUnderAll: true,
		hint: "How many times it trembles in a tenth of the picture.",
		min: 0.2,
		max: 12,
		step: 0.1,
		...ofSung,
		whyOff: ({ wobble }) => (wobble === 0 ? "Turn up Tremble first." : null),
	},
	percent("thickness", "Thickness", "How thick its lines are.", {
		min: 30,
		max: 800,
		isUnderAll: true,
		...ofLined,
		whyOff: whyNoNote,
	}),
	{
		type: "number",
		path: "repeats",
		isUnderAll: true,
		name: "Repeats",
		hint: "How many times it comes, in the time it lasts.",
		min: 1,
		max: 64,
		step: 1,
	},
	percent("repeatGap", "Repeat gap", "How much of the time between is silent.", {
		max: 95,
		ownerPath: "repeats",
		isUnderAll: true,
		label: "Gap",
		...ofRepeated,
	}),
	percent("x", "Across", "How far across the picture its middle is, or how far round.", {
		isUnderAll: true,
	}),
	percent("y", "Down", "How far down the picture its lowest line is, or a noise's middle.", {
		isUnderAll: true,
	}),
];

/** How high up its row a place down the picture is, both as shares. */
const heightInRow = (y: number, laneCount: number) => {
	const lane = Math.min(Math.floor(y * laneCount), laneCount - 1);

	return { lane, height: 1 - (y * laneCount - lane) };
};

/** A Spectrogram's sounds. Those the seed dealt are taken over, all of them, once one is changed. */
export const placedVoicesOf = (
	settings: TPatternSettings,
	{ width, height }: ISize,
): IPlacedList => {
	const { spectrogram, flowShift } = settings;
	const { laneCount, pitchStretch } = spectrogram;
	const voices = voicesIn(settings);
	const withThem = (next: TSpectrogramVoice[]) => ({
		spectrogram: { ...spectrogram, dealsVoices: false, voices: next },
	});
	const withOne = (id: string, change: (one: TSpectrogramVoice) => TSpectrogramVoice) =>
		withThem(voices.map((one) => (one.id === id ? change(one) : one)));
	// Where time and pitch are on the picture, as it is while it goes by, and the way back.
	const box = { minX: 0, minY: 0, maxX: width, maxY: height };
	const { middle, outer, inner } = ringOf({ box, spectrogram });
	const isRound = spectrogram.layout === "round";
	const onPicture = (x: number, y: number): TVec => {
		const time = x - flowShift;

		if (!isRound) {
			return [x === 1 && flowShift === 0 ? 1 : mod(time, 1), y];
		}

		const [turn, out] = [time * TAU, lerp(outer, inner, y)];

		return [
			(middle[0] + Math.sin(turn) * out) / width,
			(middle[1] - Math.cos(turn) * out) / height,
		];
	};
	const inSound = (x: number, y: number): TVec => {
		if (!isRound) {
			return [x === 1 && flowShift === 0 ? 1 : mod(x + flowShift, 1), y];
		}

		const [across, down] = [x * width - middle[0], y * height - middle[1]];
		const out = (outer - Math.hypot(across, down)) / Math.max(outer - inner, 1);

		return [mod(turnAt(across, down) + flowShift, 1), clamp(out, 0, 1)];
	};
	/** How far down the picture a pitch is, in the row a voice is in. */
	const downOf = (lane: number, pitch: number) =>
		(lane + 1 - clamp(heightOfPitch(pitch, pitchStretch), 0.002, 1)) / laneCount;
	const pitchDown = (y: number) => {
		const { lane, height } = heightInRow(y, laneCount);

		return { lane, pitch: Math.max(pitchAtHeight(height, pitchStretch), 0.0005) };
	};
	/** How many of its bends one has gone at its middle, and from there to its end. */
	const waysOf = (one: TSpectrogramVoice) => {
		if (isNoise(one) || isStill(one)) {
			return { half: 0, rest: 0 };
		}

		const half = bendsAt(one, settings.seed, 0.5);
		const rest = bendsAt(one, settings.seed, 1) - half;

		// A melody may end about where its middle is, and then its end would say nothing of its bend.
		return { half, rest: Math.abs(rest) < 0.3 ? (rest < 0 ? -0.3 : 0.3) : rest };
	};
	/** Where its middle is: on its lowest line, however that bends. */
	const middleOfOne = (one: TSpectrogramVoice) => {
		const { lane, pitch } = pitchDown(one.y);
		const now = isNoise(one) ? pitch : pitch * 2 ** (one.bend * waysOf(one).half);

		return { lane, pitch: now, y: isNoise(one) ? one.y : downOf(lane, now) };
	};
	/** The same with its middle there. */
	const withMiddle = (one: TSpectrogramVoice, x: number, y: number): TSpectrogramVoice => {
		if (isNoise(one)) {
			return { ...one, x: thousandths(x), y: thousandths(y) };
		}

		const { lane, pitch } = pitchDown(y);
		const lowest = pitch / 2 ** (one.bend * waysOf(one).half);

		return { ...one, x: thousandths(x), y: thousandths(downOf(lane, lowest)) };
	};
	/** Where its end is: as far on as it lasts, and as high as its pitch goes or its noise reaches. */
	const endOf = (one: TSpectrogramVoice): TVec => {
		const { lane, pitch, y: middleY } = middleOfOne(one);
		const { height: high } = heightInRow(one.y, laneCount);
		const y = isNoise(one)
			? (lane + 1 - clamp(high + one.reach / 2, 0, 1)) / laneCount
			: downOf(lane, pitch * 2 ** (one.bend * waysOf(one).rest));

		if (isRound) {
			return onPicture(one.x + one.length / 2, y);
		}

		return [Math.min(onPicture(one.x, middleY)[0] + one.length / 2, 1), y];
	};
	const withEnd = (one: TSpectrogramVoice, x: number, y: number): TSpectrogramVoice => {
		const [at, down] = inSound(x, y);
		const after = isRound ? mod(at - one.x + 0.25, 1) - 0.25 : x - onPicture(one.x, one.y)[0];
		const length = thousandths(clamp(after * 2, 0.005, 1));
		const { lane, pitch } = middleOfOne(one);
		// Its end stays in the row it's in.
		const high = clamp(lane + 1 - down * laneCount, 0.002, 1);

		if (isNoise(one)) {
			const { height: from } = heightInRow(one.y, laneCount);

			return { ...one, length, reach: thousandths(clamp((high - from) * 2, 0.01, 2)) };
		}

		// Taken up or down, one that stays on its note no longer does.
		const bent: TSpectrogramVoice = isStill(one) ? { ...one, curve: "slide", bend: 1 } : one;
		const { half, rest } = waysOf(bent);
		const octaves = Math.log2(pitchAtHeight(high, pitchStretch) / pitch);

		if (isStill(one) && Math.abs(octaves) < 0.04) {
			return { ...one, length };
		}

		const bend = thousandths(clamp(octaves / rest, -3, 3));

		return { ...bent, length, bend, y: thousandths(downOf(lane, pitch / 2 ** (bend * half))) };
	};

	return {
		id: "voices",
		name: "Sound",
		names: "Sounds",
		items: voices.map((one) => {
			const [x, y] = onPicture(one.x, middleOfOne(one).y);

			return { id: one.id, x, y, name: soundNameOf(one), addedAs: one.sound, end: endOf(one) };
		}),
		most: MOST_SPECTROGRAM_VOICES,
		adds: SOUND_ADDS,
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(voices, "v");
			const [x, y] = at ? inSound(at.x, at.y) : [0, 0];
			const like = voices.find((one) => one.id === pickedId && one.sound === what);
			const added = like && at ? { ...like, id } : newVoice(settings, id, what);

			return { patch: withThem([...voices, at ? withMiddle(added, x, y) : added]), id };
		},
		withMoved: (id, toX, toY) => {
			const [x, y] = inSound(toX, toY);

			return withOne(id, (one) => withMiddle(one, x, y));
		},
		without: (id) => withThem(voices.filter((one) => one.id !== id)),
		tipName: "End",
		withEndAt: (id, x, y) => withOne(id, (one) => withEnd(one, x, y)),
	};
};
