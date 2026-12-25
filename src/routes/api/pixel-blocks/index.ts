import { createFileRoute } from "@tanstack/react-router";

import { loadBlocks } from "#/doc/pixels/blockLoader";
import { PIXEL_PALETTES } from "#/doc/pixels/ramps";
import { TEXTURES } from "#/doc/pixels/textureList";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentGuide";

// Everything there is to build a pixel picture from: the blocks by group with their versions, the
// colors, the palettes and the textures.
export const Route = createFileRoute("/api/pixel-blocks/")({
	server: {
		handlers: {
			GET: async () => {
				const { BLOCK_GROUPS, COLORS, versionsOf } = await loadBlocks();
				return jsonAnswer({
					use: `A block is placed by its id, and its version if not the plain one. ${AGENT_PATHS.pixelBlocks}/<id> or /<id>/<version> says its size and settings; the same address with .png after it is its picture (?scale=4, ?seed=2, ?palette=<id>).`,
					guide: AGENT_PATHS.guide,
					colors: COLORS,
					palettes: PIXEL_PALETTES.map(({ id, name }) => ({ id, name })),
					textures: TEXTURES.map(({ id, name }) => ({ id, name })),
					groups: BLOCK_GROUPS.map(({ name, blocks }) => ({
						name,
						blocks: blocks.map((block) => ({
							id: block.id,
							name: block.name,
							...(block.about && { about: block.about }),
							tags: block.tags ?? "",
							versions: versionsOf(block).map(({ id, name: called }) => ({ id, name: called })),
						})),
					})),
				});
			},
		},
	},
});
