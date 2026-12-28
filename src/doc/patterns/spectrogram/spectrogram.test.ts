import { describe, expect, it } from "vitest";

import { newDoc } from "#/doc/makers";
import { makePattern } from "#/doc/patterns/makePattern";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { withPatternAdded, withPatternRemade } from "#/doc/patterns/remake";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import {
	MOST_SPECTROGRAM_VOICES,
	SPECTROGRAM_SOUNDS,
	SpectrogramVoiceSchema,
} from "#/doc/patterns/spectrogram/spectrogramSchema";

import type { TPattern } from "../patternSchema";
import { placedListsOf } from "../settings/itemLists";
import type { TOwnSetting } from "../settings/kinds";
import { ownPatch, ownSettingsOf, ownValueOf } from "../settings/ownSettings";

import { newVoice, voicesIn } from "./spectrogramLook";
import { VOICE_SETTINGS } from "./spectrogramSettings";
import { loudnessIn, stretchesOf } from "./spectrogramSound";

const BOX = { minX: 0, minY: 0, maxX: 480, maxY: 270 };

const spectrogramOf = (
	own: Partial<TPattern["spectrogram"]> = {},
	rest: Partial<TPatternSettings> = {},
): TPatternSettings => {
	const start = startingSettingsOf("spectrogram");

	return { ...start, size: 6, ...rest, spectrogram: { ...start.spectrogram, ...own } };
};

/** What settings draw, as one text: the same for two that draw alike. */
const drawn = (settings: TPatternSettings) =>
	JSON.stringify(makePattern({ ...settings, box: BOX }).shapes, (key, value) =>
		["id", "groupId", "a", "b"].includes(key) ? undefined : value,
	);

const COUNTED = ["exp", "sqrt", "log", "sin", "floor", "round", "min", "max", "atan2"] as const;

/** What something makes, and how often it reaches for `Math`: how much work it is on any computer. */
const countingWork = <T>(make: () => T) => {
	const kept = COUNTED.map((name) => [name, Math[name]] as const);
	let calls = 0;

	for (const [name, real] of kept) {
		Object.assign(Math, {
			[name]: (...values: [number, number]) => {
				calls++;

				return real(...values);
			},
		});
	}

	try {
		const made = make();

		return { made, calls };
	} finally {
		Object.assign(Math, Object.fromEntries(kept));
	}
};

/** What its field could give it, from one end to the other. */
const valuesOf = <T>(one: TOwnSetting<T>) =>
	one.type === "choice"
		? one.options.map(({ value }) => value)
		: one.type === "number"
			? [one.min, (one.min + one.max) / 2, one.max].map((value) =>
					Number.isInteger(one.step) ? Math.round(value) / (one.by ?? 1) : value / (one.by ?? 1),
				)
			: [];

describe("Spectrogram", () => {
	it.each([
		["straight", { colorSteps: 9 }],
		["round, as lines, swept", { layout: "round", drawnAs: "lines", sweeps: [{ at: 0.4 }] }],
		["round, as dots", { layout: "round", drawnAs: "dots" }],
	] as const)("each setting changes what's drawn, or says why not: %s", (_, own) => {
		const start = spectrogramOf();
		const [sweep] = start.spectrogram.sweeps;
		const at = "sweeps" in own ? own.sweeps[0].at : 0;
		const base = spectrogramOf({ ...own, sweeps: [{ ...sweep, at }] } as object);
		const now = drawn(base);
		const bad = ownSettingsOf("spectrogram").filter((one) => {
			if (one.isLeftOut?.(base)) {
				return false;
			}

			const changes = valuesOf(one).some(
				(value) => drawn({ ...base, ...ownPatch(base, one.path, value) }) !== now,
			);

			return changes === ((one.whyOff?.(base) ?? null) !== null);
		});
		expect(bad.map(({ path }) => path)).toEqual([]);
		expect(ownValueOf(base, "spectrogram.sweeps.*.at")).toBe(at);
	});

	it.each(SPECTROGRAM_SOUNDS)(
		"each setting of a sound changes it, or says why not: %s",
		(sound) => {
			const plain = { ...newVoice(spectrogramOf(), "v1", sound), x: 0.4, y: 0.7 };
			const held = (voice: typeof plain) => spectrogramOf({ dealsVoices: false, voices: [voice] });
			const full = { echoes: 6, repeats: 3, wobble: 0.5, bend: 1 };
			const breaths = [0, 0.5, 1].map((breath) => ({ ...full, breath }));

			for (const more of [{}, ...breaths, { ...full, echoes: 1, breath: 1 }]) {
				const voice = SpectrogramVoiceSchema.parse({ ...plain, ...more });
				const now = drawn(held(voice));
				const bad = VOICE_SETTINGS.filter((one) => {
					if (one.isLeftOut?.(voice)) {
						return false;
					}

					const changes = valuesOf(one).some(
						(value) => drawn(held({ ...voice, [one.path]: value })) !== now,
					);

					return changes === ((one.whyOff?.(voice) ?? null) !== null);
				});
				expect(bad.map(({ path }) => path)).toEqual([]);
			}
		},
	);

	it.each([
		["straight", {}, 0, 0.5],
		["in rows", { laneCount: 3 }, 0, 0.5],
		["gone by a little", { pitchStretch: 0.4 }, 0.3, 0.5],
		// Time goes round by the bottom to the left.
		["round", { layout: "round" }, 0, 0.3],
		["round and turned", { layout: "round" }, 0.7, 0.3],
	] as const)("a sound and its end are where they're dropped: %s", (_, own, flowShift, x) => {
		const size = { width: 1200, height: 900 };
		const start = spectrogramOf(own as object, { flowShift });
		const listOf = (settings: TPatternSettings) => placedListsOf(settings, size)[0];
		// A voice that arches up from its lowest note and back: held by its top.
		const { id } = listOf(start).items[1];
		const moved = { ...start, ...listOf(start).withMoved(id, 0.42, 0.8) };
		expect(moved.spectrogram.voices).toHaveLength(voicesIn(start).length);
		const pulled = { ...moved, ...listOf(moved).withEndAt?.(id, x, 0.72) };
		const one = listOf(pulled).items.find((item) => item.id === id);
		expect(one?.x).toBeCloseTo(0.42, 2);
		expect(one?.y).toBeCloseTo(0.8, 2);
		expect(one?.end?.[0]).toBeCloseTo(x, 2);
		expect(one?.end?.[1]).toBeCloseTo(0.72, 2);
	});

	it.each(["level", "arch", "slide", "hook", "wave", "song"] as const)(
		"a sound's handle is on its line, however it bends: %s",
		(curve) => {
			const voice = { id: "v1", sound: "call", curve, bend: 0.7, x: 0.5, y: 0.65, length: 0.6 };
			const settings = spectrogramOf({
				dealsVoices: false,
				voices: [SpectrogramVoiceSchema.parse(voice)],
				frayStrength: 0,
				colorSteps: 4,
			});
			const [handle] = placedListsOf(settings, { width: 480, height: 270 })[0].items;
			const [loudest] = makePattern({ ...settings, box: BOX }).shapes.filter(
				({ name }) => name === "Loudness 4",
			);
			const beside = loudest.points.filter(
				({ x }, i) => i % 2 === 0 && x <= 240 && loudest.points[i + 1].x >= 240,
			);
			const middle = beside.reduce((sum, { y }) => sum + y, 0) / beside.length;
			expect(Math.abs(middle - handle.y * 270)).toBeLessThan(7);
		},
	);

	// Whatever fills the list of stretches, a sound is loud in them and silent between them.
	it.each(SPECTROGRAM_SOUNDS)("keeps to its stretches, each a few cells long: %s", (sound) => {
		const [columns, rows] = [400, 120];
		const voice = SpectrogramVoiceSchema.parse({
			...{ id: "v1", sound, curve: "level", length: 0.5, repeats: 50, repeatGap: 0.5 },
			...{ y: 0.6, reach: 0.2, breath: sound === "beat" ? 1 : 0.3 },
		});
		const { spectrogram: look } = spectrogramOf({ tailLength: 0, noiseStrength: 0 });
		const loudness = loudnessIn([voice], { columns, rows, aspect: 1.8 }, look, 5);
		const isOn = new Array<boolean>(columns).fill(false);

		for (const { from, to } of stretchesOf(voice, 5)) {
			isOn.fill(true, Math.round(from * columns), Math.round(to * columns));
		}

		const loudestIn = (c: number) =>
			Math.max(...Array.from({ length: rows }, (_, r) => loudness[r * columns + c]));
		const on = isOn.flatMap((one, c) => (one ? [loudestIn(c)] : []));
		const off = isOn.flatMap((one, c) => (one ? [] : [loudestIn(c)]));
		expect(on.length).toBeGreaterThan(25);
		expect(Math.min(...on)).toBeGreaterThan(0.4);
		// A beat rings on past its own.
		expect(sound === "beat" || Math.max(...off) < 0.02).toBe(true);
	});

	// Links come from anywhere, so nothing they can hold may take a page down.
	it.each([
		["far wider than high", 8000, 16],
		["far higher than wide", 16, 8000],
		["as wide as high", 1600, 1600],
		["all but margin, in rows", 800, 10],
	] as const)(
		"takes a bounded amount of work, whatever it's given: %s",
		(_, maxX, maxY) => {
			const box = { minX: 0, minY: 0, maxX, maxY };

			for (const layout of ["straight", "round"] as const) {
				for (const sound of ["voice", "beat", "hiss"] as const) {
					const voice = { sound, echoes: 60, thickness: 8, reach: 2, breath: 0.9, x: 0.5 };
					const voices = Array.from({ length: MOST_SPECTROGRAM_VOICES }, (_, i) =>
						SpectrogramVoiceSchema.parse({ ...voice, id: `v${i}`, length: 1, y: i / 39 }),
					);
					const own = { layout, voices, dealsVoices: false, roundSize: 2.5, holeSize: 0 };
					const look = { colorSteps: 24, frayStrength: 2, glowStrength: 3, cellStretch: 0.5 };
					const laneCount = maxX === maxY ? 1 : 8;
					const settings = spectrogramOf({ ...own, ...look, laneCount }, { size: 1 });
					const { made, calls } = countingWork(() => makePattern({ ...settings, box }));
					const points = made.shapes.reduce((sum, shape) => sum + shape.points.length, 0);
					// A usual one takes some 5 million, and draws some 100,000 points.
					expect(calls).toBeLessThan(70e6);
					expect(points).toBeLessThan(1_600_000);
				}
			}
		},
		60_000,
	);

	it("runs on into itself as it goes by, so nothing shows where the two meet", () => {
		const voices = [SpectrogramVoiceSchema.parse({ id: "v1", sound: "signal", length: 1 })];
		const settings = { ...spectrogramOf({ dealsVoices: false, voices }), box: BOX, flowShift: 0.3 };
		const [first, ...rest] = makePattern(settings).shapes.filter(
			({ name }) => name === "Loudness 1",
		);
		expect(rest).toHaveLength(1);
		const [ends, starts] = [first, rest[0]].map(({ points, transform }) =>
			points.map(({ x, y }) => ({ x: x + transform.x, y })),
		);
		const seam = 0.7 * 480;
		const beginning = starts.filter(({ x }, i) => i % 2 === 0 && Math.abs(x - seam) < 1e-6);
		expect(beginning.length).toBeGreaterThan(0);

		for (const { y } of beginning) {
			const reaches = ends.some((one, i) => i % 2 === 1 && one.y === y && one.x > seam + 1);
			expect(reaches).toBe(true);
		}

		// At rest it ends where the picture does.
		const still = makePattern({ ...settings, flowShift: 0 }).shapes;
		expect(Math.max(...still.flatMap(({ points }) => points.map(({ x }) => x)))).toBe(480);
	});

	it("goes by without being made again, and stays where it was moved to in a document", () => {
		const still = { ...spectrogramOf(), box: BOX };
		const going = { ...still, flowShift: 0.25 };
		const linesOf = (options: TPattern) =>
			makePattern(options).shapes.filter(({ name }) => name.startsWith("Loudness"));
		const [first] = linesOf(still);
		const [gone] = linesOf(going);
		expect(gone.edges).toBe(linesOf({ ...still, flowShift: 0.6 })[0].edges);
		expect(linesOf(still)[0].edges).toBe(first.edges);
		expect(gone.transform.x).toBeCloseTo(-0.25 * 480);
		expect(drawn({ ...still, flowShift: 1 })).toBe(drawn(still));
		const added = withPatternAdded(newDoc(), going, false);
		const top = added.groups.find((group) => group.pattern)?.id as string;
		const moved = {
			...added,
			shapes: added.shapes.map((shape) => ({
				...shape,
				transform: { ...shape.transform, x: shape.transform.x + 30, y: 12 },
			})),
		};
		const later = withPatternRemade(moved, top, { ...going, flowShift: 0.5 });
		const line = later.shapes.find(({ name }) => name === first.name);
		expect(line?.transform.x).toBeCloseTo(-240 + 30);
		expect(line?.transform.y).toBeCloseTo(12);
	});
});
