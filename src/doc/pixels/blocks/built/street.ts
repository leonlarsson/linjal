import type { IBlockRecipe, TSetting } from "../../block";
import type { TValues } from "../../settings";
import type { IMade, Model } from "../../solid/model";
import type { T3 } from "../../solid/vector";

import { FIELDSTONE, letItSnow, madeOf, SNOW } from "./kit";

/** What stands and walks between the houses: people, fences and lamp posts, as large as the doors say. */

const FACES: TSetting = {
	id: "faces",
	name: "Faces",
	turnsIt: true,
	kind: "choice",
	choices: [
		{ id: "right", name: "Down right" },
		{ id: "left", name: "Down left" },
		{ id: "away-right", name: "Up right" },
		{ id: "away-left", name: "Up left" },
	],
	starts: "left",
};
/** How far something that faces along x is turned for each. */
const TURNED: Readonly<Record<string, number>> = {
	left: 0,
	right: 90,
	"away-right": 180,
	"away-left": 270,
};

/** What's worn on a head whose middle is at the origin, so large. */
const HATS: Readonly<Record<string, (m: Model, size: number, made: IMade) => void>> = {
	none: () => {},
	hood: (m, size, made) => {
		m.ball({ at: [-0.6, 0, 0.3], size: size * 1.28, ...made });
		m.post({ at: [-size * 0.5, 0, size * 0.6], radius: size * 0.6, top: 0, height: size, ...made });
	},
	cap: (m, size, made) => {
		m.ball({ at: [-0.2, 0, size * 0.45], size: [size * 1.1, size * 1.1, size * 0.85], ...made });
		m.ball({ at: [-0.2, 0, size * 1.4], size: size * 0.36, of: "metal", shade: 6 });
	},
	brim: (m, size, made) => {
		m.post({ at: [0, 0, size * 0.35], radius: size * 1.65, height: 0.9, ...made });
		m.post({
			at: [0, 0, size * 0.35 + 0.9],
			radius: size * 0.95,
			top: size * 0.75,
			height: size,
			...made,
		});
	},
};

/** What's in a hand, the hand at the origin and facing along x. */
const HELD: Readonly<Record<string, (m: Model, isLit: boolean) => void>> = {
	nothing: () => {},
	lantern: (m, isLit) => {
		m.beam({ from: [0, 0, 0], to: [1.4, 0, -1], thick: 0.8, of: "metal", shade: 2 });
		m.box({ at: [1.6, 0, -5], size: [2.6, 2.6, 0.9], of: "metal", shade: 2 });
		m.box({
			at: [1.6, 0, -4.2],
			size: [2.2, 2.2, 3],
			of: isLit ? "light" : "water",
			shade: isLit ? 6.6 : 3,
			glows: isLit,
		});
		m.box({ at: [1.6, 0, -1.3], size: [2.8, 2.8, 1.2], top: 0.3, of: "metal", shade: 2.4 });
		if (isLit) {
			m.lamp([3, 0, -2], 30);
		}
	},
	basket: (m) => {
		m.post({ at: [0.8, 0, -4], radius: 1.9, top: 2.5, height: 2.8, of: "sand", shade: 3.4 });
		m.ball({ at: [0.8, 0, -1], size: [1.9, 1.9, 1], of: "brick", shade: 4.6 });
	},
	staff: (m) => {
		m.beam({ from: [0.6, 0, -8], to: [0.6, 0, 9], thick: 1, of: "wood", shade: 4 });
	},
	spear: (m) => {
		m.beam({ from: [0.6, 0, -8], to: [0.6, 0, 14], thick: 1, of: "wood", shade: 3.4 });
		m.post({ at: [0.6, 0, 14], radius: 1.1, top: 0, height: 4, sides: 4, of: "metal", shade: 6 });
	},
};

const figure = (m: Model, values: TValues) => {
	const tall = Number(values.height);
	const s = tall / 17;
	const coat = madeOf(values.coat, 4);
	const legs = madeOf(values.legs, 2.6);
	const hat = madeOf(values.hatColor, 4);
	const skin: IMade = { ...madeOf(values.skin, 5), isBare: true };
	const at = ([x, y, z]: T3): T3 => [x * s, y * s, z * s];
	const stride = values.walks ? 1.7 : 0;
	const isLong = values.wears === "robe";
	for (const side of [1, -1]) {
		const step = stride * side;
		m.beam({ from: at([0, side * 1.2, 7]), to: at([step, side * 1.2, 1]), thick: 2 * s, ...legs });
		m.box({
			at: at([step + 0.5, side * 1.2, 0]),
			size: [3 * s, 2 * s, 1.4 * s],
			of: "wood",
			shade: 1.6,
		});
	}
	// A coat to the knee, or a robe or skirt to the ankle, drawn in at the waist.
	const hem = isLong ? 1 : 4.4;
	m.post({
		at: at([0, 0, hem]),
		radius: (isLong ? 3.1 : 2.6) * s,
		top: 1.9 * s,
		height: (8 - hem) * s,
		...coat,
	});
	m.post({ at: at([0, 0, 7.6]), radius: 2.1 * s, height: 0.9 * s, of: "wood", shade: 2.4 });
	m.post({ at: at([0, 0, 8.2]), radius: 2 * s, top: 2.3 * s, height: 3.8 * s, ...coat });
	const hands: T3[] = [];
	for (const side of [1, -1]) {
		const isHolding = side === 1 && values.holds !== "nothing";
		const hand: T3 = isHolding ? [3, 2.5, 8.2] : [-stride * side * 0.9 + 0.3, side * 2.9, 6.8];
		m.beam({
			from: at([0, side * 2.3, 11.6]),
			to: at(hand),
			thick: 1.8 * s,
			thin: 1.5 * s,
			...coat,
		});
		m.ball({ at: at(hand), size: 0.8 * s, ...skin });
		hands.push(at(hand));
	}
	if (values.hasScarf) {
		m.post({ at: at([0, 0, 11.7]), radius: 2 * s, height: 1.3 * s, ...madeOf(values.scarf, 4.6) });
		m.beam({
			from: at([1.8, -0.9, 12]),
			to: at([2.4, -1.2, 8.6]),
			thick: 1.2 * s,
			...madeOf(values.scarf, 4.4),
		});
	}
	// Large for its body, or nobody would see there's a face.
	const head = 2.35 * s;
	const middle = at([0.2, 0, 14.6]);
	m.within(middle, 0, () => {
		m.ball({ at: [-0.5 * s, 0, 0.35 * s], size: head * 1.06, ...madeOf(values.hair, 2.8) });
		m.ball({ at: [0.55 * s, 0, -0.15 * s], size: head * 0.93, ...skin });
		HATS[String(values.hat)]?.(m, head, hat);
		if (values.hat === "hood") {
			m.ball({ at: [1.35 * s, 0, -0.2 * s], size: head * 0.88, ...skin });
		}
	});
	if (hands[0]) {
		m.within(hands[0], 0, () => HELD[String(values.holds)]?.(m, values.lit === true));
	}
};

export const PASSER_BY: IBlockRecipe = {
	id: "passer-by",
	name: "Passer-by from above",
	tags: "person people villager man woman child guard walker isometric",
	about: "Someone out in the street, in a coat or a robe, standing or on their way.",
	settings: [
		FACES,
		{ id: "height", name: "Height", kind: "number", starts: [16, 18], least: 9, most: 40, step: 1 },
		{ id: "walks", name: "Walking", kind: "switch", starts: 0.6 },
		{
			id: "wears",
			name: "Wears",
			kind: "choice",
			choices: [
				{ id: "coat", name: "Coat" },
				{ id: "robe", name: "Robe" },
			],
			starts: "coat|coat|robe",
		},
		{ id: "coat", name: "Coat", kind: "color", starts: "brick|cloth|leaf-1|earth|bloom-1" },
		{ id: "legs", name: "Trousers", kind: "color", starts: "earth-1|stone-1|wood-1" },
		{
			id: "hat",
			name: "On the head",
			kind: "choice",
			choices: [
				{ id: "none", name: "Nothing" },
				{ id: "hood", name: "Hood" },
				{ id: "cap", name: "Knitted cap" },
				{ id: "brim", name: "Hat with a brim" },
			],
			starts: "none|hood|cap|brim",
		},
		{ id: "hatColor", name: "Hat color", kind: "color", starts: "cloth-1|brick|earth|leaf" },
		{ id: "hasScarf", name: "Scarf", kind: "switch", starts: 0.6 },
		{ id: "scarf", name: "Scarf color", kind: "color", starts: "brick+1|light-1|metal+1" },
		{
			id: "holds",
			name: "Holds",
			kind: "choice",
			choices: [
				{ id: "nothing", name: "Nothing" },
				{ id: "lantern", name: "Lantern" },
				{ id: "basket", name: "Basket" },
				{ id: "staff", name: "Staff" },
				{ id: "spear", name: "Spear" },
			],
			starts: "nothing",
		},
		{ id: "lit", name: "Lantern lit", kind: "switch", starts: true },
		{ id: "hair", name: "Hair", kind: "color", starts: "wood-1|earth|sand|stone-1" },
		{ id: "skin", name: "Skin", kind: "color", starts: "skin|skin-1|skin-2|skin+1" },
	],
	versions: [
		{
			id: "lantern-bearer",
			name: "Lantern bearer",
			tags: "night watch light",
			about: "Someone on their way through the dark, lighting the snow around them.",
			sets: { holds: "lantern", walks: true, hat: "hood" },
		},
		{
			id: "child",
			name: "Child",
			tags: "kid small",
			about: "A child in a knitted cap and a scarf.",
			sets: { height: 11, hat: "cap", hasScarf: true, wears: "coat" },
		},
		{
			id: "guard",
			name: "Guard",
			tags: "soldier spear watch",
			about: "A guard with a spear, standing at a gate.",
			sets: {
				holds: "spear",
				walks: false,
				wears: "coat",
				hat: "brim",
				hatColor: "metal",
				coat: "cloth-1",
				hasScarf: false,
			},
		},
		{
			id: "shopper",
			name: "Shopper",
			tags: "market basket",
			about: "Someone on the way home with a basket of apples.",
			sets: { holds: "basket", walks: true },
		},
	],
	parts: [],
	solid: (m, values) => {
		m.within([0, 0, 0], TURNED[String(values.faces)] ?? 0, () => figure(m, values));
	},
};

/** Each builds so much of a fence along x, from the middle. */
const FENCES: Readonly<
	Record<string, (m: Model, long: number, tall: number, made: IMade) => void>
> = {
	pickets: (m, long, tall, made) => {
		const count = Math.max(Math.round(long / 5), 1);
		for (const z of [tall * 0.28, tall * 0.68]) {
			m.box({ at: [0, -0.9, z], size: [long, 1, 1.5], ...made });
		}
		for (let i = 0; i <= count; i++) {
			const x = -long / 2 + (i / count) * long;
			const own = { ...made, shade: (made.shade ?? 4) + m.between(-0.5, 0.5) };
			m.box({ at: [x, 0, 0], size: [2.4, 1.1, tall - 1.6], ...own });
			m.box({ at: [x, 0, tall - 1.6], size: [2.4, 1.1, 1.8], top: [0, 1], ...own });
		}
	},
	rails: (m, long, tall, made) => {
		const count = Math.max(Math.round(long / 20), 1);
		for (let i = 0; i <= count; i++) {
			const x = -long / 2 + (i / count) * long;
			m.post({ at: [x, 0, 0], radius: 1.7, height: tall + m.between(-0.6, 1), sides: 6, ...made });
			if (i > 0) {
				for (const z of [tall * 0.38, tall * 0.78]) {
					m.beam({
						from: [x - long / count - 1.6, 0.4, z + m.between(-0.8, 0.8)],
						to: [x + 1.6, 0.4, z + m.between(-0.8, 0.8)],
						thick: 1.9,
						sides: 5,
						...made,
					});
				}
			}
		}
	},
	wall: (m, long, tall, made) => {
		m.box({ size: [long, 5, tall - 1.6], ...made, texture: FIELDSTONE });
		m.box({
			at: [0, 0, tall - 1.6],
			size: [long + 1, 6.6, 1.8],
			...made,
			shade: (made.shade ?? 4) + 0.7,
		});
	},
	iron: (m, long, tall, made) => {
		const count = Math.max(Math.round(long / 4), 1);
		for (const z of [1.6, tall * 0.8]) {
			m.box({ at: [0, 0, z], size: [long, 1, 1], ...made });
		}
		for (let i = 0; i <= count; i++) {
			const x = -long / 2 + (i / count) * long;
			const isPost = i % 6 === 0 || i === count;
			m.box({ at: [x, 0, 0], size: isPost ? [2, 2, tall] : [1, 1, tall], ...made });
			m.ball({ at: [x, 0, tall + 0.6], size: isPost ? 1.4 : 0.8, ...made, isBare: !isPost });
		}
	},
};

export const FENCE: IBlockRecipe = {
	id: "street-fence",
	name: "Fence from above",
	tags: "fence pickets rails wall iron gate garden yard isometric",
	about: "A length of fence or low wall between two gardens, with a gate in it if wanted.",
	settings: [
		{
			id: "runs",
			name: "Runs",
			kind: "choice",
			choices: [
				{ id: "down-left", name: "Down to the left" },
				{ id: "down-right", name: "Down to the right" },
			],
			starts: "down-left",
		},
		{ id: "long", name: "Length", kind: "number", starts: 60, least: 10, most: 240, step: 5 },
		{ id: "height", name: "Height", kind: "number", starts: 10, least: 5, most: 30, step: 1 },
		{
			id: "made",
			name: "Made as",
			kind: "choice",
			choices: [
				{ id: "pickets", name: "Pickets" },
				{ id: "rails", name: "Rails" },
				{ id: "wall", name: "Stone wall" },
				{ id: "iron", name: "Iron railing" },
			],
			starts: "pickets",
		},
		{ id: "color", name: "Color", kind: "color", starts: "wood+1" },
		{ id: "hasGate", name: "Opening", kind: "switch", starts: false },
		SNOW,
	],
	versions: [
		{
			id: "rails",
			name: "Rails",
			tags: "farm paddock",
			about: "Round poles between posts, as round a paddock.",
			sets: { made: "rails", color: "wood" },
		},
		{
			id: "wall",
			name: "Garden wall",
			tags: "stone",
			about: "A low wall of fieldstone with flat stones on top.",
			sets: { made: "wall", color: "stone" },
		},
		{
			id: "iron",
			name: "Iron railing",
			tags: "churchyard metal",
			about: "Iron bars with knobs, as round a churchyard.",
			sets: { made: "iron", color: "metal-3", height: 13 },
		},
	],
	parts: [],
	solid: (m, values) => {
		const [long, tall] = [Number(values.long), Number(values.height)];
		const made = madeOf(values.color, 4);
		letItSnow(m, values, 0.7);
		const build = FENCES[String(values.made)] ?? FENCES.pickets;
		m.within([0, 0, 0], values.runs === "down-right" ? 90 : 0, () => {
			const gap = values.hasGate ? Math.min(16, long * 0.4) : 0;
			if (gap === 0) {
				build?.(m, long, tall, made);
				return;
			}
			const each = (long - gap) / 2;
			for (const side of [1, -1]) {
				m.within([(side * (gap + each)) / 2, 0, 0], 0, () => build?.(m, each, tall, made));
				m.box({ at: [(side * gap) / 2, 0, 0], size: [3, 3, tall + 3], ...made });
				m.ball({ at: [(side * gap) / 2, 0, tall + 4], size: 1.8, ...made });
			}
		});
	},
};

export const LAMP_POST: IBlockRecipe = {
	id: "lantern-post",
	name: "Lamp post from above",
	tags: "lamp lantern light street night iron isometric",
	about: "A lantern on a post, with a ring of light on the ground round it at night.",
	settings: [
		FACES,
		{ id: "height", name: "Height", kind: "number", starts: 34, least: 16, most: 70, step: 1 },
		{
			id: "made",
			name: "Made as",
			kind: "choice",
			choices: [
				{ id: "iron", name: "Iron, lantern on top" },
				{ id: "arm", name: "Wood, lantern on an arm" },
				{ id: "twin", name: "Iron, two lanterns" },
			],
			starts: "iron",
		},
		{ id: "color", name: "Post", kind: "color", starts: "metal-3" },
		{ id: "lit", name: "Lit", kind: "switch", starts: true },
		{
			id: "reach",
			name: "Light reaches",
			kind: "number",
			starts: 58,
			least: 10,
			most: 160,
			step: 2,
		},
		SNOW,
	],
	versions: [
		{
			id: "wooden",
			name: "Wooden lamp post",
			tags: "village rustic",
			about: "A lantern that hangs from an arm on a wooden post.",
			sets: { made: "arm", color: "wood-1", height: 28 },
		},
		{
			id: "twin",
			name: "Twin lamp post",
			tags: "square avenue",
			about: "Two lanterns on one iron post, for a square.",
			sets: { made: "twin", height: 40, reach: 76 },
		},
	],
	parts: [],
	solid: (m, values) => {
		const tall = Number(values.height);
		const made = madeOf(values.color, 4);
		const isLit = values.lit === true;
		const turn = TURNED[String(values.faces)] ?? 0;
		letItSnow(m, values, 0.8);
		/** Its foot at `at`: glass between corner bars, under a hat with a knob. */
		const lantern = (at: T3) =>
			m.within(at, 0, () => {
				m.box({ size: [4, 4, 1.2], ...made });
				m.box({
					at: [0, 0, 1.2],
					size: [3.8, 3.8, 6],
					top: 1.3,
					of: isLit ? "light" : "water",
					shade: isLit ? 6.2 : 3,
					glows: isLit,
				});
				for (const [x, y] of [
					[1, 1],
					[1, -1],
					[-1, 1],
				] as const) {
					m.beam({
						from: [x * 1.9, y * 1.9, 1.2],
						to: [x * 2.5, y * 2.5, 7.2],
						thick: 0.8,
						...made,
					});
				}
				m.box({ at: [0, 0, 7.2], size: [6.4, 6.4, 3], top: 0.25, ...made });
				m.ball({ at: [0, 0, 10.6], size: 0.9, ...made });
				if (isLit) {
					// Before the glass as we see it, whichever way the post is turned: inside, it'd be hidden.
					m.within([0, 0, 4], -turn, () => m.lamp([5, 5, 0], Number(values.reach)));
				}
			});
		m.within([0, 0, 0], turn, () => {
			if (values.made === "arm") {
				m.box({ size: [2.8, 2.8, tall], ...made });
				m.beam({ from: [-1, 0, tall - 3], to: [10, 0, tall - 3], thick: 2, ...made });
				m.beam({ from: [0, 0, tall - 11], to: [7, 0, tall - 3], thick: 1.5, ...made });
				m.beam({ from: [8.4, 0, tall - 4], to: [8.4, 0, tall - 7], thick: 0.8, ...made });
				lantern([8.4, 0, tall - 17]);
				return;
			}
			m.post({ radius: 3, top: 2.2, height: 2, sides: 8, ...made });
			m.post({ at: [0, 0, 2], radius: 1.9, top: 1.3, height: 5, sides: 8, ...made });
			m.post({ at: [0, 0, 7], radius: 1, height: tall - 7, ...made });
			m.post({ at: [0, 0, tall * 0.62], radius: 1.7, height: 1.2, ...made });
			const lamps: T3[] =
				values.made === "twin"
					? [
							[0, 7, tall - 1],
							[0, -7, tall - 1],
						]
					: [[0, 0, tall]];
			if (values.made === "twin") {
				m.beam({ from: [0, -7, tall - 2], to: [0, 7, tall - 2], thick: 1.6, ...made });
				m.ball({ at: [0, 0, tall + 1], size: 1.8, ...made });
			}
			for (const at of lamps) {
				lantern(at);
			}
		});
	},
};
