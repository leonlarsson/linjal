import { lightnessOf } from "#/lib/color";
import { keptByKey } from "#/lib/maps";
import { clamp, degToRad, type IBounds, lerp, seededRandom, TAU } from "#/lib/math";

import { makeGroup, newShapeOf } from "./makers";
import {
	ballForm,
	heapForm,
	hidesOf,
	type IForm,
	joinedForm,
	type TDarkAt,
	type TPlace3,
	tubeForm,
} from "./patternEngravingForms";
import { darkOn, type ILit, litBy, unitOf } from "./patternEngravingLight";
import {
	byHand,
	cutAlong,
	cutField,
	DRAWN_IN,
	HAIR,
	type IHatch,
	type IInk,
	type ILine,
	type IStops,
	newInk,
	PER_KNOT,
	printCut,
	type THides,
	type TOnCut,
} from "./patternEngravingLines";
import { hasSky, movesOf, type TEngravingForm } from "./patternEngravingLook";
import { horizonOf, seaOf } from "./patternEngravingSea";
import { clothOf, cutRays, DISK, skyOf } from "./patternEngravingSheets";
import {
	atShareOf,
	backdropOf,
	type IPatternMade,
	markColorsOf,
	middleOf,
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

/** Halves go up, also those a last digit short of one. */
const hundredths = (value: number) => Math.round(value * 100 + HAIR) / 100 + 0;

/** The ids an ink's points and edges are numbered by: the same from picture to picture. */
const ids: string[] = [];

const idAt = (number: number) => {
	while (ids.length <= number) {
		ids.push(`e${ids.length.toString(36)}`);
	}

	return ids[number];
};

type TInked = Pick<TShape, "points" | "edges"> & { widest: number };

/** The lines last made of the same inks, so that in other colors they're the very same ones. */
const inkedBefore = new WeakMap<IInk, { inks: IInk[]; box: IBounds; lines: TInked }>();

const inkedLines = (inks: IInk[], box: IBounds): TInked => {
	const known = inkedBefore.get(inks[0]);

	if (
		known?.inks.length === inks.length &&
		known.inks.every((ink, i) => ink === inks[i]) &&
		JSON.stringify(known.box) === JSON.stringify(box)
	) {
		return known.lines;
	}

	const lines = linesOf(inks, box);
	inkedBefore.set(inks[0], { inks, box, lines });

	return lines;
};

/** As wide as a stroke can be: past it, a line of a very large picture is as wide as that. */
const WIDEST_STROKE = 200;

/** The lines of inks laid over each other, each point with its share of the widest line's width. */
const linesOf = (inks: IInk[], box: IBounds): TInked => {
	const points: TPoint[] = [];
	const edges: TShape["edges"] = [];
	let widest = 0.1;

	for (const { knots, used } of inks) {
		for (let k = PER_KNOT - 1; k < used; k += PER_KNOT) {
			widest = Math.max(widest, knots[k]);
		}
	}

	widest = Math.min(hundredths(widest + 0.005), WIDEST_STROKE);
	let numbered = 0;

	for (const { knots, ends, lines } of inks) {
		let k = 0;

		for (let line = 0; line < lines; line++) {
			let before = "";

			for (; k < ends[line]; k += PER_KNOT) {
				const id = idAt(numbered++);
				points.push({
					id,
					x: hundredths(clamp(knots[k] + box.minX, box.minX, box.maxX)),
					y: hundredths(clamp(knots[k + 1] + box.minY, box.minY, box.maxY)),
					isDot: false,
					cornerRadius: null,
					widthShare: Math.round(Math.min(knots[k + 6] / widest, 1) * 1e4 + HAIR) / 1e4,
				});

				if (before !== "") {
					const last = k - PER_KNOT;
					edges.push({
						id: idAt(numbered++),
						a: before,
						b: id,
						handleA: [hundredths(knots[last + 2]), hundredths(knots[last + 3])],
						handleB: [hundredths(knots[k + 4]), hundredths(knots[k + 5])],
						color: null,
						width: null,
						isHidden: false,
					});
				}

				before = id;
			}
		}
	}

	return { points, edges, widest };
};

/** Every line of one color as one shape. */
const inkShape = (name: string, inks: IInk[], color: string, box: IBounds) => {
	const { points, edges, widest } = inkedLines(inks, box);

	return newShapeOf({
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

/** How far each link of a chain is turned from the last, on the line they hang along. */
const CROSSED = Math.PI / 4;

/** One ring, or several each through the next, `radius` from the middle to the far end of all. */
const chainOf = (
	links: number,
	radius: number,
	{
		flowed,
		tilt,
		placed,
		laid,
	}: {
		flowed: number;
		tilt: number;
		placed: (own: TPlace3, z: number) => TPlace3;
		laid: (own: TPlace3) => TPlace3;
	},
): IForm => {
	const isOne = links === 1;
	// A link's thickness, its length and how far on the next one is, against its half width.
	const thick = isOne ? 3 / 7 : 0.25;
	const long = isOne ? 1 : 1.16;
	const pitch = 2 * long - 2.5 * thick;
	const scale = radius / (((links - 1) * pitch) / 2 + long + thick);
	const sag = isOne ? 0 : 0.16 + 0.085 * Math.min(links - 1, 6);
	const middles = Array.from({ length: links }, (_, i) => {
		const angle = links > 1 ? sag * (1 - (2 * i) / (links - 1)) : 0;

		return { angle, x: 0, y: 0 };
	});

	for (let i = 1; i < links; i++) {
		const way = (middles[i].angle + middles[i - 1].angle) / 2;
		middles[i].x = middles[i - 1].x + Math.cos(way) * pitch * scale;
		middles[i].y = middles[i - 1].y + Math.sin(way) * pitch * scale;
	}

	const last = middles[links - 1];
	const lowest = Math.max(...middles.map(({ y }) => y));

	return joinedForm(
		middles.map(({ angle, x, y }, i) => {
			const roll = Math.PI * flowed + (isOne ? 0 : i % 2 === 0 ? CROSSED : -CROSSED);
			const [ac, as] = [Math.cos(angle), Math.sin(angle)];
			const [rc, rs] = [Math.cos(roll), Math.sin(roll)];
			const leant = Math.sin(tilt + roll);
			const lift = isOne ? Math.sqrt(leant * leant + 0.01) : 0.75;
			/** A way of the link's own: rolled over on its length, then turned to hang with the rest. */
			const turned = (px: number, py: number): TPlace3 => [
				px * ac - py * rc * as,
				px * as + py * rc * ac,
				py * rs,
			];

			return tubeForm(
				(share) => {
					const [c, s] = [Math.cos(TAU * share), Math.sin(TAU * share)];
					const [px, py, pz] = turned(c * long * scale, s * scale);

					return {
						at: placed([px + x - last.x / 2, py + y - lowest / 2, pz], scale * (lift + thick)),
						radius: thick * scale,
						out: laid(turned(c, s * long)),
					};
				},
				{ count: 96, turn: 0.2, isClosed: true, isMirrored: true },
			);
		}),
	);
};

/** A thing as the balls it's made of, where it stands in the picture. */
const formOf = (
	one: TEngravingForm,
	{ box, seed, size, variant, engraving, flowShift }: TPatternOptions,
): IForm => {
	const unit = unitOf(box);
	const [x, y] = atShareOf(box, [one.x, one.y]);
	const radius = (one.size * unit) / 2;
	const [turn, tilt] = [degToRad(one.turn), degToRad(one.tilt)];
	/** A way of its own as it lies in the page: leant back by its tilt, then turned. */
	const laid = ([px, py, pz]: TPlace3): TPlace3 => {
		const ty = py * Math.cos(tilt) - pz * Math.sin(tilt);
		const tz = py * Math.sin(tilt) + pz * Math.cos(tilt);

		return [
			px * Math.cos(turn) - ty * Math.sin(turn),
			px * Math.sin(turn) + ty * Math.cos(turn),
			tz,
		];
	};
	/** A place of it in the picture, its middle `z` over the page. */
	const placed = (own: TPlace3, z: number): TPlace3 => {
		const [px, py, pz] = laid(own);

		return [x + px, y + py, z + pz];
	};
	// Some turn as the picture flows, by so much that they come to look as they did.
	const flowed = movesOf(variant) === "forms" ? flowShift : 0;

	switch (one.kind) {
		case "ring":
			return chainOf(Math.round(one.links), radius, { flowed, tilt, placed, laid });
		case "knot": {
			const thick = radius * 0.19;
			const spun = (TAU / 3) * flowed;

			return tubeForm(
				(share) => {
					const a = TAU * share;
					const far = radius * (0.54 + 0.27 * Math.cos(3 * a));
					const [c, s] = [Math.cos(2 * a + spun), Math.sin(2 * a + spun)];

					return {
						at: placed(
							[c * far, s * far, radius * 0.3 * Math.sin(3 * a)],
							radius * (0.5 + 0.6 * Math.abs(Math.sin(tilt))),
						),
						radius: thick,
						out: laid([c, s, 0]),
					};
				},
				{ count: 240, turn: 0.2, isClosed: true, repeats: 3 },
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
					const [c, s] = [Math.cos(a), Math.sin(a)];

					return {
						at: placed([c * far * 0.62, s * far * 0.62, (scale - far) * 0.55], radius * 0.45),
						radius: far * 0.44,
						out: laid([c, s, 0]),
						// Each turn lies over the edge of the next one out, however the shell leans.
						over: (scale - far) * 0.7 * Math.cos(tilt),
					};
				},
				{ count: 260, turn: 0.35, isOpen: true },
			);
		}
		case "cloud": {
			const random = seededRandom(seed * 131 + throwOfId(one.id) * 977 + 5);
			const balls: number[] = [];
			const heads: number[] = [];
			// In front of those that hang higher.
			const z = variant === "clouds" || variant === "sea" ? one.y * unit * 2 : radius * 0.4;
			const count = 5;
			// Laid flat, its billows are lower and lie farther to the sides, all on one foot.
			const low = 1 - 0.62 * one.flatness;
			const foot = y + radius * 0.3 * low;
			const settled = (at: number, own: number) => lerp(at, Math.min(at, foot - own), one.flatness);

			for (let i = 0; i < count; i++) {
				const t = (i + 0.5) / count - 0.5;
				const r = radius * (0.6 - Math.abs(t) * 0.72) * (0.82 + random() * 0.36) * low;
				const long = 1 + 0.9 * one.flatness * (1 - Math.abs(t) * 1.8);
				const [hx, hy] = [x + t * radius * 2.1, y + radius * 0.22 * low - r * 0.5];
				heads.push(hx, settled(hy, r), z + r * 0.5, r);

				// Some in front of it, for its face.
				for (let k = 0; k < 4; k++) {
					const [a, out] = [random() * TAU, r * (0.2 + random() * 0.45)];
					const near = r * (0.95 + random() * 0.25);
					const own = r * (0.26 + random() * 0.24);
					balls.push(
						hx + Math.cos(a) * out * 1.2 * long,
						settled(hy + Math.sin(a) * out * 0.8, own),
						z + near,
						own,
					);
				}

				const billows = 7;

				for (let k = 0; k < billows; k++) {
					const a = -Math.PI * (-0.16 + (1.32 * (k + random() * 0.8)) / billows);
					const under = Math.sin(a) > 0 ? 0.75 : 1;
					const own = r * (0.3 + random() * 0.3) * under;
					const out = r * (0.78 + random() * 0.2);
					balls.push(
						hx + Math.cos(a) * out * long,
						settled(hy + Math.sin(a) * out * under, own),
						z + r * (0.35 + random() * 0.6),
						own,
					);
				}
			}

			// As far to the sides as it's near its foot.
			const ends = [0, 1, 2, 3, 4].map((i) => [heads[i * 4], heads[i * 4]]);

			for (let i = 0; i < balls.length; i += 4) {
				if (foot - balls[i + 1] < balls[i + 3] * 1.6) {
					ends.push([balls[i], balls[i]]);
				}
			}

			return heapForm(
				Float64Array.from([...heads, ...balls]),
				Float64Array.from(heads),
				engraving.bend,
				size,
				one.flatness > 0
					? {
							from: Math.min(...ends.map(([left]) => left)),
							to: Math.max(...ends.map(([, right]) => right)),
							y: foot,
							z: z + radius * 0.2,
							reach: radius * 0.07,
							level: one.flatness * 0.8,
						}
					: null,
			);
		}
		default:
			return ballForm([x, y, radius * 0.95], radius, { turn, tilt });
	}
};

/** A cloud's shade: the lower and longer it lies, the softer, gathering towards its foot. */
const softened = (darkAt: TDarkAt, { minY, maxY }: IForm["reach"], flatness: number): TDarkAt =>
	flatness === 0
		? darkAt
		: (x, y, ...facing) => {
				const down = clamp((y - minY) / (maxY - minY || 1), 0, 1);

				return lerp(darkAt(x, y, ...facing), 0.08 + 0.5 * down * down, flatness * 0.75);
			};

/** A light in the sky, as rings that all but touch. */
const diskOf = (x: number, y: number, radius: number, size: number): ILine[] => {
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

/** What a part of the picture is printed with: one hatch of it. */
interface IPress {
	cutWith: IHatch;
	/** The way its lines run (radians). */
	angle: number;
	isFirst: boolean;
	/** Takes lines as they're cut and prints them in an ink, but for what's hidden. */
	onto: (
		hides: THides | null,
		tone: number,
		more?: { ends?: THides | null; shortest?: number; thins?: IStops["thins"] },
	) => TOnCut;
}

/** No line is longer than this from one point to the next, in line spacings. */
const LONGEST_EDGE = 12;

/** How far an edge is turned from the lights, from 0 right at them to 1 away from them all. */
const shadeOn = (lights: ILit[], x: number, y: number, z: number, [nx, ny, nz]: TPlace3) => {
	let lit = 0;

	for (const light of lights) {
		const [dx, dy, dz] = [light.x - x, light.y - y, light.z - z];
		const far = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
		lit += ((dx * nx + dy * ny + dz * nz) / far) * light.strength;
	}

	return clamp(0.55 - lit * 0.9, 0, 1);
};

/** How wide an outline is, in line spacings: a hair in the light, and it swells into the dark. */
const outlineAt = (shade: number) => 0.07 + 0.42 * shade * shade * (3 - 2 * shade);

/** How fine lines go: so many across a square as large as the picture, however large that is. */
const MOST_LINES = 440;

/** The lines of one ink that a part of the picture was printed in, by how dark that ink is. */
interface IPrint {
	name: string;
	tone: number;
	ink: IInk;
}

/** What each hatch in turn prints of a part of the picture, in the order it does. */
type TPrints = IPrint[][];

/**
 * What stands still while a picture moves is made once: its things, the lines on them, and all the
 * rest where only its colors change. A few pictures' at once, for a document that has as many.
 */
const MOST_PICTURES = 3;
const keptThings = keptByKey<{ forms: IForm[]; hidden: ReturnType<typeof hidesOf> }>(MOST_PICTURES);
const keptOnThings = keptByKey<TPrints>(MOST_PICTURES);
const keptRest = keptByKey<TPrints>(MOST_PICTURES);

export const engravingIn = (asked: TPatternOptions): IPatternMade => {
	const { colors, engraving, seed } = asked;
	// Drawn from a corner of 0, 0 and moved after, so it's the same wherever it is.
	const { minX, minY, maxX, maxY } = asked.box;
	const box = { minX: 0, minY: 0, maxX: maxX - minX, maxY: maxY - minY };
	const area = box.maxX * box.maxY;
	const size = Math.max(asked.size, Math.sqrt(area) / MOST_LINES);
	const variant = asked.variant;
	// A whole turn is no turn: the same lines, not only the same picture.
	const turned = asked.flowShift - Math.floor(asked.flowShift + HAIR);
	const flowShift = turned < HAIR ? 0 : turned;
	const options = { ...asked, box, size, variant, flowShift };
	const group = makeGroup("Engraving");
	const unit = unitOf(box);
	const lights = litBy(options);
	const items = engraving.forms;
	const isOutdoors = hasSky(variant);
	const marks = markColorsOf(colors);
	// A pale ink on a dark ground draws the light, not the dark.
	const isPale = lightnessOf(marks[0]) > lightnessOf(colors[0]);
	const inked = (dark: number) => (isPale ? 1 - dark : dark);
	const longest = size * LONGEST_EDGE;
	const widest = Math.max(1, ...engraving.hatches.map(({ spacing }) => spacing));
	const moves = movesOf(variant);
	const thingsBy = JSON.stringify([
		[box, size, variant, seed, engraving.bend, widest, items],
		moves === "forms" ? flowShift : 0,
	]);
	const { forms, hidden } = keptThings(thingsBy, () => {
		const made = items.map((one) => formOf(one, options));

		return { forms: made, hidden: hidesOf(made, size * widest) };
	});
	const waver = byHand(engraving.handStrength, size, seed, box);
	/** Prints what `cut` cuts of a part of the picture, hatch by hatch. */
	const printed = (cutPart: (press: IPress) => void): TPrints =>
		engraving.hatches.map((hatch, i) => {
			const prints: IPrint[] = [];
			const spacing = size * hatch.spacing;
			const cutWith: IHatch = {
				spacing,
				weight: hatch.weight * engraving.lineStrength,
				startsAt: hatch.startsAt,
				breaksOver: 0.02 + engraving.flicks * 0.22,
			};
			const plate = {
				shiftX: hatch.shiftX * size,
				shiftY: hatch.shiftY * size,
				width: box.maxX,
				height: box.maxY,
			};
			cutPart({
				cutWith,
				angle: degToRad(hatch.angle),
				isFirst: i === 0,
				onto: (hides, ownTone, { ends, shortest = 0, thins } = {}) => {
					const name = i === 0 ? "Lines" : `Cross-hatching ${i}`;
					const tone = hatch.tone || ownTone;
					const last = prints.at(-1);
					const ink = last?.tone === tone ? last.ink : newInk();

					if (ink !== last?.ink) {
						prints.push({ name, tone, ink });
					}

					const stops: IStops = { hides, plate, ends, thins, waver };
					const lengths = { spacing, longest, shortest };

					return (cut) => printCut(ink, cut, stops, lengths);
				},
			});

			return prints;
		});
	const unmoved = forms.length > 0 ? hidden() : null;
	/** What the things lie on or hang before. */
	const printRest = () => {
		const sheet = isOutdoors ? null : clothOf(options, forms, lights, thingsBy);

		if (sheet && isPale) {
			sheet.darks.forEach((dark, k) => {
				sheet.darks[k] = 1 - dark;
			});
		}

		const sea = variant === "sea" ? seaOf(options, lights, isPale) : null;
		const skyAt = isOutdoors ? skyOf(options, lights) : null;

		return printed(({ cutWith, angle, isFirst, onto }) => {
			if (sheet) {
				const { us, slopes, alongs } = sheet.laid(angle, cutWith.spacing);
				cutField(sheet.field, us, slopes, sheet.darks, alongs, cutWith, onto(unmoved, 0));
			}

			if (sea) {
				const hides: THides = (x, y, flat) =>
					Math.max(sea.hides(x, y, flat), unmoved?.(x, y, 0) ?? -1e6);
				sea.cut(cutWith, angle, onto(hides, 0));

				if (isFirst && engraving.outlineStrength > 0) {
					const wide = engraving.outlineStrength * size * (isPale ? 0.16 : 0.3);
					const crested = onto(unmoved, 0);

					for (const cut of sea.crests) {
						cutAlong(cut, crested, wide);
					}
				}
			}

			if (!skyAt || !isFirst) {
				return;
			}

			const hides: THides | null = sea
				? (x, y, z) => Math.max(unmoved?.(x, y, z) ?? -1e6, y - sea.topAt(x))
				: unmoved;

			if (lights.length > 0) {
				cutRays(
					options,
					lights[0],
					sea ? horizonOf(options) : box.maxY,
					(...at) => inked(skyAt(...at)),
					cutWith,
					onto(hides, 0),
				);
			}

			// On a dark ground the light itself is what there's most ink on: rings close together.
			for (const { x, y } of isPale ? lights : []) {
				const ringed = onto(hides, 0);

				for (const ring of diskOf(x, y, DISK * unit, size)) {
					cutAlong(ring, ringed);
				}
			}
		});
	};
	const printThings = () => {
		/** How much ink each thing takes, the same for every hatch laid over it. */
		const darkAts = items.map((one, k): TDarkAt => {
			const form = forms[k];
			// In a sky the light is as far before each thing as before the next.
			const own = isOutdoors
				? lights.map((light) => ({ ...light, z: light.z + form.shades[2] }))
				: lights;
			const litAt = darkOn(form, isOutdoors ? [form] : forms, own, options, unit, one.darkness);
			const darkAt = one.kind === "cloud" ? softened(litAt, form.reach, one.flatness) : litAt;

			// Lifted a little, or in a pale ink they'd only be half lit against the cloth.
			return isPale ? (...at) => 1 - darkAt(...at) ** 1.35 : darkAt;
		});

		return printed(({ cutWith, angle, isFirst, onto }) => {
			items.forEach(({ tone }, k) => {
				const form = forms[k];
				const { isOutside: ends } = form;
				const others = hidden(ends ? form : null);
				form.cut(cutWith, form.turn + angle, darkAts[k], onto(others, tone, { ends }));

				if (!isFirst || engraving.outlineStrength === 0) {
					return;
				}

				const inFront = hidden(ends ? form : null, form);
				const outlined = onto(inFront, tone, { shortest: size, thins: DRAWN_IN });

				for (const { places, facings, swells } of form.edges()) {
					const wide = engraving.outlineStrength * size;
					const outline = {
						xs: places.map(([x]) => x),
						ys: places.map(([, y]) => y),
						depths: places.map(([, , z]) => z + 0.5),
						widths: places.map(
							([x, y, z], at) =>
								wide *
								(swells?.[at] ?? 1) *
								outlineAt(inked(shadeOn(lights, x, y, z, facings[at]))),
						),
					};
					cutAlong(outline, outlined);
				}
			});
		});
	};
	// All it goes by but its colors, of which only whether the ink is pale says how a line runs.
	const plain = { ...options, colors: isPale, colorOffset: 0 };
	const still = {
		...plain,
		flowShift: moves === "forms" || moves === "light" ? flowShift : 0,
		engraving: { ...engraving, folds: null, horizon: null },
	};
	const rest = keptRest(JSON.stringify(plain), printRest);
	const onThings = keptOnThings(JSON.stringify(still), printThings);
	const layers: { name: string; color: string; inks: IInk[] }[] = [];

	for (const { name, tone, ink } of engraving.hatches.flatMap((_, i) => [
		...rest[i],
		...onThings[i],
	])) {
		const color = rampOf(marks, tone);
		const layer = layers.find((one) => one.name === name && one.color === color);

		if (layer) {
			layer.inks.push(ink);
		} else {
			layers.push({ name, color, inks: [ink] });
		}
	}

	return {
		shapes: [
			backdropOf(asked, group.id),
			...layers.map(({ name, color, inks }) => ({
				...inkShape(name, inks, color, asked.box),
				groupId: group.id,
			})),
		],
		groups: [group],
	};
};
