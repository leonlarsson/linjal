import { type TPattern } from "#/doc/patterns/patternSchema";
import { clamp, lerp, seededRandom, TAU } from "#/lib/math";

import { throwOfId } from "../shared/parts";

/**
 * The sound under a Spectrogram: how loud each pitch is at each moment, on a grid of cells, from
 * its voices. Loudness is added up as a real one's is, as energy, and only then made a share of
 * the loudest on a scale by factors: that's what makes lines glow and lets quiet things show.
 */

type TSpectrogram = TPattern["spectrogram"];
export type TSpectrogramVoice = TSpectrogram["voices"][number];

/** What of the settings the sound goes by, beside its voices. */
type TSoundLook = Pick<
	TSpectrogram,
	| "pitchStretch"
	| "contrast"
	| "brightness"
	| "glowStrength"
	| "frayStrength"
	| "tailLength"
	| "noiseStrength"
>;

export interface ISoundGrid {
	columns: number;
	rows: number;
	/** How many times as wide as it's tall what's drawn is, so specks are as long in any picture. */
	aspect: number;
}

/** How thick a line of a voice is, as a share of the height. */
const LINE = 0.0042;
/** Lines are this many cells thick at the least, or they'd come and go between two rows. */
const THINNEST = 0.62;
/** Energy below this can't be seen at any setting. */
const SILENT = 1e-7;
/** The most specks across: a picture many times as wide as it's tall would have no end of them. */
const MOST_SPECKS_ACROSS = 2000;

const smooth = (share: number) => {
	const t = clamp(share, 0, 1);

	return t * t * (3 - 2 * t);
};

/** How much low notes are spread out: with none, pitch is as high as it's up the picture. */
const spreadOf = (pitchStretch: number) => pitchStretch * 60;

/** How high up the picture a pitch is, both as shares; a pitch of 1 is at its top. */
export const heightOfPitch = (pitch: number, pitchStretch: number) => {
	const spread = spreadOf(pitchStretch);

	return spread < 1e-3 ? pitch : Math.log(1 + spread * pitch) / Math.log(1 + spread);
};

/** The pitch at a height up the picture. */
export const pitchAtHeight = (height: number, pitchStretch: number) => {
	const spread = spreadOf(pitchStretch);

	return spread < 1e-3 ? height : (Math.exp(height * Math.log(1 + spread)) - 1) / spread;
};

/** A smooth line through values evenly apart. */
const throughAt = (values: number[], share: number) => {
	const at = clamp(share, 0, 1) * (values.length - 1);
	const from = Math.min(Math.floor(at), values.length - 2);
	const t = at - from;
	const value = (k: number) => values[clamp(k, 0, values.length - 1)];
	const [a, b, c, d] = [value(from - 1), value(from), value(from + 1), value(from + 2)];

	return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
};

/** How far a voice's pitch has gone at a share of its time: 0 is where it stands, 1 its whole bend. */
const bentAt = (curve: TSpectrogramVoice["curve"], share: number, song: number[]) => {
	switch (curve) {
		case "level":
			return 0;
		case "arch":
			return Math.sin(Math.PI * clamp(share * 0.94 + 0.03, 0, 1));
		case "slide":
			return share * Math.sqrt(share);
		case "hook":
			return share < 0.4
				? 1 - smooth(share / 0.4)
				: 0.55 * ((share - 0.4) / 0.6) * ((share - 0.4) / 0.6);
		case "wave":
			return Math.sin(TAU * 1.5 * share);
		case "song":
			return throughAt(song, share);
	}
};

/** Two layers of a grid: what sounds as lines, and what's noise that long or short specks show in. */
interface ILayers {
	tone: Float32Array;
	breath: Float32Array;
	gust: Float32Array;
}

/** What laying a voice needs to know of the grid. */
interface IRoom extends ISoundGrid, ILayers {
	pitchOfRow: Float64Array;
	rowOfPitch: (pitch: number) => number;
	glow: number;
	fray: number;
}

/** Smooth noise along one line, from 0 to 1, a value every so many columns. */
const flickerOf = (random: () => number, length: number) => {
	const values = Array.from({ length: Math.ceil(length) + 2 }, () => random());

	return (at: number) => {
		const from = Math.floor(at);

		return lerp(values[from] ?? 0.5, values[from + 1] ?? 0.5, smooth(at - from));
	};
};

/**
 * A stretch of line one column long: brightest in its middle row, with a faint glow above and
 * below. A steep one is spread over all the rows it passes in that column, or it would be dots.
 */
const layLine = (
	room: IRoom,
	column: number,
	row: number,
	energy: number,
	thickness: number,
	skirt: number,
	rise: number,
) => {
	const { columns, rows, tone, breath, glow } = room;
	const own = Math.max(LINE * thickness * rows, THINNEST);
	const smear = Math.abs(rise) * 0.62;
	const width = Math.sqrt(own * own + smear * smear);
	const peak = energy * Math.sqrt(own / width);

	if (peak < SILENT) {
		return;
	}

	const reach = Math.ceil(Math.max(width * 3.2, own * 10 * Math.min(glow, 1.6) + smear));
	const shine = own * (1.6 + glow) + smear;
	const from = Math.max(Math.round(row) - reach, 0);
	const to = Math.min(Math.round(row) + reach, rows - 1);

	for (let r = from; r <= to; r++) {
		const off = r - row;
		const core = (off / width) * (off / width);
		const far = 1 + (off / shine) * (off / shine);
		const halo = peak / (far * far);
		const at = r * columns + column;
		tone[at] += (core < 12 ? peak * Math.exp(-core) : 0) + halo * 0.014 * glow;
		breath[at] += halo * skirt;
	}
};

const inRound = (column: number, columns: number) => ((column % columns) + columns) % columns;

/** The stretches of pitch a voice is louder in, each going from one place to the next as it speaks. */
const RESONANCES = [
	{ from: 0.045, to: 0.17, width: 0.05, least: 1, most: 1 },
	{ from: 0.19, to: 0.44, width: 0.06, least: 0.35, most: 0.95 },
	{ from: 0.5, to: 0.68, width: 0.07, least: 0.12, most: 0.6 },
	{ from: 0.76, to: 0.93, width: 0.08, least: 0.04, most: 0.35 },
];

/** What a voice throws once for itself: its resonances, and how its lines differ. */
const characterOf = (voice: TSpectrogramVoice, seed: number) => {
	const random = seededRandom(seed * 977 + throwOfId(voice.id) * 131 + 7);
	const steps = voice.sound === "voice" ? 5 : 1;

	return {
		random,
		phase: random() * TAU,
		song: Array.from({ length: 6 }, (_, i) => (i === 0 ? random() * 0.5 : random() * 1.7 - 0.7)),
		resonances: RESONANCES.map(({ from, to, width, least, most }) => ({
			width,
			strength: lerp(least, most, random()),
			at: Array.from({ length: steps + 1 }, () => lerp(from, to, random())),
		})),
		// A noise has none, and mustn't be another noise with another number of them.
		lines: Array.from({ length: isNoise(voice) ? 1 : voice.echoes }, () => ({
			strength: random(),
			starts: random(),
			ends: random(),
		})),
	};
};

type TCharacter = ReturnType<typeof characterOf>;

/** Where a voice's resonances are at a share of its time. */
const resonancesAt = ({ resonances }: TCharacter, share: number) =>
	resonances.map(({ width, strength, at }) => {
		const along = share * (at.length - 1);
		const from = Math.min(Math.floor(along), Math.max(at.length - 2, 0));

		return { width, strength, at: lerp(at[from], at[from + 1] ?? at[from], smooth(along - from)) };
	});

const loudnessAt = (resonances: ReturnType<typeof resonancesAt>, pitch: number, wide = 1) => {
	let sum = 0;

	for (const { width, strength, at } of resonances) {
		const off = (pitch - at) / (width * wide);
		sum += off * off < 14 ? strength * Math.exp(-off * off) : 0;
	}

	return sum;
};

/** How loud the whole of a voice is as it goes, by what it is. */
const swellAt = (sound: TSpectrogramVoice["sound"], share: number, phase: number) => {
	const arc = Math.sin(Math.PI * clamp(share * 0.94 + 0.03, 0, 1));

	switch (sound) {
		case "voice":
			return 0.3 + 0.7 * Math.sqrt(arc);
		case "string":
			return 0.45 + 0.55 * Math.sqrt(arc);
		case "signal":
			return 1;
		case "glide":
			return arc * (0.8 + 0.2 * Math.sin(share * 17 + phase));
		default:
			// A call sets in at once and dies away.
			return smooth(share / 0.12) * (1 - 0.75 * share * share);
	}
};

/** How far apart the lines on either side of a signal are, in pitch. */
const SIDEBAND = 0.011;

/** The columns of a stretch, whole ones and one at the least, so that short ones are as crisp as long. */
const columnsOf = ({ from, to }: IStretch, columns: number) => {
	const start = Math.round(from * columns);

	return { start, length: Math.max(Math.round(to * columns) - start, 1) };
};

/** One go of a voice that sings: its lines over each other, and the breath between them. */
const laySung = (
	room: IRoom,
	voice: TSpectrogramVoice,
	character: TCharacter,
	pitch: number,
	stretch: IStretch,
	loud: number,
) => {
	const { columns, rows, pitchOfRow, rowOfPitch, breath, fray } = room;
	const { sound, echoes } = voice;
	const { random, phase, song, lines } = character;
	const isSignal = sound === "signal";
	const isStack = echoes > 3 && !isSignal;
	const { start, length } = columnsOf(stretch, columns);
	// How many columns it takes to set in and to stop: none of one that's hardly there.
	const edge = isSignal ? 0.8 : Math.min(clamp(length * 0.03, 1.2, 5), Math.max(length / 2, 1));
	const fade = isStack ? 0.02 + voice.echoFade * 0.4 : voice.echoFade * 3.2;
	// A line flickers about as often whatever its length.
	const every = 0.035 * columns;
	const flickers = lines.map(() => flickerOf(random, length / every));
	const was = new Float64Array(echoes).fill(Number.NaN);
	const wobbles = TAU * voice.wobblePace * 10 * (length / columns);

	for (let c = 0; c < length; c++) {
		const share = (c + 0.5) / length;
		const column = inRound(start + c, columns);
		const wobble =
			voice.wobble === 0
				? 0
				: voice.wobble * 0.16 * Math.sin(wobbles * share + phase) * smooth(share * 5);
		const lowest = pitch * 2 ** (voice.bend * bentAt(voice.curve, share, song) + wobble);
		const swell = swellAt(sound, share, phase);
		const louder = isStack ? resonancesAt(character, share) : null;

		for (let echo = 0; echo < echoes; echo++) {
			// A signal has its other lines on both sides of it, a voice at twice, three times its pitch.
			const step = isSignal ? (echo % 2 === 0 ? 1 : -1) * Math.ceil(echo / 2) : echo;
			const at = isSignal ? lowest + step * SIDEBAND : lowest * (echo + 1);

			if (at > 1.03) {
				break;
			}

			const line = lines[echo];
			// The higher a line, the later it may set in and the sooner it may stop.
			const high = echo / echoes;
			const sets = isStack ? line.starts * (0.015 + 0.1 * high) : 0;
			const stops = isStack ? 1 - line.ends * (0.02 + 0.22 * high) : 1;
			const near = Math.min((share - sets) * length + 0.5, (stops - share) * length + 0.5);

			if (at <= 0 || near <= 0) {
				was[echo] = Number.NaN;
				continue;
			}

			let energy = loud * swell * swell * smooth(near / edge) * Math.exp(-Math.abs(step) * fade);

			if (louder) {
				energy *= lerp(1, 0.004 + loudnessAt(louder, at), voice.resonance);
				energy *= lerp(1, 0.25 + 1.4 * line.strength, voice.resonance * 0.6);
			}

			const flicker = flickers[echo](c / every);
			energy *= lerp(
				1,
				0.12 + 1.6 * flicker * flicker,
				Math.min(fray, 1) * (isStack ? 0.75 : 0.45),
			);
			const row = rowOfPitch(at);
			layLine(
				room,
				column,
				row,
				energy,
				voice.thickness * (0.75 + 0.4 * swell),
				voice.breath * 0.12,
				Number.isNaN(was[echo]) ? 0 : row - was[echo],
			);
			was[echo] = row;
		}

		if (voice.breath > 0 && isStack) {
			// Words begin and end sharply, and what glides comes out of nothing and goes back to it.
			const sets =
				sound === "glide" ? swell * swell : smooth(share * 25) * smooth((1 - share) * 14);
			const around = loud * voice.breath * 0.035 * sets;
			const wide = louder ?? [];

			for (let r = 0; r < rows; r++) {
				const p = pitchOfRow[r];
				breath[r * columns + column] += around * (0.03 + loudnessAt(wide, p, 1.7));
			}
		}
	}
};

/** One go of a noise: a cloud, a hit that dies away sooner the higher it is, or a block of data. */
const layNoise = (
	room: IRoom,
	voice: TSpectrogramVoice,
	character: TCharacter,
	middle: number,
	stretch: IStretch,
	loud: number,
) => {
	const { columns, rows, gust, tone, pitchOfRow, fray } = room;
	const { sound } = voice;
	const { random, phase } = character;
	const { start, length } = columnsOf(stretch, columns);
	const isBeat = sound === "beat";
	const isData = sound === "data";
	// Rows next to each other hold on about as long, so a hit's edge is torn into tongues.
	const tongues = flickerOf(random, 90);
	const grain = flickerOf(random, 400);
	const stripes = Array.from({ length }, () => random());
	const dense = isBeat ? voice.breath : 0.15 + voice.breath * 0.85;
	const lasting = isBeat ? Math.ceil(length * 1.6) : length;

	for (let r = 0; r < rows; r++) {
		const height = (r + 0.5) / rows;
		const off = (height - middle) / voice.reach;
		const body = isData ? (Math.abs(off) <= 0.5 ? 1 : 0) : Math.exp(-off * off * 2.2);

		if (body < 1e-4) {
			continue;
		}

		const torn = lerp(1, 0.55 + 0.9 * tongues(height * 88), Math.min(fray, 1));
		const own = lerp(1, 0.4 + 1.2 * grain(height * 390), Math.min(fray, 1) * 0.8);
		// It rings the longest where it's lowest: the slope of a drum's right edge.
		const holds = length * 0.2 * torn * lerp(1.25, 0.4, Math.sqrt(pitchOfRow[r]));
		const lean = 0.03 * Math.sin(height * 31 + phase) + 0.02 * Math.sin(height * 83 + phase * 3);

		for (let c = 0; c < lasting; c++) {
			const at = r * columns + inRound(start + c, columns);

			if (isBeat) {
				gust[at] += loud * dense * body * own * 0.9 * Math.exp(-c / holds);
				continue;
			}

			if (isData) {
				// Two columns to a stripe, some of them left out, and a line along either edge.
				const stripe = stripes[c >> 1];
				gust[at] += loud * dense * (0.05 + 0.5 * stripe * stripe);
				tone[at] += Math.abs(off) > 0.5 - 1.2 / rows / voice.reach ? loud * 0.25 : 0;
				continue;
			}

			const share = (c + 0.5) / length;
			const edges = smooth((share + lean) / 0.07) * smooth((1 - share + lean) / 0.16);
			gust[at] += loud * dense * body * edges * 0.32;
		}
	}

	if (!isBeat || voice.breath >= 1) {
		return;
	}

	// The drum's own note, which falls to where it stays as the skin comes to rest.
	const pitch = pitchOfRow[clamp(Math.floor(middle * rows), 0, rows - 1)];
	const note = loud * (1 - voice.breath);
	let was = Number.NaN;

	for (let c = 0; c < length * 2.2; c++) {
		const t = c / (length * 0.32);
		const now = pitch * 2 ** (voice.bend * Math.exp(-t * 2.4));

		for (let echo = 0; echo < voice.echoes; echo++) {
			const row = room.rowOfPitch(now * (1 + echo * 0.72));
			const energy = note * Math.exp(-t * (0.8 + echo * 0.7) - echo * voice.echoFade * 2.4);
			const rise = echo > 0 || Number.isNaN(was) ? 0 : row - was;
			layLine(room, inRound(start + c, columns), row, energy, voice.thickness * 2.2, 0.03, rise);

			if (echo === 0) {
				was = row;
			}
		}
	}
};

const NOISES: TSpectrogramVoice["sound"][] = ["beat", "hiss", "data"];

/** Whether a voice is a noise, with no pitch to bend: it has a reach up and down instead. */
export const isNoise = ({ sound }: Pick<TSpectrogramVoice, "sound">) => NOISES.includes(sound);

/**
 * How many times over the cells of a grid are gone through, about, to lay these voices in it: each
 * line of one with its glow, its breath, a noise's cloud. That's what a picture takes to make.
 */
export const loadOf = (
	voices: TSpectrogramVoice[],
	{ columns, rows }: Pick<ISoundGrid, "columns" | "rows">,
	{ glowStrength }: Pick<TSoundLook, "glowStrength">,
) =>
	voices.reduce((sum, voice) => {
		const { sound, breath, echoes, repeats } = voice;
		const linesOf = (thickness: number) => {
			const own = Math.max(LINE * thickness * rows, THINNEST);
			const reach = own * Math.max(3.2, 10 * Math.min(glowStrength, 1.6));

			// Placing a line takes as long as some twelve cells of it.
			return echoes * (Math.min((reach * 2 + 2) / rows, 1) + 12 / rows);
		};
		// A stretch is a column at the least.
		const length = Math.max(voice.length, repeats / columns);

		if (isNoise(voice)) {
			const hasNote = sound === "beat" && breath < 1;
			// Each cell of a hiss, which fades at both its ends, takes twice what a drum's does.
			const cloud = sound === "hiss" ? 3 : 1.6;

			return sum + length * (cloud + (hasNote ? 2.2 * linesOf(voice.thickness * 2.2) : 0));
		}

		const hasAir = breath > 0 && echoes > 3 && sound !== "signal";

		return sum + length * (linesOf(voice.thickness * 1.15) + (hasAir ? 4 : 0));
	}, 0);

/** How many of its bends a voice has gone at a share of its time: its pitch there is 2 to that many. */
export const bendsAt = (voice: TSpectrogramVoice, seed: number, share: number) =>
	bentAt(voice.curve, share, characterOf(voice, seed).song);

/** When a sound is there: from where to where, as shares of the way across the picture. */
export interface IStretch {
	from: number;
	to: number;
}

/**
 * When a sound comes and goes: the one place that says so. All a sound is made of goes by the
 * list alone, so two sounds given the same one keep time. Its stretches may be as uneven as they
 * like; here they come evenly, some of a signal's cut short or left out, as if keyed.
 */
export const stretchesOf = (voice: TSpectrogramVoice, seed: number): IStretch[] => {
	const { repeats, sound, length } = voice;
	const every = length / repeats;
	const span = every * (repeats > 1 ? 1 - voice.repeatGap : 1);
	const first = voice.x - length / 2;
	const random = seededRandom(seed * 613 + throwOfId(voice.id) * 197 + 3);

	return Array.from({ length: repeats }, (_, i) => {
		const from = first + i * every;
		const key = repeats > 1 && sound === "signal" ? random() : 1;

		return { from, to: from + span * (key < 0.2 ? 0 : key < 0.6 ? 0.45 : 1) };
	}).filter(({ from, to }) => to > from);
};

const layVoice = (room: IRoom, voice: TSpectrogramVoice, seed: number, stretches: IStretch[]) => {
	const character = characterOf(voice, seed);
	const { random } = character;
	const isAgain = stretches.length > 1;
	const middle = 1 - voice.y;
	const pitch = room.pitchOfRow[clamp(Math.floor(middle * room.rows), 0, room.rows - 1)];

	for (const stretch of stretches) {
		const loud = voice.strength * voice.strength * (isAgain ? 0.6 + 0.4 * random() : 1);

		if (isNoise(voice)) {
			layNoise(room, voice, character, middle, stretch, loud);
			continue;
		}

		// A signal is on its note each time. Anything else comes a little higher or lower.
		const strays = isAgain && voice.sound !== "signal" ? 1 + (random() - 0.5) * 0.05 : 1;
		laySung(room, voice, character, pitch * strays, stretch, loud);
	}
};

/**
 * Noise as a recording has it, in two parts whose squares are its strength: soft specks, `across`
 * of them along and `up` of them up. It comes round where time does.
 */
const specksOf = (seed: number, { columns, rows }: ISoundGrid, across: number, up: number) => {
	const random = seededRandom(seed);
	const count = across * (up + 2);
	const [re, im] = [new Float32Array(count), new Float32Array(count)];
	// Few rows look at few of the lines of specks; the rest only have their throws taken.
	const isSeen = new Uint8Array(up + 2);

	for (let r = 0; r < rows; r++) {
		const line = Math.floor(((r + 0.5) / rows) * up);
		isSeen.fill(1, line, line + 2);
	}

	for (let i = 0; i < count; i++) {
		const [near, round] = [random(), random()];

		if (isSeen[Math.floor(i / across)] === 0) {
			continue;
		}

		const size = Math.sqrt(-Math.log(1 - near));
		const turn = round * TAU;
		re[i] = size * Math.cos(turn);
		im[i] = size * Math.sin(turn);
	}

	const shifts = Array.from({ length: up + 2 }, () => random());
	const [real, imaginary] = [new Float32Array(columns * rows), new Float32Array(columns * rows)];

	for (let r = 0; r < rows; r++) {
		const high = ((r + 0.5) / rows) * up;
		const line = Math.floor(high);
		const part = smooth(high - line);
		const norm = 1 / Math.sqrt(part * part + (1 - part) * (1 - part));

		for (let k = 0; k < 2; k++) {
			const share = (k === 0 ? 1 - part : part) * norm;
			const first = (line + k) * across;
			const shift = shifts[line + k];

			for (let c = 0; c < columns; c++) {
				const along = (c / columns + shift) * across;
				const from = Math.floor(along);
				const t = smooth(along - from);
				const a = first + (from % across);
				const b = first + ((from + 1) % across);
				const by = share / Math.sqrt(t * t + (1 - t) * (1 - t));
				real[r * columns + c] += lerp(re[a], re[b], t) * by;
				imaginary[r * columns + c] += lerp(im[a], im[b], t) * by;
			}
		}
	}

	return { real, imaginary };
};

/** Lets everything ring on after it has stopped: what's there goes on ever fainter, round the loop. */
const letRing = ({ tone, gust, breath, columns, rows }: IRoom, tailLength: number) => {
	const lasts = (tailLength * columns) / 3.4;

	if (lasts < 0.3) {
		return;
	}

	const keeps = Math.exp(-1 / lasts);

	for (let r = 0; r < rows; r++) {
		let ringing = 0;

		// Once round to know what still rings at the start, then once more to add it.
		for (let c = 0; c < columns * 2; c++) {
			const at = r * columns + (c % columns);
			ringing = ringing * keeps + (tone[at] + gust[at] * 0.3) * (1 - keeps);

			if (c >= columns) {
				breath[at] += ringing * 0.06;
			}
		}
	}
};

/** How loud each pitch is at each moment, from 0 to 1, a row of the grid at a time from the lowest up. */
export const loudnessIn = (
	voices: TSpectrogramVoice[],
	grid: ISoundGrid,
	look: TSoundLook,
	seed: number,
): Float32Array => {
	const { columns, rows } = grid;
	const count = columns * rows;
	const { pitchStretch, frayStrength } = look;
	const pitchOfRow = Float64Array.from({ length: rows }, (_, r) =>
		pitchAtHeight((r + 0.5) / rows, pitchStretch),
	);
	const room: IRoom = {
		...grid,
		tone: new Float32Array(count),
		breath: new Float32Array(count),
		gust: new Float32Array(count),
		pitchOfRow,
		rowOfPitch: (pitch) => heightOfPitch(pitch, pitchStretch) * rows - 0.5,
		glow: look.glowStrength,
		fray: frayStrength,
	};

	for (const voice of voices) {
		layVoice(room, voice, seed, stretchesOf(voice, seed));
	}

	letRing(room, look.tailLength);
	const { tone, breath, gust } = room;
	// Breath is torn into long flat streaks, gusts into short specks.
	const across = (many: number) => clamp(Math.round(many * grid.aspect), 6, MOST_SPECKS_ACROSS);
	const streaks = specksOf(seed * 613 + 91, grid, across(42), 230);
	const specks = specksOf(seed * 613 + 92, grid, across(118), 160);
	const range = 10 ** (4.7 - 2.6 * look.contrast);
	const gain = range * 10 ** (look.brightness * 1.5);
	const top = Math.log(1 + range);
	const still = 0.0011 * look.noiseStrength * look.noiseStrength;
	const torn = Math.min(frayStrength, 2);
	const loudness = new Float32Array(count);

	for (let r = 0; r < rows; r++) {
		// There's always a hum at the very bottom.
		const hum = still * (0.25 + 8 * Math.exp(-r / rows / 0.05));

		for (let c = 0; c < columns; c++) {
			const at = r * columns + c;
			const [a, b] = [streaks.real[at], streaks.imaginary[at]];
			const [d, e] = [specks.real[at], specks.imaginary[at]];
			const air = breath[at] + hum;
			const line = tone[at];
			// Smooth at none, and the more it's torn the more of it is in few specks.
			const airy = air * lerp(1, a * a + b * b, torn);
			const gusty = gust[at] * lerp(1, 0.12 + 0.88 * (d * d + e * e), torn);
			// Where a line meets noise they add up or cancel out, which frays the line.
			const energy = line + airy + gusty + 1.5 * torn * Math.sqrt(line * air) * a;
			loudness[at] = energy > 0 ? Math.log(1 + energy * gain) / top : 0;
		}
	}

	return loudness;
};
