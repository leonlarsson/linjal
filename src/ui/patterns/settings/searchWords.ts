import { FINISH_LOOKS } from "#/doc/finishes/finishLooks";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { PATTERN_FAMILIES } from "#/doc/patterns/kinds/kindTypes";
import { PATTERN_MOTIONS } from "#/doc/patterns/motion/presets";

export const familyNameOf = (family: string) =>
	PATTERN_FAMILIES.find((one) => one.id === family)?.name ?? "";

/** What a search finds the kinds by: the word, and every kind's name and family. */
export const KIND_WORDS = [
	"Kind",
	...PATTERN_FAMILIES.map((one) => one.name),
	...PATTERN_KINDS.map((one) => one.name),
].join(" ");

/** What a search finds the looks by. */
export const LOOK_WORDS = ["Looks None", ...FINISH_LOOKS.map((one) => one.name)].join(" ");

export const LAMP_NAMES = { pool: "Pool", sheen: "Band", window: "Window" };

/** What a search finds the presets by. */
export const PRESET_WORDS = [
	"Motion presets Still",
	...PATTERN_MOTIONS.map((one) => one.name),
].join(" ");
