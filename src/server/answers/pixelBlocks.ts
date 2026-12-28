import { loadBlocks, type TBlockKit } from "#/doc/pixels/blockLoader";
import { PIXEL_PALETTES } from "#/doc/pixels/ramps";
import { isPaletteOf } from "#/doc/pixels/schema";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentAnswers";

import { buildOnServer } from "../keptBlocks";
import {
	MOST_ON_SHEET,
	pixelsWithBlock,
	pngAnswer,
	pngOfBlocks,
	pngOfPixels,
} from "../pixelBlocks";
import { wholeNumberIn } from "../wholeNumberIn";

/** A block as the list shows it. */
const plainLook = (block: string) => ({
	block,
	version: "plain",
	seed: 1,
	size: 1,
	isFlipped: false,
	sets: {},
});

/** Every block by group with its versions, or one group's with their sizes. */
export const listBlocks = async (request: Request) => {
	const kit = await loadBlocks();
	const { BLOCK_GROUPS, cardOf, imageOfPlaced, versionsOf } = kit;
	const wanted = new URL(request.url).searchParams.get("group");

	if (wanted !== null) {
		const group = BLOCK_GROUPS.find(({ name }) => name === wanted);
		await buildOnServer(kit, group?.blocks.map(({ id }) => plainLook(id)) ?? []);

		return group
			? jsonAnswer({
					name: group.name,
					picture: `${AGENT_PATHS.pixelBlocks}/sheet.png?group=${encodeURIComponent(group.name)}`,
					blocks: group.blocks.flatMap(({ id }) => {
						const card = cardOf(id);
						const image = imageOfPlaced(plainLook(id));
						const givesLight = (image?.lamps?.length ?? 0) > 0;

						return card
							? [
									{
										id,
										name: card.name,
										about: card.about,
										width: card.width,
										height: card.height,
										...(givesLight && { givesLight }),
										...(card.versions.length > 0 && {
											versions: card.versions.map(({ version }) => version),
										}),
										...(card.settings.length > 0 && {
											settings: card.settings.map((setting) => setting.id),
										}),
									},
								]
							: [];
					}),
				})
			: jsonAnswer(
					{
						error: `No group has that name. There are ${BLOCK_GROUPS.map(({ name }) => name).join(", ")}.`,
					},
					404,
				);
	}

	return jsonAnswer({
		use: [
			"Each block's id, name, the versions it comes in, and words that find it.",
			`${AGENT_PATHS.pixelBlocks}?group=<name>: the blocks of one group with their sizes in pixels and what can be set.`,
			`${AGENT_PATHS.pixelBlocks}/sheet.png?group=<name>&palette=<id>: a picture of them all, with names and sizes. Or name them yourself: ?blocks=oak,oak/autumn,pine.`,
			`${AGENT_PATHS.pixelBlocks}/<id> or /<id>/<version>: all there is to know about one, with every setting; with .png after it, its picture (?scale=4, ?seed=2, ?palette=<id>).`,
		],
		guide: AGENT_PATHS.pixelGuide,
		groups: BLOCK_GROUPS.map(({ name, blocks }) => ({
			name,
			blocks: blocks.map((block) => {
				const versions = versionsOf(block).map(({ id }) => id);

				return {
					id: block.id,
					name: block.name,
					...(block.about && { about: block.about }),
					...(block.tags && { tags: block.tags }),
					...(versions.length > 1 && { versions }),
				};
			}),
		})),
	});
};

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

/** One block, `asked` its name, with .png after it for its picture; or a sheet of several. */
export const answerBlock = async (asked: string, request: Request) => {
	const kit = await loadBlocks();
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
};
