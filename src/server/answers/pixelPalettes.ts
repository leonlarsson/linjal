import { MATERIALS, PIXEL_PALETTES } from "#/doc/pixels/paint/ramps";
import { colorsOf, newPixels } from "#/doc/pixels/schema";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentAnswers";

import { pngAnswer, pngOfPalette } from "../pixelBlocks";

/** The palettes a pixel picture can be drawn in. */
export const listPalettes = () =>
	jsonAnswer({
		use: `${AGENT_PATHS.pixelPalettes}/<id> says every color's eight shades in hex; with .png after it, it's a chart of them.`,
		materials: MATERIALS,
		palettes: PIXEL_PALETTES.map(({ id, name }) => ({ id, name })),
	});

const hexOf = (color: readonly number[]) =>
	`#${color.map((part) => part.toString(16).padStart(2, "0")).join("")}`;

/** One of them, `asked` its id, with .png after it for a chart. */
export const answerPalette = async (asked: string) => {
	const isPicture = asked.endsWith(".png");
	const paletteId = isPicture ? asked.slice(0, -4) : asked;
	const palette = PIXEL_PALETTES.find(({ id }) => id === paletteId);

	if (!palette) {
		return jsonAnswer(
			{ error: `No palette has that name. ${AGENT_PATHS.pixelPalettes} lists them.` },
			404,
		);
	}

	if (isPicture) {
		return pngAnswer(await pngOfPalette(paletteId, 4), 300);
	}

	const ramps = colorsOf({ ...newPixels(1, 1), paletteId });

	return jsonAnswer({
		id: paletteId,
		name: palette.name,
		shades: "from 0, the darkest, to 7",
		colors: Object.fromEntries(
			MATERIALS.map((material, i) => [material, (ramps[i] ?? []).map(hexOf)]),
		),
	});
};
