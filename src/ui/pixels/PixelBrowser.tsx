import {
	type ReactNode,
	type PointerEvent as ReactPointerEvent,
	useEffect,
	useMemo,
	useState,
} from "react";

import { blocksFor, type TBlockKit } from "#/doc/pixels/blockLoader";
import { pictureOf, pictureUrl } from "#/doc/pixels/draw";
import { PIXEL_PALETTES } from "#/doc/pixels/ramps";
import type { IPixelScene } from "#/doc/pixels/scenes";
import type { TPixels } from "#/doc/pixels/schema";
import { TEXTURE_GROUPS } from "#/doc/pixels/textureList";
import { type IPixelTool, OWN_BRUSH_ID, TOOL_GROUPS, TOOLS, toolOf } from "#/doc/pixels/tools";
import { ask } from "#/editor/ask";
import { startDoc } from "#/editor/persistence";
import { dragBlockOut, takeBlock } from "#/editor/pixels/blocks";
import {
	BROWSER_WIDTHS,
	closeBrowserIfNarrow,
	type TBrowserTab,
	toggleFavorite,
	usePixelBrowser,
} from "#/editor/pixels/browser";
import { usePixelMask } from "#/editor/pixels/mask";
import {
	PLACE_ID,
	pickTexture,
	pickTool,
	textureInUse,
	usePixelOptions,
} from "#/editor/pixels/options";
import { makeBrush, removeBrush, takeBrush, useOwnBrushes } from "#/editor/pixels/ownBrushes";
import { enterPixels, pickPalette } from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store";
import { matchesFilter } from "#/lib/matchesFilter";

import {
	Hint,
	IconButton,
	PictureTile,
	ResizeHandle,
	SearchField,
	Section,
	Tabs,
	Tooltip,
} from "../kit";

import { ABOUT_3D } from "./about3d";
import { BlockPicture } from "./BlockPicture";
import { lookOfVersion } from "./blockPictures";
import { Sample } from "./Sample";
import { pictureOfBrush, pictureOfPalette, pictureOfTexture, pictureOfTool } from "./samples";
import { useBlocks } from "./useBlocks";
import { usePicture } from "./usePicture";

import styles from "./PixelBrowser.module.css";

/** A block in one of its versions, as the browser lists it. */
interface IListed {
	/** "oak", or "oak/autumn". */
	name: string;
	block: string;
	version: string;
	label: string;
	/** Everything it's found by. */
	words: string;
	versionCount: number;
	/** It's drawn from a model with depth, not straight as pixels. */
	is3d: boolean;
}

interface IListedGroup {
	id: string;
	name: string;
	blocks: IListed[];
	/** Each block's own versions too, for the search. */
	all: IListed[];
}

const lists = new WeakMap<TBlockKit, IListedGroup[]>();

const listOf = (kit: TBlockKit): IListedGroup[] => {
	const known = lists.get(kit);
	if (known) {
		return known;
	}
	const list = kit.BLOCK_GROUPS.map(({ id, name, blocks }) => {
		const plain = blocks.map(
			(recipe): IListed => ({
				name: recipe.id,
				block: recipe.id,
				version: kit.PLAIN,
				label: recipe.name,
				words: `${recipe.name} ${recipe.tags ?? ""} ${name}${recipe.solid ? " 3d" : ""}`,
				is3d: recipe.solid !== undefined,
				versionCount: kit.versionsOf(recipe).length,
			}),
		);
		return {
			id,
			name,
			blocks: plain,
			all: plain.flatMap((one, i) => [
				one,
				...kit
					.versionsOf(blocks[i])
					.filter((version) => version.id !== kit.PLAIN)
					.map(
						(version): IListed => ({
							...one,
							name: kit.nameOfVersion(one.block, version.id),
							version: version.id,
							label: version.name,
							words: `${version.name} ${version.tags ?? ""} ${one.words}`,
							versionCount: 0,
						}),
					),
			]),
		};
	});
	lists.set(kit, list);
	return list;
};

/** A press that moves off its tile carries the block onto the canvas. */
const startCarrying = (event: ReactPointerEvent, { block, version }: IListed) => {
	if (event.button === 0 && event.pointerType !== "touch") {
		dragBlockOut([event.clientX, event.clientY], () => takeBlock(block, version));
	}
};

const BlockTile = ({ one, pixels }: { one: IListed; pixels: TPixels }) => {
	const isInHand = useEditor((s) => s.tool === "pixels");
	const { toolId, block } = usePixelOptions();
	const isFavorite = usePixelBrowser((s) => s.favorites.includes(one.name));
	const isPicked =
		isInHand &&
		toolId === PLACE_ID &&
		block?.block === one.block &&
		(block.version === one.version || one.versionCount > 0);
	const look = useMemo(() => lookOfVersion(one.block, one.version), [one.block, one.version]);
	const tile = (
		<PictureTile
			name={one.label}
			label={[
				one.label,
				...(one.is3d ? ["3D"] : []),
				...(one.versionCount > 1 ? [`${one.versionCount} versions`] : []),
			].join(", ")}
			isPicked={isPicked}
			onPick={() => {
				takeBlock(one.block, one.version);
				closeBrowserIfNarrow();
			}}
		>
			<BlockPicture look={look} pixels={pixels} />
		</PictureTile>
	);
	return (
		<div
			className={styles.block}
			data-favorite={isFavorite || undefined}
			onPointerDown={(event) => startCarrying(event, one)}
		>
			{one.is3d ? (
				<Tooltip label={`${one.label}, 3D`} about={ABOUT_3D}>
					<div className={styles.withTip}>{tile}</div>
				</Tooltip>
			) : (
				tile
			)}

			{one.versionCount > 1 && (
				<span className={styles.count} aria-hidden="true">
					{one.versionCount}
				</span>
			)}

			{one.is3d && (
				<span className={styles.is3d} aria-hidden="true">
					3D
				</span>
			)}

			<span className={styles.star}>
				<IconButton
					icon="star"
					size="sm"
					label={
						isFavorite ? `Remove ${one.label} from favorites` : `Add ${one.label} to favorites`
					}
					isActive={isFavorite}
					onClick={() => toggleFavorite(one.name)}
				/>
			</span>
		</div>
	);
};

const BlockTiles = ({ blocks, pixels }: { blocks: IListed[]; pixels: TPixels }) => (
	<div className={styles.tiles}>
		{blocks.map((one) => (
			<BlockTile key={one.name} one={one} pixels={pixels} />
		))}
	</div>
);

type TScenes = typeof import("#/doc/pixels/scenes");

/** The scenes, fetched when they're first asked for. */
let scenes: Promise<TScenes> | null = null;
const loadScenes = () => {
	scenes ??= import("#/doc/pixels/scenes");
	return scenes;
};

/** Their pictures, drawn once each, when all that stands in one is built. */
const scenePictures = new Map<string, Promise<string>>();
const pictureOfScene = ({ id, make }: IPixelScene) => {
	let picture = scenePictures.get(id);
	if (!picture) {
		const pixels = make();
		picture = blocksFor({ shapes: [{ pixels }] }).then(() => pictureUrl(pictureOf(pixels)));
		scenePictures.set(id, picture);
	}
	return picture;
};

const ScenePicture = ({ scene }: { scene: IPixelScene }) => {
	const [url, setUrl] = useState<string>();
	useEffect(() => {
		let isShown = true;
		void pictureOfScene(scene).then((made) => isShown && setUrl(made));
		return () => {
			isShown = false;
		};
	}, [scene]);
	return url ? (
		<img className={styles.scene} src={url} alt="" />
	) : (
		<span className={styles.scene} />
	);
};

/** Whole pictures to open and take apart, each as a new document. Asked for once the blocks are here. */
const Scenes = ({ query }: { query: string }) => {
	const [loaded, setLoaded] = useState<TScenes | null>(null);
	useEffect(() => {
		let isShown = true;
		void loadScenes().then((made) => isShown && setLoaded(made));
		return () => {
			isShown = false;
		};
	}, []);
	const found = (loaded?.PIXEL_SCENES ?? []).filter(({ name, tags }) =>
		matchesFilter(`${name} ${tags} scene`, query),
	);
	const tiles = (
		<div className={styles.scenes}>
			{found.map((scene) => (
				<PictureTile
					key={scene.id}
					name={scene.name}
					label={`Open ${scene.name} as a new document`}
					isPicked={false}
					onPick={() => {
						const doc = loaded?.docOfScene(scene);
						if (doc) {
							void startDoc(doc, { isFresh: true, then: () => enterPixels() });
							closeBrowserIfNarrow();
						}
					}}
				>
					<ScenePicture scene={scene} />
				</PictureTile>
			))}
		</div>
	);
	if (query) {
		return found.length > 0 ? (
			<Found name="Scenes" count={found.length}>
				{tiles}
			</Found>
		) : null;
	}
	return (
		<Section
			title="Scenes"
			id="pixel-browser.scenes"
			summary={String(found.length)}
			defaultOpen={false}
		>
			{tiles}
		</Section>
	);
};

/** The most a search shows; more words find the rest. */
const MOST_FOUND = 90;

const Blocks = ({ query, pixels }: { query: string; pixels: TPixels }) => {
	const kit = useBlocks();
	const { favorites, recent } = usePixelBrowser();
	if (!kit) {
		return (
			<div className={styles.note}>
				<Hint>Getting the blocks…</Hint>
			</div>
		);
	}
	const groups = listOf(kit);
	if (query) {
		// Names that hold the words come before those found by a tag.
		const found = groups.flatMap(({ all }) =>
			all.filter(({ words }) => matchesFilter(words, query)),
		);
		const byName = found.filter(({ label }) => matchesFilter(label, query));
		const sorted = [...byName, ...found.filter((one) => !byName.includes(one))];
		return (
			<>
				<Scenes query={query} />

				{sorted.length > 0 && (
					<Found name="Blocks" count={sorted.length}>
						<BlockTiles blocks={sorted.slice(0, MOST_FOUND)} pixels={pixels} />

						{sorted.length > MOST_FOUND && (
							<Hint>{`The first ${MOST_FOUND} of ${sorted.length}. Another word finds fewer.`}</Hint>
						)}
					</Found>
				)}
			</>
		);
	}
	const known = new Map(groups.flatMap(({ all }) => all.map((one) => [one.name, one] as const)));
	const named = (names: string[]) => names.flatMap((name) => known.get(name) ?? []);
	const built = groups.flatMap(({ blocks }) => blocks.filter(({ is3d }) => is3d));
	const [starred, used] = [named(favorites), named(recent)];
	return (
		<>
			{starred.length > 0 && (
				<Section title="Favorites" id="pixel-browser.favorites" summary={String(starred.length)}>
					<BlockTiles blocks={starred} pixels={pixels} />
				</Section>
			)}

			{used.length > 0 && (
				<Section title="Recent" id="pixel-browser.recent" summary={String(used.length)}>
					<BlockTiles blocks={used} pixels={pixels} />
				</Section>
			)}

			<Scenes query="" />

			{groups.map(({ id, name, blocks }, i) => (
				<Section
					key={id}
					title={name}
					id={`pixel-browser.${id}`}
					summary={String(blocks.length)}
					defaultOpen={i === 0}
				>
					<BlockTiles blocks={blocks} pixels={pixels} />
				</Section>
			))}

			<Section
				title="3D blocks"
				id="pixel-browser.3d"
				summary={String(built.length)}
				defaultOpen={false}
			>
				<Hint>{ABOUT_3D}</Hint>

				<BlockTiles blocks={built} pixels={pixels} />
			</Section>
		</>
	);
};

const Found = ({ name, count, children }: { name: string; count: number; children: ReactNode }) => (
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
	/** What it does. */
	hint?: string;
	/** Other words it's found by. */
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

/** Tools, textures or palettes: what a search finds of them, or all of them by group. */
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

const BRUSHES = TOOL_GROUPS.map(({ id, name }) => ({
	id: `brushes-${id}`,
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

/** The brushes made here: each put down as it is, or in the color in hand. */
const OwnBrushes = ({ query, pixels }: { query: string; pixels: TPixels }) => {
	const isInHand = useEditor((s) => s.tool === "pixels");
	const { toolId, stamp } = usePixelOptions();
	const all = useOwnBrushes((s) => s.brushes);
	const isAny = usePixelMask((s) => s.mask !== null);
	const brushes = all.filter(({ name }) => matchesFilter(`${name} your own`, query));
	const tiles = (
		<div className={styles.tiles}>
			{brushes.map((brush) => (
				<div key={brush.id} className={styles.block}>
					<PictureTile
						name={brush.name}
						isPicked={isInHand && toolId === OWN_BRUSH_ID && stamp.brush?.id === brush.id}
						onPick={() => {
							takeBrush(brush);
							closeBrowserIfNarrow();
						}}
					>
						<Sample url={pictureOfBrush(brush, pixels)} />
					</PictureTile>

					<span className={styles.star}>
						<IconButton
							icon="trash"
							size="sm"
							label={`Remove ${brush.name}`}
							onClick={() =>
								ask({
									title: `Remove ${brush.name}?`,
									description: "What's drawn with it stays.",
									confirmLabel: "Remove",
									isDangerous: true,
									onConfirm: () => removeBrush(brush.id),
								})
							}
						/>
					</span>
				</div>
			))}
		</div>
	);
	if (query) {
		return brushes.length > 0 ? (
			<Found name="Your brushes" count={brushes.length}>
				{tiles}
			</Found>
		) : null;
	}
	return (
		<Section
			title="Your brushes"
			id="pixel-browser.own-brushes"
			action={
				<IconButton
					icon="plus"
					size="sm"
					label="Make a brush"
					about={isAny ? "Of the pixels that are selected." : "Select some pixels first."}
					disabled={!isAny}
					onClick={makeBrush}
				/>
			}
		>
			{all.length > 0 ? (
				tiles
			) : (
				<Hint>Select some pixels, then make a brush of them with the plus.</Hint>
			)}
		</Section>
	);
};

const Brushes = ({ query, pixels }: { query: string; pixels: TPixels }) => {
	const isInHand = useEditor((s) => s.tool === "pixels");
	const toolId = usePixelOptions((s) => s.toolId);
	const tool = toolOf(toolId);
	return (
		<>
			{!query && tool && (
				<div className={styles.about}>
					<Hint>
						{isInHand ? `${tool.name}: ${tool.hint}` : "Pick a brush to see what it does."}
					</Hint>
				</div>
			)}

			<OwnBrushes query={query} pixels={pixels} />

			<Things<IPixelTool>
				name="Brushes"
				query={query}
				groups={BRUSHES}
				pictureOf={(tool) => pictureOfTool(tool, pixels)}
				isPicked={({ id }) => isInHand && id === toolId}
				onPick={({ id }) => pickTool(id)}
			/>
		</>
	);
};

const Textures = ({ query, pixels }: { query: string; pixels: TPixels }) => {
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

const Palettes = ({ query, pixels }: { query: string; pixels: TPixels }) => (
	<Things
		name="Palettes"
		query={query}
		groups={PALETTES}
		pictureOf={({ id }) => pictureOfPalette({ paletteId: id, palettes: [] })}
		isPicked={({ id }) => id === pixels.paletteId}
		onPick={({ id }) => pickPalette(id)}
	/>
);

const TABS: { value: TBrowserTab; label: string; icon: "shapes" | "brush" | "grid" | "palette" }[] =
	[
		{ value: "brushes", label: "Brushes", icon: "brush" },
		{ value: "textures", label: "Textures", icon: "grid" },
		{ value: "palettes", label: "Palettes", icon: "palette" },
		{ value: "blocks", label: "Blocks", icon: "shapes" },
	];

const SHOWN = { blocks: Blocks, brushes: Brushes, textures: Textures, palettes: Palettes };

/** Everything a pixel picture is made with, by its picture: pick it here, use it on the canvas. */
export const PixelBrowser = () => {
	const { width, tab, set } = usePixelBrowser();
	const [query, setQuery] = useState("");
	const { pixels } = usePicture();
	const words = query.trim().toLowerCase();
	const shown = words ? TABS.map(({ value }) => value) : [tab];
	return (
		<aside className={styles.browser} aria-label="Browser" data-part="" style={{ width }}>
			<header className={styles.head}>
				<SearchField
					label="Search blocks, brushes, textures and palettes"
					placeholder="Search everything"
					value={query}
					onChange={setQuery}
				/>

				<IconButton
					icon="close"
					size="sm"
					label="Close the browser"
					onClick={() => set({ isOpen: false })}
				/>
			</header>

			<div className={styles.tabs}>
				<Tabs
					value={tab}
					isSpread
					showsNoneOpen={words !== ""}
					tabs={TABS}
					onChange={(value) => {
						set({ tab: value });
						setQuery("");
					}}
				/>
			</div>

			<div className={styles.body} key={words ? "found" : tab}>
				{shown.map((value) => {
					const Shown = SHOWN[value];
					return <Shown key={value} query={words} pixels={pixels} />;
				})}

				<p className={styles.nothing}>Nothing matches.</p>
			</div>

			<ResizeHandle
				label="Resize browser"
				edge="right"
				value={width}
				min={BROWSER_WIDTHS.min}
				max={BROWSER_WIDTHS.max}
				onChange={(next) => set({ width: next })}
				onReset={() => set({ width: BROWSER_WIDTHS.usual })}
			/>
		</aside>
	);
};
