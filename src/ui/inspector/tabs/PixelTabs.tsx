import { setLayer } from "#/editor/pixels/layers";
import type { layerInHand } from "#/editor/pixels/pictures";
import { BlockPanel, canShine, nameOfBlocks, type useBlocksShown } from "#/ui/pixels/BlockPanel";
import { PixelBrushPanel, PixelLayerPanel, pixelPictureTabs } from "#/ui/pixels/PixelPanel";
import type { useBlocks } from "#/ui/pixels/useBlocks";
import type { usePicture } from "#/ui/pixels/usePicture";

import type { IScopeTabs } from "./tabTypes";

interface IInHand {
	picture: ReturnType<typeof usePicture>["shape"];
	layer: ReturnType<typeof layerInHand> | undefined;
	blocks: ReturnType<typeof useBlocksShown>;
	kit: ReturnType<typeof useBlocks>;
}

/** The settings of the blocks in hand: those picked, or the one about to be placed. */
const blockScopeOf = (blocks: NonNullable<IInHand["blocks"]>, kit: IInHand["kit"]): IScopeTabs => ({
	id: "selection",
	owner: {
		kind: blocks.arePicked ? "Block" : "Block to place",
		icon: "shapes",
		name: nameOfBlocks(blocks.looks, kit),
	},
	tabs: [
		{
			value: "block",
			label: "Block",
			icon: "shapes",
			about: "Its size and turn",
			content: <BlockPanel part="block" />,
		},
		{
			value: "blockLook",
			label: "Look",
			icon: "sliders",
			about: "Its parts and colors",
			content: <BlockPanel part="look" />,
		},
		{
			value: "blockLight",
			label: "Own light",
			icon: "lamp",
			about: "The light it gives off",
			disabledReason: kit !== null && canShine(kit, blocks.looks) ? undefined : "It gives no light",
			content: <BlockPanel part="light" />,
		},
	],
});

const layerScopeOf = (
	picture: NonNullable<IInHand["picture"]>,
	layer: NonNullable<IInHand["layer"]>,
): IScopeTabs => ({
	id: "selection",
	owner: {
		kind: "Layer",
		icon: "layers",
		name: layer.name || "Layer",
		onRename: (name) => setLayer(picture, layer.id, { name: name.slice(0, 80) }),
	},
	tabs: [
		{
			value: "layer",
			label: "Layer",
			icon: "layers",
			about: "Its opacity and how it blends",
			content: <PixelLayerPanel />,
		},
	],
});

/** The settings of a pixel picture, of what paints it, and of the blocks or the layer in hand. */
export const pixelScopesOf = ({ picture, layer, blocks, kit }: IInHand): IScopeTabs[] => [
	{
		id: "whole",
		owner: { kind: "Picture", name: picture?.name ?? "New picture", icon: "grid" },
		tabs: pixelPictureTabs(),
	},
	{
		id: "brush",
		owner: { kind: "What you draw with", name: "Brush", icon: "brush" },
		tabs: [
			{
				value: "brush",
				label: "Color",
				icon: "brush",
				about: "What the tools paint with",
				content: <PixelBrushPanel />,
			},
		],
	},
	...(blocks
		? [blockScopeOf(blocks, kit)]
		: picture && layer
			? [layerScopeOf(picture, layer)]
			: []),
];
