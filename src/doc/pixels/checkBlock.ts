import { isId } from "./cards";
import { blockOf } from "./library";
import { COMMON_FIELDS, PART_FIELDS } from "./partFields";
import { MATERIALS } from "./ramps";
import type { IBlockRecipe, IVersion, TPart, TSets, TSetting } from "./recipe";
import {
	allSettingsOf,
	heldOf,
	inVersion,
	isColor,
	isSum,
	isValueFor,
	namesInWhen,
	PLAIN,
} from "./settings";
import { textureOf } from "./textureList";

const KINDS: Readonly<Record<TSetting["kind"], string>> = {
	color:
		'a color, like "leaf", "leaf+2" for lighter, "metal-3" for darker, or "brick|cloth" to throw one (none of the picture\'s own)',
	texture: 'a texture\'s name, or "plain" for none',
	choice: "one of its choices",
	switch: "true or false, or a number from 0 to 1 for how often it's on",
	number: "a number, or two to throw one between",
	block: 'a block\'s name, { "block": …, "sets": { … } }, or null for nothing',
	area: "a shape drawn in the editor, or null for the one its other settings give it",
};

type TJson = Readonly<Record<string, unknown>>;
const isObject = (value: unknown): value is TJson =>
	typeof value === "object" && value !== null && !Array.isArray(value);
const isNumber = (value: unknown) =>
	typeof value === "string" ? isSum(value) : typeof value === "number" && Number.isFinite(value);
const isThrown = (value: unknown) =>
	isNumber(value) || (Array.isArray(value) && value.length === 2 && value.every(isNumber));
const isPair = (value: unknown) =>
	Array.isArray(value) && value.length === 2 && value.every(isThrown);
const oneOfThese = (names: readonly string[]) =>
	names.length > 0 ? `It has ${names.join(", ")}.` : "It has none.";

/** Every text in a value that names a setting, with the fields it's under. */
const namedIn = (value: unknown, path: readonly string[] = []): [text: string, path: string[]][] =>
	typeof value === "string"
		? value.includes("$")
			? [[value, [...path]]]
			: []
		: typeof value === "object" && value !== null
			? Object.entries(value).flatMap(([key, one]) =>
					key === "rows" ? [] : namedIn(one, [...path, key]),
				)
			: [];

const problemWith = (setting: TSetting, value: unknown): string | null => {
	const names = typeof value === "string" ? value.split("|") : [];

	if (!isValueFor(setting, value)) {
		const choices = setting.kind === "choice" ? setting.choices.map(({ id }) => id) : [];

		return `takes ${KINDS[setting.kind] ?? "something this version can't read"}${choices.length > 0 ? `: ${choices.join(", ")}` : ""}.`;
	}

	if (setting.kind === "texture") {
		const unknown = names.find((name) => name !== PLAIN && !textureOf(name));

		return unknown === undefined ? null : `there's no texture "${unknown}".`;
	}

	return null;
};

/**
 * What's wrong with how a block is used: a version it doesn't come in, a setting it doesn't have or a
 * value that one can't take. None of it stops the block from being drawn: it's kept, and passed over.
 */
export const problemsOfUse = (
	{ block, version, sets = {} }: { block: string | IBlockRecipe; version?: string; sets?: TSets },
	from: readonly TSetting[] = [],
): string[] => {
	const recipe = typeof block === "string" ? blockOf(block) : block;

	if (!recipe) {
		return [`there's no block "${block}". The library shows every block's name.`];
	}

	const { name, versions = [] } = recipe;
	const settings = allSettingsOf(recipe);
	const isVersion =
		version === undefined || version === PLAIN || versions.some(({ id }) => id === version);

	return [
		...(isVersion
			? []
			: [
					`${name} has no version "${version}". ${oneOfThese(versions.map(({ id }) => `"${id}"`))}`,
				]),
		...Object.entries(sets).flatMap(([id, value]) => {
			const setting = settings.find((one) => one.id === id);

			if (!setting) {
				return [
					`${name} has no setting "${id}". ${oneOfThese(settings.map((one) => `"${one.id}"`))}`,
				];
			}

			// A value handed on from the outer block is one of its settings, which has to be of the same kind.
			if (typeof value === "string" && isSum(value)) {
				const outer = from.find((one) => value === `$${one.id}`);

				return outer && outer.kind !== setting.kind
					? [`${name}'s "${id}" is a ${setting.kind}, and "${outer.id}" is a ${outer.kind}.`]
					: [];
			}

			const problem = problemWith(setting, value);
			const held = setting.kind === "block" && problem === null ? heldOf(value) : null;

			return problem === null
				? held
					? problemsOfUse(held).map((one) => `in ${name}'s "${id}", ${one}`)
					: []
				: [`${name}'s "${id}": it ${problem}`.replace("it there's", "there's")];
		}),
	];
};

/** What's wrong with one part, whose settings are the block's. */
const problemsOfPart = (
	part: TJson,
	where: string,
	settings: readonly TSetting[],
): readonly string[] => {
	const kind = isObject(part) && typeof part.part === "string" ? PART_FIELDS[part.part] : undefined;

	if (!kind) {
		return [`${where}: "part" must be one of ${Object.keys(PART_FIELDS).join(", ")}.`];
	}

	const problems: string[] = [];

	for (const field of kind.needs.split(" ")) {
		if (part[field] === undefined) {
			problems.push(`${where} needs "${field}".`);
		}
	}

	const known = [...COMMON_FIELDS, ...kind.needs.split(" "), ...kind.may.split(" ")];

	for (const [field, value] of Object.entries(part)) {
		if (!known.includes(field)) {
			problems.push(
				`${where} has no "${field}". It takes ${known.filter((one) => one && one !== "part").join(", ")}.`,
			);
		} else if (
			["at", "size"].includes(field) ||
			(["from", "to"].includes(field) && part.part === "bar")
		) {
			if (!isPair(value)) {
				problems.push(`${where}: "${field}" is two numbers, like [4, 12].`);
			}
		}
	}

	if (
		part.part === "shape" &&
		(!Array.isArray(part.points) || part.points.length < 3 || !part.points.every(isPair))
	) {
		problems.push(`${where}: "points" is three places or more, like [[0, 0], [8, 0], [4, 9]].`);
	}

	if (
		part.part === "pixels" &&
		(!Array.isArray(part.rows) || !part.rows.every((row) => typeof row === "string"))
	) {
		problems.push(`${where}: "rows" is a list of texts, a row each.`);
	}

	const isSetting = (id: string) => settings.some((setting) => setting.id === id);
	const all = oneOfThese(settings.map(({ id }) => `"${id}"`));

	if (part.when !== undefined) {
		const names = typeof part.when === "string" ? namesInWhen(part.when) : null;

		if (!names) {
			problems.push(
				`${where}: "when" is a setting's name, like "lid", "!lid", "tap=two" or "width>20", several with & between.`,
			);
		}

		for (const name of (names ?? []).filter((one) => !isSetting(one))) {
			problems.push(`${where}: "when" asks for "${name}", which isn't a setting. ${all}`);
		}
	}

	if (part.part === "slot" && typeof part.setting === "string") {
		const setting = settings.find(({ id }) => id === part.setting);

		if (setting?.kind !== "block") {
			problems.push(
				`${where}: "setting" names a setting of the kind "block", and "${part.setting}" ${setting ? `is a ${setting.kind}` : "isn't a setting"}.`,
			);
		}
	}

	for (const [text, path] of namedIn(part)) {
		if (!isSum(text)) {
			problems.push(
				`${where}: "${text}" can't be read. Write a setting's name after a $, and at most a simple sum: "$width", "$width/2-1", "-$width/2".`,
			);
			continue;
		}

		const [name = "", ...others] = [...text.matchAll(/\$(\w+)/g)].map(([, one = ""]) => one);

		for (const one of [name, ...others].filter((id) => !isSetting(id))) {
			problems.push(`${where}: nothing in "settings" or "picks" is called "${one}". ${all}`);
		}

		const setting = settings.find(({ id }) => id === name);
		const [field = ""] = path;
		const last = path.at(-1) ?? "";
		const wants =
			field === "sets"
				? null
				: ["of", "jointOf", "moss"].includes(last) || (field === "key" && last === "0")
					? "color"
					: field === "texture" || field === "block"
						? field
						: "number";

		if (
			setting &&
			wants &&
			setting.kind !== wants &&
			!(wants === "number" && setting.kind === "switch")
		) {
			problems.push(
				`${where}: "${path.join(".")}" takes a ${wants}, and "${name}" is a ${setting.kind}.`,
			);
		}
	}

	const names = (field: string, isKnown: (name: string) => boolean, hint: string) => {
		const value = part[field];

		for (const name of typeof value === "string" && !value.includes("$") ? value.split("|") : []) {
			if (!isKnown(name)) {
				problems.push(`${where}: there's no ${field} "${name}". ${hint}`);
			}
		}
	};
	names(
		"of",
		isColor,
		`It's one of ${MATERIALS.join(", ")}, with +2 after it for lighter or -2 for darker.`,
	);
	names(
		"texture",
		(name) => name === PLAIN || textureOf(name) !== undefined,
		"The library shows every texture's name.",
	);
	const layout = isObject(part.texture) && part.texture.layout;

	if (isObject(layout) && layout.kind === "rows") {
		for (const field of ["heights", "widths"].filter((one) => !Array.isArray(layout[one]))) {
			problems.push(`${where}: a texture laid in rows says its "${field}", like [4, 6].`);
		}
	} else if (isObject(part.texture) && !isObject(layout)) {
		problems.push(`${where}: a texture of its own says its "layout", like { "kind": "plain" }.`);
	}

	if (part.part === "block" && typeof part.block === "string" && !part.block.includes("$")) {
		for (const block of part.block.split("|")) {
			const { version, sets } = part as { version?: string; sets?: TSets };
			problems.push(
				...problemsOfUse({ block, version, sets }, settings).map((one) => `${where}: ${one}`),
			);
		}
	}

	return problems;
};

const problemsOfSettings = (settings: unknown): string[] => {
	if (!Array.isArray(settings) || !settings.every(isObject)) {
		return [
			'"settings" is a list, like [{ "id": "lid", "name": "Lid", "kind": "switch", "starts": true }].',
		];
	}

	return (settings as unknown as TSetting[]).flatMap((setting, i) => {
		const { id, name, kind, starts } = setting;
		const where = `Setting ${typeof id === "string" ? `"${id}"` : i + 1}`;

		if (typeof id !== "string" || !/^\w+$/.test(id)) {
			return [`${where} needs an "id": letters and digits, like "tapColor".`];
		}

		if (!(kind in KINDS)) {
			return [`${where}: "kind" is one of ${Object.keys(KINDS).join(", ")}.`];
		}

		if (kind === "choice" && !Array.isArray(setting.choices)) {
			return [`${where} needs "choices": [{ "id": "one", "name": "One" }, …].`];
		}

		const wrong = problemWith(setting, starts);
		const held = kind === "block" && wrong === null ? heldOf(starts) : null;
		const choices = kind === "block" || kind === "texture" ? (setting.choices ?? []) : [];
		// A choice can only bring along what's listed after it, since those are thrown later.
		const after = settings.slice(i + 1) as unknown as TSetting[];
		const brought = (kind === "choice" ? setting.choices : []).flatMap((choice) =>
			Object.entries(choice.sets ?? {}).flatMap(([one, value]) => {
				const other = after.find((two) => two.id === one);
				const problem = other
					? problemWith(other, value)
					: `isn't one of the settings listed after "${id}".`;

				return problem ? [`${where}, choice "${choice.id}": "${one}" ${problem}`] : [];
			}),
		);
		const isThere = (one: string) =>
			kind === "block" ? blockOf(one) !== undefined : one === PLAIN || textureOf(one) !== undefined;

		return [
			...(typeof name === "string" ? [] : [`${where} needs a "name" for people to read.`]),
			...(settings.findIndex((one) => one.id === id) === i ? [] : [`${where} is there twice.`]),
			...(kind === "number" && !(isNumber(setting.least) && isNumber(setting.most))
				? [`${where} needs "least" and "most", the smallest and the largest it can be.`]
				: []),
			...(wrong ? [`${where}: "starts" ${wrong}`] : []),
			...brought,
			...(held ? problemsOfUse(held).map((one) => `${where}: ${one}`) : []),
			...choices
				.filter((one) => !isThere(one))
				.map((one) => `${where}: there's no ${kind} "${one}".`),
		];
	});
};

const problemsOfVersions = (recipe: IBlockRecipe): string[] => {
	const given: unknown = recipe.versions ?? [];

	if (!Array.isArray(given) || !given.every(isObject)) {
		return ['"versions" is a list, like [{ "id": "steel", "name": "Steel", "sets": { … } }].'];
	}

	const bent = given.find(
		({ sets = {}, parts = {}, adds = [] }) =>
			!isObject(sets) || !isObject(parts) || !Array.isArray(adds) || !adds.every(isObject),
	);

	if (bent) {
		return [
			`Version "${bent.id}": "sets" and "parts" go by name, { "door": … }, and "adds" is a list of parts.`,
		];
	}

	const versions: readonly IVersion[] = recipe.versions ?? [];
	const settings = allSettingsOf(recipe);

	return versions.flatMap((version, i) => {
		const { id, name, from, sets = {}, parts = {}, adds = [] } = version;
		const where = `Version ${typeof id === "string" ? `"${id}"` : i + 1}`;

		if (typeof id !== "string" || id === PLAIN) {
			return [
				`${where} needs an "id" of its own${id === PLAIN ? `: "${PLAIN}" is the recipe itself` : ""}.`,
			];
		}

		if (!isId(id)) {
			return [
				`${where}: an id is lowercase words with hyphens, like "50s" or "glass-top", since "${recipe.id ?? "kitchen-sink"}/${id}" names it for good.`,
			];
		}

		const others = versions.filter((_, k) => k !== i);
		const listed = inVersion(recipe, id).parts;
		const ids = listed.flatMap(({ part }) => part.id ?? []);
		const line = inVersion(
			{ ...recipe, versions: versions.filter((one) => one !== version) },
			from,
		);
		const before = [...line.parts.map(({ part }) => part), ...adds].flatMap(
			({ id: partId }) => partId ?? [],
		);

		return [
			...(typeof name === "string" ? [] : [`${where} needs a "name" for people to read.`]),
			...(others.some((one) => one.id === id) ? [`${where} is there twice.`] : []),
			...(from === undefined || others.some((one) => one.id === from)
				? []
				: [
						`${where}: "from" is another version's id, and there's no "${from}". ${oneOfThese(others.map((one) => `"${one.id}"`))}`,
					]),
			...problemsOfUse({ block: recipe, sets }).map((one) => `${where}: ${one}`),
			...Object.keys(parts)
				.filter((one) => !before.includes(one))
				.map(
					(one) =>
						`${where} changes a part "${one}", and no part has that "id". ${oneOfThese(ids.map((partId) => `"${partId}"`))}`,
				),
			...adds
				.filter(({ before: one }) => one !== undefined && !ids.includes(one))
				.map(
					(one) =>
						`${where} adds a part before "${one.before}", and no part has that "id". ${oneOfThese(ids.map((partId) => `"${partId}"`))}`,
				),
			...listed
				.filter(
					({ part, own, isOff }) =>
						!isOff && (own?.startsWith(`${id} `) || (part.id !== undefined && parts[part.id])),
				)
				.flatMap(({ part, own }) =>
					problemsOfPart(
						part as unknown as TJson,
						`${where}, part ${part.id ? `"${part.id}"` : `${Number(own?.split(" ").at(-1)) + 1} of "adds"`} (${part.part})`,
						settings,
					),
				),
		];
	});
};

/** What's wrong with a recipe someone wrote, in words that say what to do; empty when it can be drawn. */
export const problemsOf = (json: unknown): string[] => {
	if (!isObject(json)) {
		return ['A block is an object: { "parts": [ … ] }.'];
	}

	const { parts, picks = {}, settings = [] } = json;

	if (!Array.isArray(parts) || parts.length === 0) {
		return ['A block needs "parts": a list with at least one part in it.'];
	}

	if (!isObject(picks) || !Object.values(picks).every((one) => typeof one === "string")) {
		return ['"picks" is names and what each throws, like { "wall": "brick|planks" }.'];
	}

	const wrong = problemsOfSettings(settings);

	if (wrong.length > 0) {
		return wrong;
	}

	if (json.id !== undefined && !isId(json.id)) {
		return [`The block's "id" is lowercase words with hyphens, like "kitchen-sink".`];
	}

	const recipe = json as unknown as IBlockRecipe;
	const all = allSettingsOf(recipe);
	const ids = parts.flatMap((part: TPart) => part?.id ?? []);

	return [
		...Object.entries(picks).flatMap(([id, starts]) => {
			const setting = all.find((one) => one.id === id);
			const problem = setting && problemWith(setting, starts);

			return problem ? [`Pick "${id}": it ${problem}`.replace("it there's", "there's")] : [];
		}),
		...parts.flatMap((part: TJson, i) =>
			problemsOfPart(
				part,
				`Part ${i + 1}${PART_FIELDS[String(part?.part)] ? ` (${part.part})` : ""}`,
				all,
			),
		),
		...ids
			.filter((id, i) => ids.indexOf(id) !== i)
			.map((id) => `Two parts have the id "${id}". Give each its own.`),
		...(parts.every(isObject) ? problemsOfVersions(recipe) : []),
	];
};

/** A recipe read from text, or what's wrong with it. */
export const recipeFromText = (
	text: string,
): { recipe: IBlockRecipe; problems: [] } | { recipe: null; problems: string[] } => {
	try {
		const json: unknown = JSON.parse(text);
		const problems = problemsOf(json);

		return problems.length > 0
			? { recipe: null, problems }
			: {
					recipe: { id: "own", name: "My block", ...(json as object) } as IBlockRecipe,
					problems: [],
				};
	} catch (error) {
		return {
			recipe: null,
			problems: [
				`That isn't JSON yet: ${error instanceof Error ? error.message : "it can't be read"}`,
			],
		};
	}
};
