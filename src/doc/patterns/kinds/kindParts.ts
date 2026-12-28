import { type IPatternKind, type IPatternVariant, type TPatternSetting } from "./kindTypes";

export const LAYER_VARIANTS: IPatternVariant[] = [
	{ value: "bands", label: "Bands" },
	{ value: "lines", label: "Lines" },
];

/** Layers have no Irregular: how far they rise is what makes them neat or wild. */
export const LAYER_MOODS: IPatternKind["moods"] = { wild: { height: 1 } };

/** Its size is the size of each mark: more of them, each as small as size alone goes, look emptier. */
export const MARK_MOODS: IPatternKind["moods"] = { busy: { size: 0 } };

export const MESH_USES: TPatternSetting[] = ["size", "stray", "coloring"];

/** Why Massif and Crater have no height of their own. */
export const NO_LAND_HEIGHT =
	"This land is a plain: each peak and valley on it has a height of its own, in their list.";

/** Why a One line in any other style has no number of keys. */
export const ONLY_KEYS = "Only the Keys style is made of keys.";

/** Why a Botanical style takes no angle. */
export const NO_PLANT_WAY = "Only Trailing, Foliage and Scattered grow at an angle.";
