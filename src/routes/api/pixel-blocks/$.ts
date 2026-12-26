import { createFileRoute } from "@tanstack/react-router";

import { loadBlocks, type TBlockKit } from "#/doc/pixels/blockLoader";
import { PIXEL_PALETTES } from "#/doc/pixels/ramps";
import { isPaletteOf } from "#/doc/pixels/schema";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentGuide";
import { keptAnswer } from "#/server/kept";
import { buildOnServer } from "#/server/keptBlocks";
import {
	MOST_ON_SHEET,
	pixelsWithBlock,
	pngAnswer,
	pngOfBlocks,
	pngOfPixels,
} from "#/server/pixelBlocks";
import { wholeNumberIn } from "#/server/wholeNumberIn";

const notThere = (name: string) =>
	jsonAnswer(
		{ error: `No block has the name "${name}". ${AGENT_PATHS.pixelBlocks} lists them.` },
		404,
	);

/** Several blocks in one picture: a group's, or those named. */
const sheetOf = async (kit: TBlockKit, params: URLSearchParams, paletteId?: string) => {
	const group = params.get("group");
	const named = (params.get("blocks") ?? "").split(",").filter((name) => name !== "");
	const blocks = kit.BLOCK_GROUPS.find(({ name }) => name === group)?.blocks;
	const names = blocks?.map(({ id }) => id) ?? named;
	if (names.length === 0 || (!blocks && names.length > MOST_ON_SHEET)) {
		return jsonAnswer(
			{
				error: `Say which: ?group=<name>, one of ${kit.BLOCK_GROUPS.map(({ name }) => name).join(", ")}, or ?blocks=oak,oak/autumn with at most ${MOST_ON_SHEET}.`,
			},
			400,
		);
	}
	// Not by its card, which draws the block to measure it.
	const missing = names.find((name) => {
		const { block = "", version = "" } = kit.versionOfName(name) ?? {};
		const recipe = kit.blockOf(block);
		return !(recipe && (version === "plain" || recipe.versions?.some(({ id }) => id === version)));
	});
	if (missing !== undefined) {
		return notThere(missing);
	}
	const looks = names.flatMap((name) => kit.versionOfName(name) ?? []);
	await buildOnServer(
		kit,
		looks.map((look) => ({ ...look, seed: 1, size: 1, isFlipped: false, sets: {} })),
	);
	return pngAnswer(await pngOfBlocks(looks, kit, { paletteId, scale: 2, across: 640 }), 300);
};

// One block, "oak" or "oak/autumn": all there is to know about it, or with .png after it its picture.
export const Route = createFileRoute("/api/pixel-blocks/$")({
	server: {
		handlers: {
			GET: ({ params, request }) =>
				keptAnswer(request, ["group", "blocks", "palette", "seed", "scale"], async () => {
					const kit = await loadBlocks();
					const asked = params._splat ?? "";
					const { searchParams } = new URL(request.url);
					const paletteId = searchParams.get("palette") ?? undefined;
					if (paletteId !== undefined && !isPaletteOf({ palettes: [] }, paletteId)) {
						return jsonAnswer(
							{
								error: `There's no palette "${paletteId}". There are ${PIXEL_PALETTES.map(({ id }) => id).join(", ")}.`,
							},
							400,
						);
					}
					if (asked === "sheet.png") {
						return sheetOf(kit, searchParams, paletteId);
					}
					const isPicture = asked.endsWith(".png");
					const name = isPicture ? asked.slice(0, -4) : asked;
					const card = kit.cardOf(name);
					if (!card) {
						return notThere(name);
					}
					if (!isPicture) {
						return jsonAnswer(card);
					}
					const seed = wholeNumberIn(searchParams, "seed", 1, 0x7fffffff);
					const scale = wholeNumberIn(searchParams, "scale", 4, 64);
					if (seed === null || scale === null) {
						return jsonAnswer(
							{ error: '"seed" is a whole number from 1, and "scale" one from 1 to 64.' },
							400,
						);
					}
					const look = { block: card.block, version: card.version, seed };
					await buildOnServer(kit, [{ ...look, size: 1, isFlipped: false, sets: {} }]);
					const image = kit.imageOfPlaced({ ...look, size: 1, isFlipped: false, sets: {} });
					if (!image) {
						return jsonAnswer({ error: "That block draws nothing." }, 404);
					}
					return pngAnswer(await pngOfPixels(pixelsWithBlock(look, image, paletteId), scale), 300);
				}),
		},
	},
});
