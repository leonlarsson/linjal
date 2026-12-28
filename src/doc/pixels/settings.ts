import { clamp, seededRandom } from "./field";
import { keptAs } from "./partFields";
import { oneOf, thrown } from "./pen";
import { MATERIALS, SHADES, type TMaterial } from "./ramps";
import {
	type IBlockRecipe,
	type IHeldBlock,
	type IVersion,
	isMadeByCode,
	type TPart,
	type TSets,
	type TSetting,
	type TSettingValue,
} from "./recipe";
import { areaOfText } from "./scenery/area";

/** The version every block has: the recipe itself. */
export const PLAIN = "plain";

/** A number made of another and a word, so each named thing gets throws of its own that nothing else moves. */
export const stirred = (seed: number, word = "") =>
	[...word].reduce(
		(sum, letter) => Math.imul(sum ^ letter.charCodeAt(0), 0x01000193) >>> 0,
		Math.imul(seed + 1, 0x9e3779b1) >>> 0,
	);

/** A color as a material and how many shades lighter or darker: "leaf", "leaf+2", "metal-3". */
export const colorOfText = (text: string): { of: TMaterial; tone: number } => {
	const at = text.search(/[+-]/);

	return at < 0
		? { of: text as TMaterial, tone: 0 }
		: { of: text.slice(0, at) as TMaterial, tone: Number(text.slice(at)) || 0 };
};
/** The shade that shows a tone best: a tone can lie between two, which a block draws in dots of both. */
export const shadeOfTone = (tone: number) =>
	Math.min(Math.max(Math.round(4 + tone), 0), SHADES - 1);

export const isColor = (text: string) =>
	/^[a-z]+([+-]\d+(\.\d+)?)?$/.test(text) &&
	(MATERIALS as readonly string[]).includes(colorOfText(text).of);

export type TValues = Readonly<Record<string, TSettingValue>>;

const SUM = /^(-?)\$(\w+)((?:[-+*/](?:\d+(?:\.\d+)?|\$\w+))*)$/;
export const isSum = (text: string) => SUM.test(text);

/** What "$width/2-1" comes to, worked out from left to right; a name alone is the setting's value as it is. */
export const amountOf = (text: string, values: TValues): TSettingValue | undefined => {
	const [, minus, name = "", steps = ""] = SUM.exec(text) ?? [];
	const value = values[name];

	if (!minus && !steps) {
		return value;
	}

	let sum = Number(value ?? 0) * (minus ? -1 : 1);

	for (const [, sign, amount = ""] of steps.matchAll(/([-+*/])(\$?[\w.]+)/g)) {
		const by = Number(amount.startsWith("$") ? (values[amount.slice(1)] ?? 0) : amount);
		sum = sign === "+" ? sum + by : sign === "-" ? sum - by : sign === "*" ? sum * by : sum / by;
	}

	return Number.isFinite(sum) ? sum : 0;
};

/** A part once every setting it names has its value in it. */
export type TFilled<T> = T extends `$${string}` | `-$${string}`
	? never
	: T extends object
		? { [K in keyof T]: TFilled<T[K]> }
		: T;

const fill = (value: unknown, values: TValues): unknown => {
	if (typeof value === "string") {
		return value.includes("$") ? amountOf(value, values) : value;
	}

	if (Array.isArray(value)) {
		return value.map((one) => fill(one, values));
	}

	return typeof value === "object" && value !== null
		? Object.fromEntries(
				Object.entries(value).map(([key, one]) => [key, key === "rows" ? one : fill(one, values)]),
			)
		: value;
};
const named = new WeakMap<TPart, boolean>();
export const filledPart = (part: TPart, values: TValues): TFilled<TPart> => {
	const isNamed = named.get(part) ?? JSON.stringify(part).includes("$");
	named.set(part, isNamed);

	return (isNamed ? fill(part, values) : part) as TFilled<TPart>;
};

const isOn = (value: TSettingValue | undefined) =>
	typeof value === "string" ? value !== "" && value !== "none" && value !== PLAIN : Boolean(value);

const CLAUSE = /^(!?)\s*(\w+)\s*(?:([=<>])\s*(.+))?$/;
/** The settings a condition asks about; null when it can't be read. */
export const namesInWhen = (when: string): string[] | null => {
	const names = when.split("&").map((clause) => CLAUSE.exec(clause.trim())?.[2]);

	return names.every((name) => name !== undefined) ? (names as string[]) : null;
};
/** Whether a part's condition holds: "pan", "!pan", "taps=two", "bowls=1|2", "width>20", several with &. */
export const holds = (when: string | undefined, values: TValues) =>
	when === undefined ||
	when.split("&").every((clause) => {
		const [, not, name = "", sign, than = ""] = CLAUSE.exec(clause.trim()) ?? [];
		const value = values[name];
		const isSo = !sign
			? isOn(value)
			: sign === "="
				? than.split("|").includes(String(value))
				: sign === "<"
					? Number(value) < Number(than)
					: Number(value) > Number(than);

		return isSo !== (not === "!");
	});

/** What a setting that takes a block holds, however shortly it was written; null for nothing. */
export const heldOf = (value: unknown): IHeldBlock | null =>
	typeof value === "string"
		? { block: value }
		: typeof value === "object" && value !== null && "block" in value
			? (value as IHeldBlock)
			: null;

/** Whether a value is one a setting takes. One it doesn't is left alone, and the setting stays as it starts. */
export const isValueFor = (setting: TSetting, value: unknown): value is TSettingValue => {
	switch (setting.kind) {
		case "color":
			return (
				typeof value === "string" &&
				value
					.split("|")
					.every((one) => isColor(one) || (setting.canBePlain === true && one === PLAIN))
			);
		case "texture":
			return typeof value === "string" && value !== "";
		case "choice":
			return (
				typeof value === "string" &&
				value.split("|").every((one) => setting.choices.some(({ id }) => id === one))
			);
		case "switch":
			return typeof value === "boolean" || typeof value === "number";
		case "number":
			return (
				Number.isFinite(value) ||
				(Array.isArray(value) && value.length === 2 && value.every((one) => Number.isFinite(one)))
			);
		case "block":
			return value === null || heldOf(value) !== null;
		case "area":
			return value === null || areaOfText(value) !== null;
		default:
			return false;
	}
};

/** One value for a setting: what it says, or one thrown of what it says. */
const valueFrom = (setting: TSetting, from: unknown, random: () => number): TSettingValue => {
	if (setting.kind === "number") {
		const { least, most, step = 1 } = setting;
		const amount = thrown(from as Parameters<typeof thrown>[0], random);

		return clamp(Math.round((amount - least) / step) * step + least, least, most);
	}

	if (setting.kind === "switch") {
		return typeof from === "number" ? random() < from : from === true;
	}

	return typeof from === "string" ? oneOf(from, random) : (from as TSettingValue);
};

/** One part of a block in one of its versions. */
interface IListedPart {
	part: TPart;
	/** Left out, though what it would have thrown still is, so the others stay as they were. */
	isOff?: boolean;
	/** The version's own, with throws of its own. */
	own?: string;
}
/** A recipe as one of its versions has it. */
export interface IVersionOfBlock {
	recipe: IBlockRecipe;
	parts: readonly IListedPart[];
	sets: TSets;
}

/** The versions from the recipe out to the one asked for, each building on the one before. */
const linesOf = ({ versions = [] }: IBlockRecipe, id: string): readonly IVersion[] => {
	const line: IVersion[] = [];
	let next = versions.find((version) => version.id === id);

	while (next && !line.includes(next)) {
		line.unshift(next);
		const { from } = next;
		next = versions.find((version) => version.id === from);
	}

	return line;
};

const withoutNulls = (from: object) =>
	Object.fromEntries(Object.entries(from).filter(([, value]) => value !== null));

/** A part as a version changes it. One made another kind of part keeps what that kind has too. */
const changed = (part: TPart, change: object): TPart => {
	const kept = "part" in change && change.part !== part.part && keptAs(String(change.part));

	return withoutNulls({
		...(kept
			? Object.fromEntries(Object.entries(part).filter(([field]) => kept.includes(field)))
			: part),
		...change,
	}) as TPart;
};

const known = new WeakMap<IBlockRecipe, Map<string, IVersionOfBlock>>();
/** A recipe in one of its versions; one it doesn't have is the recipe itself. */
export const inVersion = (recipe: IBlockRecipe, id: string = PLAIN): IVersionOfBlock => {
	const all = known.get(recipe) ?? new Map<string, IVersionOfBlock>();
	known.set(recipe, all);
	const had = all.get(id);

	if (had) {
		return had;
	}

	let look: IBlockRecipe = recipe;
	let sets: TSets = {};
	let parts: IListedPart[] = recipe.parts.map((part) => ({ part }));

	for (const version of linesOf(recipe, id)) {
		const { id: _id, name: _name, tags: _tags, about: _about, from: _from, ...changes } = version;
		const { sets: more = {}, parts: others = {}, adds = [], ...looks } = changes;
		look = withoutNulls({ ...look, ...looks }) as unknown as IBlockRecipe;
		sets = { ...sets, ...more };
		parts = parts.map((listed) => {
			const change = listed.part.id === undefined ? undefined : others[listed.part.id];

			return change === undefined
				? listed
				: change === null
					? { ...listed, isOff: true }
					: { ...listed, isOff: false, part: changed(listed.part, change) };
		});
		adds.forEach(({ before, ...part }, i) => {
			const at = parts.findIndex((listed) => listed.part.id === before);
			parts.splice(before === undefined || at < 0 ? parts.length : at, 0, {
				part: part as TPart,
				own: `${version.id} ${i}`,
			});
		});
	}

	const made = { recipe: look, parts, sets };
	all.set(id, made);

	return made;
};

/** "lowScoop" as a person would say it. */
const wordsOf = (id: string) => {
	const words = id.replace(/([A-Z])/g, " $1").toLowerCase();

	return words.charAt(0).toUpperCase() + words.slice(1);
};

/** What a choice makes the settings after it start as. */
const choiceSets = (setting: TSetting, value: unknown): TSets =>
	(setting.kind === "choice" && setting.choices.find(({ id }) => id === value)?.sets) || {};

/**
 * What a setting is given, the nearest first: what was set, what a choice brings along, what the version
 * has. A choice nobody changed is the version's own, so there the version has the say.
 */
const givenOf = (setting: TSetting, sets: TSets, starts: TSets, brought: IBrought) =>
	[
		sets[setting.id],
		brought.changed[setting.id],
		starts[setting.id],
		brought.asBefore[setting.id],
	].find((one) => isValueFor(setting, one)) as TSetting["starts"] | undefined;
interface IBrought {
	changed: TSets;
	asBefore: TSets;
}
const broughtWith = (brought: IBrought, setting: TSetting, value: unknown, starts: TSets) => {
	const sets = choiceSets(setting, value);

	return value === (starts[setting.id] ?? setting.starts)
		? { ...brought, asBefore: { ...brought.asBefore, ...sets } }
		: { ...brought, changed: { ...brought.changed, ...sets } };
};

/** How far from above each camera looks, in degrees: what the tilt of what it sees starts as. */
const TILTS = { corner: 30, front: 9 };

/** The two settings everything that's built in the round has: which way it's turned, and how far from above it's seen. */
const viewOf = ({ camera = "corner" }: IBlockRecipe): readonly TSetting[] => [
	{
		id: "turn",
		name: "Angle",
		kind: "number",
		starts: 0,
		least: 0,
		most: 355,
		step: 5,
		hint: "Which way it's turned, in degrees. Its light and shadow are worked out again.",
	},
	{
		id: "tilt",
		name: "Tilt",
		kind: "number",
		starts: TILTS[camera],
		least: 0,
		most: 80,
		step: 1,
		hint: "How far from above it's seen, in degrees. Blocks look right side by side when it's the same.",
	},
];

const listed = new WeakMap<IBlockRecipe, readonly TSetting[]>();
/** Everything that can be set about a recipe. Its picks are settings too, called by their own names. */
export const allSettingsOf = (recipe: IBlockRecipe): readonly TSetting[] => {
	const had = listed.get(recipe);

	if (had) {
		return had;
	}

	const { picks = {}, settings = [], parts, versions } = recipe;
	const text = JSON.stringify([parts, versions]);
	const made = [
		...(recipe.solid ? viewOf(recipe) : []),
		...Object.entries(picks)
			.filter(([id]) => !settings.some((setting) => setting.id === id))
			.map(([id, starts]): TSetting => {
				const common = { id, name: wordsOf(id), starts };

				return text.includes(`"block":"$${id}"`)
					? { ...common, kind: "block" }
					: text.includes(`"texture":"$${id}"`) || !starts.split("|").every(isColor)
						? { ...common, kind: "texture" }
						: { ...common, kind: "color" };
			}),
		...settings,
	];
	listed.set(recipe, made);

	return made;
};

/**
 * The settings that change something in one version, each with what it starts as there: what a panel
 * shows. Given what was set, those a choice brings along start as it says.
 */
export const settingsOf = (
	recipe: IBlockRecipe,
	version?: string,
	set: TSets = {},
): readonly TSetting[] => {
	const { parts, sets: starts, recipe: look } = inVersion(recipe, version);
	const live = parts.filter(({ isOff }) => !isOff).map(({ part }) => part);
	const names = new Set([
		...[...JSON.stringify([live, look.lamp]).matchAll(/\$(\w+)/g)].map(([, name]) => name),
		...live.map((part) => (part.part === "slot" ? part.setting : "")),
		...[...live, ...[look.lamp ?? []].flat()].flatMap(({ when }) =>
			when === undefined ? [] : (namesInWhen(when) ?? []),
		),
	]);
	const bringsAny = (setting: TSetting) =>
		setting.kind === "choice" &&
		setting.choices.some(({ sets = {} }) => Object.keys(sets).some((id) => names.has(id)));
	let brought: IBrought = { changed: {}, asBefore: {} };

	return (
		allSettingsOf(recipe)
			// What's built is made by code, which goes by all it lists.
			.filter((setting) => isMadeByCode(recipe) || names.has(setting.id) || bringsAny(setting))
			.map((setting) => {
				const from = givenOf(setting, {}, starts, brought) ?? setting.starts;
				brought = broughtWith(brought, setting, set[setting.id] ?? from, starts);

				return from === setting.starts ? setting : ({ ...setting, starts: from } as TSetting);
			})
	);
};

/** The versions a block comes in, the recipe itself first, under its own name; none when there's only that. */
export const versionsOf = ({
	name,
	tags,
	versions = [],
}: IBlockRecipe): readonly Pick<IVersion, "id" | "name" | "tags">[] =>
	versions.length === 0
		? []
		: [{ id: PLAIN, name, tags }, ...versions.map(({ id, name, tags }) => ({ id, name, tags }))];

/**
 * What every setting of a block comes to. A pick is always thrown, also when it's set, and the other
 * settings throw for themselves, so setting one (or adding one to a recipe later) moves nothing else.
 */
export const valuesOf = (
	{ recipe, sets: starts }: IVersionOfBlock,
	sets: TSets,
	random: () => number,
	salt: number,
): TValues => {
	const values: Record<string, TSettingValue> = {};

	for (const [id, from] of Object.entries(recipe.picks ?? {})) {
		values[id] = oneOf(from, random);
	}

	let brought: IBrought = { changed: {}, asBefore: {} };

	for (const setting of allSettingsOf(recipe)) {
		const { id } = setting;
		const given = givenOf(setting, sets, starts, brought);

		if (given !== undefined || !(id in values)) {
			values[id] = valueFrom(
				setting,
				given === undefined ? setting.starts : given,
				seededRandom(stirred(salt, id)),
			);
		}

		brought = broughtWith(brought, setting, values[id], starts);
	}

	return values;
};

/** The settings that do nothing until another is changed: a tablecloth's color while there's no cloth. */
export const idleSettingsOf = (recipe: IBlockRecipe, version?: string, sets: TSets = {}) => {
	if (isMadeByCode(recipe)) {
		return new Set(
			(recipe.settings ?? []).flatMap((setting) =>
				setting.kind === "area" && sets[setting.id] ? setting.replaces : [],
			),
		);
	}

	const made = inVersion(recipe, version);
	const values = valuesOf(made, sets, seededRandom(stirred(1)), 1);
	const busy = new Set<string>();
	const users: { when?: string }[] = [
		...made.parts.filter(({ isOff }) => !isOff).map(({ part }) => part),
		...[made.recipe.lamp ?? []].flat(),
	];

	for (const { when, ...rest } of users) {
		const clauses = when?.split("&") ?? [];
		clauses.forEach((clause, i) => {
			if (clauses.every((other, k) => k === i || holds(other, values))) {
				for (const name of namesInWhen(clause) ?? []) {
					busy.add(name);
				}
			}
		});

		if (holds(when, values)) {
			for (const [, name = ""] of JSON.stringify(rest).matchAll(/\$(\w+)/g)) {
				busy.add(name);
			}

			if ("setting" in rest) {
				busy.add(String(rest.setting));
			}
		}
	}

	const settings = settingsOf(recipe, version);

	for (const { id, ...setting } of settings) {
		if (setting.kind === "choice") {
			const brings = setting.choices.flatMap(({ sets: one = {} }) => Object.keys(one));

			if (brings.some((one) => busy.has(one))) {
				busy.add(id);
			}
		}
	}

	return new Set(settings.map(({ id }) => id).filter((id) => !busy.has(id)));
};

/** What every setting of a block comes to in one version, for one throw of it: what a panel shows it as. */
export const valuesOfPlaced = (
	recipe: IBlockRecipe,
	{ version, seed, sets }: { version: string; seed: number; sets: TSets },
) => valuesOf(inVersion(recipe, version), sets, seededRandom(stirred(seed)), seed);
