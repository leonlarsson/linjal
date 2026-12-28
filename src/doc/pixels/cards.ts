import { sizeOfBlock } from "./block";
import { BLOCK_GROUPS, blockOf } from "./library";
import { MATERIALS, type TMaterial } from "./ramps";
import type { IBlockRecipe, TSets, TSetting } from "./recipe";
import { colorOfText, heldOf, idleSettingsOf, PLAIN, settingsOf, versionsOf } from "./settings";
import { textureOf } from "./textureList";

const NAME = /^([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/([a-z0-9]+(?:-[a-z0-9]+)*))?$/;
/** Whether a text can be a block's or a version's id. */
export const isId = (text: unknown) =>
	typeof text === "string" && !text.includes("/") && NAME.test(text);

/** A block in one of its versions as one text: "kitchen-sink/70s", or "kitchen-sink" as it comes. */
export const nameOfVersion = (block: string, version: string = PLAIN) =>
	version === PLAIN ? block : `${block}/${version}`;
/** The block and version a text names, whether or not they exist; null when it isn't such a name. */
export const versionOfName = (text: string): { block: string; version: string } | null => {
	const [, block, version = PLAIN] = NAME.exec(text) ?? [];

	return block === undefined ? null : { block, version };
};

/** What each material looks like in most palettes. */
const COLOR_WORDS: Readonly<Record<TMaterial, string>> = {
	sky: "pale sky blue",
	water: "water blue",
	leaf: "leaf green",
	pine: "dark pine green",
	earth: "earth brown",
	sand: "sand beige",
	stone: "stone gray",
	brick: "brick red",
	wood: "wood brown",
	metal: "steel gray",
	cloth: "strong blue",
	skin: "skin tone",
	bloom: "flower pink",
	light: "golden yellow",
};
/** Every color a setting can take, in words. After any of them, +1 or +2 is lighter and -1 or -2 darker. */
export const COLORS: readonly { id: TMaterial; name: string }[] = MATERIALS.map((id) => ({
	id,
	name: COLOR_WORDS[id],
}));

const listInWords = (words: readonly string[]) =>
	words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} or ${words.at(-1)}`;

/** A color as a person would say it: "leaf+2" is "very light leaf green". */
export const colorInWords = (text: string): string =>
	listInWords(
		text.split("|").map((one) => {
			if (one === PLAIN) {
				return "the texture's own color";
			}

			const { of, tone } = colorOfText(one);
			const word = COLOR_WORDS[of] ?? one;

			if (of === "stone" && tone >= 1) {
				return tone >= 2 ? "white" : "off-white";
			}

			if (of === "metal" && tone <= -2) {
				return "near black";
			}

			const much = Math.abs(tone) >= 2 ? "very " : "";

			return tone === 0 ? word : `${much}${tone > 0 ? "light" : "dark"} ${word}`;
		}),
	);

/** What a setting is set to, in words. */
export const valueInWords = (setting: TSetting, value: TSetting["starts"]): string => {
	if (setting.kind === "block") {
		const held = heldOf(value);
		const block = held && blockOf(held.block);
		const version = block?.versions?.find(({ id }) => id === held?.version);

		return held ? (version?.name ?? block?.name ?? held.block) : "nothing";
	}

	if (setting.kind === "area") {
		return value === null ? "by its other settings" : "drawn by hand";
	}

	if (typeof value === "string") {
		return setting.kind === "color"
			? colorInWords(value)
			: listInWords(
					value
						.split("|")
						.map((one) =>
							setting.kind === "choice"
								? (setting.choices.find(({ id }) => id === one)?.name ?? one)
								: one === PLAIN
									? "none"
									: (textureOf(one)?.name ?? one),
						),
				);
	}

	if (setting.kind === "switch") {
		return typeof value === "number" ? "on now and then" : value === true ? "on" : "off";
	}

	return Array.isArray(value) ? value.join(" to ") : String(value);
};

export interface ISettingCard {
	id: string;
	name: string;
	kind: TSetting["kind"];
	starts: TSetting["starts"];
	startsInWords: string;
	hint?: string;
	/** What it can be. A color can be any of `COLORS`; a texture or block without choices, any there is. */
	choices?: { id: string; name: string; sets?: TSets }[];
	/** Whether a color can also be "plain", the color its texture comes in. */
	canBePlain?: true;
	least?: number;
	most?: number;
	step?: number;
	/** True when it does nothing in this version until another setting is changed. */
	isIdle?: true;
}

export interface IVersionCard {
	/** What names it for good, "kitchen-sink/70s". */
	id: string;
	version: string;
	name: string;
	about: string;
	/** True when nobody has written the sentence yet, so it was made from the name and the tags. */
	isAboutMade: boolean;
	tags: string[];
	/** In pixels, as its first throw draws it. */
	width: number;
	height: number;
}

/** Everything there is to know about a block without seeing it, as plain JSON. */
export interface IBlockCard extends IVersionCard {
	block: string;
	group: string;
	/** All it comes in, this one too; empty when there's only this. */
	versions: IVersionCard[];
	/** What can be set in this version, each with what it starts as here. */
	settings: ISettingCard[];
}

const settingCard = (setting: TSetting): ISettingCard => {
	const { id, name, kind, starts, hint } = setting;
	const nameOf = (one: string) =>
		kind === "block" ? (blockOf(one)?.name ?? one) : (textureOf(one)?.name ?? one);
	const choices =
		setting.kind === "choice"
			? setting.choices.map((choice) => ({ ...choice }))
			: setting.kind === "block" || setting.kind === "texture"
				? setting.choices?.map((one) => ({ id: one, name: one === PLAIN ? "None" : nameOf(one) }))
				: undefined;

	return {
		id,
		name,
		kind,
		starts,
		startsInWords: valueInWords(setting, starts),
		...(hint ? { hint } : {}),
		...(choices ? { choices } : {}),
		...(setting.kind === "color" && setting.canBePlain ? { canBePlain: true as const } : {}),
		...(setting.kind === "number"
			? { least: setting.least, most: setting.most, step: setting.step ?? 1 }
			: {}),
	};
};

/** A recipe's card, in one of its versions. One it doesn't have gives the recipe's own. */
export const cardOfRecipe = (recipe: IBlockRecipe, group = "", version = PLAIN): IBlockCard => {
	const cardIn = (id: string): IVersionCard => {
		const own = recipe.versions?.find((one) => one.id === id);
		const { name, about, tags = "" } = own ?? recipe;
		const words = [...new Set(`${tags} ${own ? (recipe.tags ?? "") : ""}`.split(" "))].filter(
			(word) => word !== "",
		);
		const { width, height } = sizeOfBlock(recipe, { version: id }, blockOf);
		const made = own
			? `${name}, a version of ${recipe.name.toLowerCase()}`
			: `${name}${group ? `, from the group ${group}` : ""}`;

		return {
			id: nameOfVersion(recipe.id, own ? id : PLAIN),
			version: own ? id : PLAIN,
			name,
			about: about ?? `${made}${words.length > 0 ? `: ${words.join(", ")}` : ""}.`,
			isAboutMade: about === undefined,
			tags: words,
			width,
			height,
		};
	};
	const idle = idleSettingsOf(recipe, version);

	return {
		...cardIn(version),
		block: recipe.id,
		group,
		versions: versionsOf(recipe).map(({ id }) => cardIn(id)),
		settings: settingsOf(recipe, version).map((setting) => ({
			...settingCard(setting),
			...(idle.has(setting.id) ? { isIdle: true as const } : {}),
		})),
	};
};

/** The card of a block in the library by its name, "kitchen-sink" or "kitchen-sink/70s"; null when there's none. */
export const cardOf = (name: string): IBlockCard | null => {
	const { block = "", version = PLAIN } = versionOfName(name) ?? {};
	const recipe = blockOf(block);
	const group = BLOCK_GROUPS.find(({ blocks }) => blocks.some(({ id }) => id === block));

	return recipe && (version === PLAIN || recipe.versions?.some(({ id }) => id === version))
		? cardOfRecipe(recipe, group?.name, version)
		: null;
};
