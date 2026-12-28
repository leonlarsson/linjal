import { storedColorOf } from "#/lib/cssColor";

/** Settings named for a color that hold a choice, whose words ("green") are no color to be stored. */
const COLOR_CHOICES = new Set(["middleColor"]);

/**
 * What a link holds with every color in it as the app stores one: other apps write "#fff" or a
 * name, which a border, the margin's paint, a grid's background and a keyframe don't take.
 */
export const withStoredColors = (held: unknown, name = ""): unknown => {
	if (typeof held === "string") {
		// A keyframe's `value` is text only when it's a color.
		const isColor = /colors?$|^value$/i.test(name) && !COLOR_CHOICES.has(name);

		return isColor ? storedColorOf(held) : held;
	}

	if (Array.isArray(held)) {
		return held.map((one) => withStoredColors(one, name));
	}

	return typeof held === "object" && held
		? Object.fromEntries(
				Object.entries(held).map(([key, one]) => [key, withStoredColors(one, key)]),
			)
		: held;
};
