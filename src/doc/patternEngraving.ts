import { lightnessOf } from "#/lib/color";
import { clamp, degToRad, type IBounds, seededRandom, TAU } from "#/lib/math";

import { makeEdge, makeGroup, newShape } from "./makers";
import {
	ballForm,
	heapForm,
	hidesOf,
	type IForm,
	type TDarkAt,
	type TPlace3,
	tubeForm,
} from "./patternEngravingForms";
import { darkOn, litBy, unitOf } from "./patternEngravingLight";
import {
	byHand,
	cutField,
	type ICut,
	type IHatch,
	knotsOf,
	PER_KNOT,
	type THides,
	type TRun,
} from "./patternEngravingLines";
import { hasSky, type TEngravingForm } from "./patternEngravingLook";
import {
	clothOf,
	cutRays,
	DISK,
	horizonOf,
	type ISheet,
	skyOf,
	wavesOf,
} from "./patternEngravingSheets";
import {
	atShareOf,
	backdropOf,
	type IPatternMade,
	markColorsOf,
	middleOf,
	numberedIds,
	rampOf,
	type TPatternOptions,
	throwOfId,
} from "./patternParts";
import type { TPoint, TShape } from "./schema";

/**
 * Engraving: a picture of solid, lit things made only of lines, as an old steel or copper plate
 * is. The lines run over the form (`patternEngravingLines.ts`), swell where it's dark
 * (`patternEngravingLight.ts`), are crossed by others where it's darker still, and break up into
 * flicks towards the light. The things are in `patternEngravingForms.ts`, what they lie on or hang
 * before in `patternEngravingSheets.ts`. What's behind something is cut, not covered.
 */

const hundredths = (value: number) => Math.round(value * 100) / 100 + 0;

/** Every line of one ink as one shape, each point with its share of the widest line's width. */
const inkShape = (name: string, runs: TRun[], color: string, box: IBounds) => {
	const idOf = numberedIds("e");
	const points: TPoint[] = [];
	const edges: TShape["edges"] = [];
	let widest = 0.1;
	for (const run of runs) {
		for (let k = PER_KNOT - 1; k < run.length; k += PER_KNOT) {
			widest = Math.max(widest, run[k]);
		}
	}
	widest = hundredths(widest + 0.005);
	for (const run of runs) {
		let before = "";
		for (let k = 0; k < run.length; k += PER_KNOT) {
			const id = idOf();
			points.push({
				id,
				x: hundredths(clamp(run[k] + box.minX, box.minX, box.maxX)),
				y: hundredths(clamp(run[k + 1] + box.minY, box.minY, box.maxY)),
				isDot: false,
				cornerRadius: null,
				widthShare: Math.round(Math.min(run[k + 6] / widest, 1) * 1e4) / 1e4,
			});
			if (k > 0) {
				const last = k - PER_KNOT;
				edges.push({
					...makeEdge(
						before,
						id,
						[hundredths(run[last + 2]), hundredths(run[last + 3])],
						[hundredths(run[k + 4]), hundredths(run[k + 5])],
					),
					id: idOf(),
				});
			}
			before = id;
		}
	}
	return newShape({
		name,
		points,
		edges,
		origin: middleOf(box),
		fill: null,
		stroke: {
			enabled: edges.length > 0,
			paint: { kind: "solid", color },
			width: widest,
			cap: "butt",
			join: "round",
		},
	} as Partial<TShape>);
};

/** A thing as the balls it's made of, where it stands in the picture. */
const formOf = (
	one: TEngravingForm,
	{ box, seed, size, variant, engraving }: TPatternOptions,
): IForm => {
	const unit = unitOf(box);
	const [x, y] = atShareOf(box, [one.x, one.y]);
	const radius = (one.size * unit) / 2;
	const [turn, tilt] = [degToRad(one.turn), degToRad(one.tilt)];
	/** A place of it as it lies in the page: leant back by its tilt, then turned. */
	const placed = ([px, py, pz]: TPlace3, z: number): TPlace3 => {
		const ty = py * Math.cos(tilt) - pz * Math.sin(tilt);
		const tz = py * Math.sin(tilt) + pz * Math.cos(tilt);
		return [
			x + px * Math.cos(turn) - ty * Math.sin(turn),
			y + px * Math.sin(turn) + ty * Math.cos(turn),
			z + tz,
		];
	};
	switch (one.kind) {
		case "ring": {
			const thick = radius * 0.3;
			const around = radius - thick;
			return tubeForm(
				(share) => ({
					at: placed(
						[Math.cos(TAU * share) * around, Math.sin(TAU * share) * around, 0],
						around * Math.abs(Math.sin(tilt)) + thick,
					),
					radius: thick,
				}),
				{ count: 120, isClosed: true },
			);
		}
		case "knot": {
			const thick = radius * 0.19;
			return tubeForm(
				(share) => {
					const a = TAU * share;
					const far = radius * (0.54 + 0.27 * Math.cos(3 * a));
					return {
						at: placed(
							[Math.cos(2 * a) * far, Math.sin(2 * a) * far, radius * 0.3 * Math.sin(3 * a)],
							radius * (0.5 + 0.6 * Math.abs(Math.sin(tilt))),
						),
						radius: thick,
					};
				},
				{ count: 240, isClosed: true },
			);
		}
		case "shell": {
			const [turns, grows] = [4.5, 2.35];
			const first = grows ** -turns;
			const scale = radius / 1.05;
			return tubeForm(
				(share) => {
					const a = turns * TAU * share;
					const far = grows ** (a / TAU) * first * scale;
					return {
						at: placed(
							[Math.cos(a) * far * 0.62, Math.sin(a) * far * 0.62, (scale - far) * 0.55],
							radius * 0.45,
						),
						radius: far * 0.44,
					};
				},
				{ count: 260, isOpen: true },
			);
		}
		case "cloud": {
			const random = seededRandom(seed * 131 + throwOfId(one.id) * 977 + 5);
			const balls: number[] = [];
			const heads: number[] = [];
			// In front of those that hang higher.
			const z = variant === "clouds" || variant === "sea" ? one.y * unit * 2 : radius * 0.4;
			const count = 5;
			for (let i = 0; i < count; i++) {
				const t = (i + 0.5) / count - 0.5;
				const r = radius * (0.6 - Math.abs(t) * 0.72) * (0.82 + random() * 0.36);
				const [hx, hy] = [x + t * radius * 2.1, y + radius * 0.22 - r * 0.5];
				heads.push(hx, hy, z + r * 0.5, r);
				// Some in front of it, for its face.
				for (let k = 0; k < 4; k++) {
					const [a, out] = [random() * TAU, r * (0.2 + random() * 0.45)];
					balls.push(
						hx + Math.cos(a) * out * 1.2,
						hy + Math.sin(a) * out * 0.8,
						z + r * (0.95 + random() * 0.25),
						r * (0.26 + random() * 0.24),
					);
				}
				const billows = 7;
				for (let k = 0; k < billows; k++) {
					const a = -Math.PI * (-0.16 + (1.32 * (k + random() * 0.8)) / billows);
					const low = Math.sin(a) > 0 ? 0.75 : 1;
					const own = r * (0.3 + random() * 0.3) * low;
					const out = r * (0.78 + random() * 0.2);
					balls.push(
						hx + Math.cos(a) * out,
						hy + Math.sin(a) * out * low,
						z + r * (0.35 + random() * 0.6),
						own,
					);
				}
			}
			return heapForm(
				Float64Array.from([...heads, ...balls]),
				Float64Array.from(heads),
				engraving.bend,
				size,
			);
		}
		default:
			return ballForm(x, y, radius * 0.95, radius, tilt);
	}
};

/** A light in the sky, as rings that all but touch. */
const diskOf = (x: number, y: number, radius: number, size: number): ICut[] => {
	const count = Math.max(Math.round((radius * 0.9) / (size * 0.5)), 3);
	const apart = (radius * 0.9) / count;
	return Array.from({ length: count }, (_, ring) => {
		const own = apart * (ring + 0.5);
		const steps = 48;
		const turns = Array.from({ length: steps + 1 }, (_, i) => (TAU * i) / steps);
		return {
			xs: turns.map((turn) => x + Math.cos(turn) * own),
			ys: turns.map((turn) => y + Math.sin(turn) * own),
			widths: turns.map(() => apart * 0.86),
		};
	});
};

/** No line is longer than this from one point to the next, in line spacings. */
const LONGEST_EDGE = 12;

/** How fine lines go: so many across a square as large as the picture, however large that is. */
const MOST_LINES = 440;

export const engravingIn = (asked: TPatternOptions): IPatternMade => {
	const { colors, engraving, seed } = asked;
	// Drawn from a corner of 0, 0 and moved after, so it's the same wherever it is.
	const { minX, minY, maxX, maxY } = asked.box;
	const box = { minX: 0, minY: 0, maxX: maxX - minX, maxY: maxY - minY };
	const area = box.maxX * box.maxY;
	const size = Math.max(asked.size, Math.sqrt(area) / MOST_LINES);
	const variant = asked.variant;
	const options = { ...asked, box, size, variant };
	const group = makeGroup("Engraving");
	const unit = unitOf(box);
	const lights = litBy(options);
	const items = engraving.forms;
	const forms = items.map((one) => formOf(one, options));
	const isOutdoors = hasSky(variant);
	const waves = variant === "sea" ? wavesOf(options, lights) : [];
	const marks = markColorsOf(colors);
	// A pale ink on a dark ground draws the light, not the dark.
	const isPale = lightnessOf(marks[0]) > lightnessOf(colors[0]);
	const inked = (dark: number) => (isPale ? 1 - dark : dark);
	const hidden = hidesOf(forms);
	const sheet: ISheet | null = isOutdoors ? null : clothOf(options, forms, lights);
	if (sheet && isPale) {
		sheet.darks.forEach((dark, k) => {
			sheet.darks[k] = 1 - dark;
		});
	}
	const skyAt = isOutdoors ? skyOf(options, lights) : null;
	const longest = size * LONGEST_EDGE;
	/** How much ink each thing takes, the same for every hatch laid over it. */
	const darkAts = items.map((one, k): TDarkAt => {
		const form = forms[k];
		// In a sky the light is as far before each thing as before the next.
		const own = isOutdoors
			? lights.map((light) => ({ ...light, z: light.z + form.shades[2] }))
			: lights;
		const darkAt = darkOn(form, isOutdoors ? [form] : forms, own, options, unit, one.darkness);
		return isPale ? (...at) => 1 - darkAt(...at) : darkAt;
	});
	const layers: { name: string; color: string; runs: TRun[] }[] = [];
	/** Where lines of an ink are gathered. */
	const layerOf = (name: string, color: string) => {
		const known = layers.find((one) => one.name === name && one.color === color);
		if (known) {
			return known.runs;
		}
		const runs: TRun[] = [];
		layers.push({ name, color, runs });
		return runs;
	};
	engraving.hatches.forEach((hatch, i) => {
		const cutWith: IHatch = {
			spacing: size * hatch.spacing,
			weight: hatch.weight * engraving.lineStrength,
			startsAt: hatch.startsAt,
			breaksOver: 0.02 + engraving.flicks * 0.3,
			flickLength: size * 4,
		};
		const name = i === 0 ? "Lines" : `Cross-hatching ${i}`;
		const add = (cuts: ICut[], hides: THides | null, tone: number) => {
			const runs = layerOf(name, rampOf(marks, hatch.tone || tone));
			const dx = hatch.shiftX * size;
			const dy = hatch.shiftY * size;
			// Nothing's cut past the edge of the page, wherever the plate is laid.
			const onPage: THides = (x, y, z) => {
				const off = Math.max(-x - dx, x + dx - box.maxX, -y - dy, y + dy - box.maxY);
				return off > 0 || !hides ? off : Math.max(off, hides(x, y, z));
			};
			for (const cut of byHand(cuts, engraving.handStrength, size, seed, box)) {
				for (const run of knotsOf(cut, onPage, longest)) {
					// A plate laid a little off takes everything on it along.
					for (let k = 0; k < run.length; k += PER_KNOT) {
						run[k] += dx;
						run[k + 1] += dy;
					}
					runs.push(run);
				}
			}
		};
		if (sheet) {
			const { field, heights, darks } = sheet;
			const angle = degToRad(hatch.angle);
			const [c, s] = [Math.cos(angle), Math.sin(angle)];
			const us = new Float32Array(heights.length);
			const alongs = new Float32Array(heights.length);
			for (let k = 0; k < us.length; k++) {
				const x = (k % field.columns) * field.step;
				const y = Math.floor(k / field.columns) * field.step;
				us[k] = (y * c - x * s + heights[k] * engraving.bend) / cutWith.spacing + 0.5;
				alongs[k] = x * c + y * s;
			}
			add(cutField(field, us, darks, alongs, cutWith), forms.length > 0 ? hidden() : null, 0);
		}
		waves.forEach(({ field, darks, courses, crestAt }, k) => {
			const angle = degToRad(hatch.angle);
			const [c, s] = [Math.cos(angle), Math.sin(angle)];
			const us = new Float32Array(darks.length);
			const alongs = new Float32Array(darks.length);
			const inks = new Float32Array(darks.length);
			for (let at = 0; at < us.length; at++) {
				const x = (at % field.columns) * field.step;
				us[at] = (courses[at] * c - x * s) / cutWith.spacing + 0.5;
				alongs[at] = x * c + courses[at] * s;
				inks[at] = inked(darks[at]);
			}
			const before = waves.slice(k + 1);
			const others = forms.length > 0 ? hidden() : null;
			add(
				cutField(field, us, inks, alongs, cutWith),
				(x, y, z) =>
					Math.max(
						crestAt(x) - y,
						others?.(x, y, z) ?? -1e6,
						...before.slice(0, 3).map((one) => y - one.crestAt(x)),
					),
				0,
			);
			if (i === 0 && engraving.outlineStrength > 0) {
				const cut: ICut = { xs: [], ys: [], widths: [] };
				for (let x = box.minX; x <= box.maxX; x += 5) {
					cut.xs.push(x);
					cut.ys.push(crestAt(x));
					cut.widths.push(engraving.outlineStrength * size * 0.16);
				}
				add(
					[cut],
					(x, y, z) =>
						Math.max(others?.(x, y, z) ?? -1e6, ...before.map((one) => y - one.crestAt(x))),
					0,
				);
			}
		});
		if (skyAt && lights.length > 0 && i === 0) {
			const cuts = cutRays(
				options,
				lights[0],
				waves.length > 0 ? horizonOf(options) : box.maxY,
				(...at) => inked(skyAt(...at)),
				cutWith,
			);
			const others = forms.length > 0 ? hidden() : null;
			add(
				cuts,
				waves.length > 0
					? (x, y, z) =>
							Math.max(others?.(x, y, z) ?? -1e6, ...waves.map((one) => y - one.crestAt(x)))
					: others,
				0,
			);
		}
		// On a dark ground the light itself is what there's most ink on: rings close together.
		if (isOutdoors && isPale && i === 0) {
			for (const { x, y } of lights) {
				const others = forms.length > 0 ? hidden() : null;
				add(
					diskOf(x, y, DISK * unit, size),
					(...at) =>
						Math.max(others?.(...at) ?? -1e6, ...waves.map((one) => at[1] - one.crestAt(at[0]))),
					0,
				);
			}
		}
		items.forEach((one, k) => {
			const form = forms[k];
			const darkAt = darkAts[k];
			const cuts = form.cut(cutWith, degToRad(one.turn + hatch.angle), darkAt);
			const { isOutside } = form;
			const others = hidden(isOutside ? form : null);
			add(
				cuts,
				isOutside ? (x, y, z) => Math.max(others(x, y, z), isOutside(x, y)) : others,
				one.tone,
			);
			if (i > 0 || engraving.outlineStrength === 0) {
				return;
			}
			const round = form.edges().map(({ places, facings }): ICut => {
				const cut: ICut = { xs: [], ys: [], widths: [], depths: [] };
				places.forEach(([x, y, z], at) => {
					const dark = darkAt(x, y, z, ...facings[at]);
					cut.xs.push(x);
					cut.ys.push(y);
					cut.depths?.push(z + 0.5);
					cut.widths.push(engraving.outlineStrength * size * (0.05 + 0.2 * dark));
				});
				return cut;
			});
			add(
				round,
				isOutside
					? (x, y, z) => Math.max(others(x, y, z), Math.abs(isOutside(x, y)) - 0.6)
					: others,
				one.tone,
			);
		});
	});
	return {
		shapes: [
			backdropOf(asked, group.id),
			...layers.map(({ name, color, runs }) => ({
				...inkShape(name, runs, color, asked.box),
				groupId: group.id,
			})),
		],
		groups: [group],
	};
};
