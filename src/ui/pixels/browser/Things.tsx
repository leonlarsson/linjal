import { type ReactNode } from "react";

import { PIXEL_PALETTES } from "#/doc/pixels/paint/ramps";
import { TEXTURE_GROUPS } from "#/doc/pixels/paint/textureList";
import { type TPixels } from "#/doc/pixels/schema";
import { type IPixelTool, OWN_BRUSH_ID, TOOL_GROUPS, TOOLS } from "#/doc/pixels/tools";
import { closeBrowserIfNarrow } from "#/editor/pixels/browser";
import { pickTexture, pickTool, textureInUse, usePixelOptions } from "#/editor/pixels/options";
import { useOwnBrushes } from "#/editor/pixels/ownBrushes";
import { pickPalette } from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store/store";
import { matchesFilter } from "#/lib/matchesFilter";
import { Hint, PictureTile, Section } from "#/ui/kit";

import { OwnBrushTiles } from "../OwnBrushes";
import { Sample } from "../Sample";
import { pictureOfPalette, pictureOfTexture, pictureOfTool } from "../samples";

import styles from "../PixelBrowser.module.css";

export const Found = ({
	name,
	count,
	children,
}: {
	name: string;
	count: number;
	children: ReactNode;
}) => (
	<section className={styles.found}>
		<h3 className={styles.foundName}>
			{name} <span>{count}</span>
		</h3>

		{children}
	</section>
);

interface IThing {
	id: string;
	name: string;
	hint?: string;
	tags?: string;
}

interface IThingsProps<TThing extends IThing> {
	name: string;
	query: string;
	groups: { id: string; name: string; things: TThing[] }[];
	pictureOf: (thing: TThing) => string;
	isPicked: (thing: TThing) => boolean;
	onPick: (thing: TThing) => void;
}

const Things = <TThing extends IThing>({
	name,
	query,
	groups,
	pictureOf,
	isPicked,
	onPick,
}: IThingsProps<TThing>) => {
	const tilesOf = (things: TThing[]) => (
		<div className={styles.tiles}>
			{things.map((thing) => (
				<PictureTile
					key={thing.id}
					name={thing.name}
					about={thing.hint}
					isPicked={isPicked(thing)}
					onPick={() => {
						onPick(thing);
						closeBrowserIfNarrow();
					}}
				>
					<Sample url={pictureOf(thing)} />
				</PictureTile>
			))}
		</div>
	);

	if (query) {
		const found = groups.flatMap((group) =>
			group.things.filter((thing) =>
				matchesFilter(`${thing.name} ${group.name} ${thing.tags ?? ""}`, query),
			),
		);

		return found.length > 0 ? (
			<Found name={name} count={found.length}>
				{tilesOf(found)}
			</Found>
		) : null;
	}

	return groups.map((group) => (
		<Section key={group.id} title={group.name} id={`pixel-browser.${group.id}`}>
			{tilesOf(group.things)}
		</Section>
	));
};

const FOUND_TOOLS = TOOL_GROUPS.map(({ id, name }) => ({
	id: `tools-${id}`,
	name,
	things: TOOLS.filter((tool) => tool.group === id && tool.id !== OWN_BRUSH_ID),
}));

const TEXTURES = TEXTURE_GROUPS.map(({ id, name, textures }) => ({
	id: `textures-${id}`,
	name,
	things: textures.map((texture): IThing => ({ id: texture.id, name: texture.name })),
}));

const PALETTES = [
	{
		id: "palettes",
		name: "Palettes",
		things: PIXEL_PALETTES.map(({ id, name }) => ({ id, name })),
	},
];

export const FoundTools = ({ query, pixels }: { query: string; pixels: TPixels }) => {
	const isInHand = useEditor((s) => s.tool === "pixels");
	const toolId = usePixelOptions((s) => s.toolId);
	const own = useOwnBrushes((s) => s.brushes).filter(({ name }) =>
		matchesFilter(`${name} your own`, query),
	);

	return (
		<>
			<Things<IPixelTool>
				name="Tools"
				query={query}
				groups={FOUND_TOOLS}
				pictureOf={(tool) => pictureOfTool(tool, pixels)}
				isPicked={({ id }) => isInHand && id === toolId}
				onPick={({ id }) => pickTool(id)}
			/>

			{own.length > 0 && (
				<Found name="Your brushes" count={own.length}>
					<OwnBrushTiles brushes={own} />
				</Found>
			)}
		</>
	);
};

export const Textures = ({ query, pixels }: { query: string; pixels: TPixels }) => {
	const texture = usePixelOptions(textureInUse);

	return (
		<>
			{!query && <Hint>What your brush paints with. Click it again for a plain color.</Hint>}

			<Things
				name="Textures"
				query={query}
				groups={TEXTURES}
				pictureOf={({ id }) => pictureOfTexture(id, pixels)}
				isPicked={({ id }) => id === texture}
				onPick={({ id }) => pickTexture(id)}
			/>
		</>
	);
};

export const Palettes = ({ query, pixels }: { query: string; pixels: TPixels }) => (
	<Things
		name="Palettes"
		query={query}
		groups={PALETTES}
		pictureOf={({ id }) => pictureOfPalette({ paletteId: id, palettes: [] })}
		isPicked={({ id }) => id === pixels.paletteId}
		onPick={({ id }) => pickPalette(id)}
	/>
);
