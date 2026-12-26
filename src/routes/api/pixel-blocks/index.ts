import { createFileRoute } from "@tanstack/react-router";

import { loadBlocks } from "#/doc/pixels/blockLoader";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentGuide";
import { keptAnswer } from "#/server/kept";
import { buildOnServer } from "#/server/keptBlocks";

/** A block as the list shows it. */
const plainLook = (block: string) => ({
	block,
	version: "plain",
	seed: 1,
	size: 1,
	isFlipped: false,
	sets: {},
});

// Every block by group with its versions, in one of them with their sizes.
export const Route = createFileRoute("/api/pixel-blocks/")({
	server: {
		handlers: {
			GET: ({ request }) =>
				keptAnswer(request, ["group"], async () => {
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
				}),
		},
	},
});
