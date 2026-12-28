import { type PointerEvent as ReactPointerEvent, useMemo } from "react";

import { type TBlockKit } from "#/doc/pixels/block/blockLoader";
import { type TPixels } from "#/doc/pixels/schema";
import { dragBlockOut, takeBlock } from "#/editor/pixels/blockPlacing";
import { closeBrowserIfNarrow, toggleFavorite, usePixelBrowser } from "#/editor/pixels/browser";
import { PLACE_ID, usePixelOptions } from "#/editor/pixels/options";
import { useEditor } from "#/editor/store/store";
import { matchesFilter } from "#/lib/matchesFilter";
import { Hint, IconButton, PictureTile, Section, Tooltip } from "#/ui/kit";

import { ABOUT_3D } from "../about3d";
import { BlockPicture } from "../BlockPicture";
import { lookOfVersion } from "../blockPictures";
import { useBlocks } from "../useBlocks";

import { Scenes } from "./Scenes";
import { Found } from "./Things";

import styles from "../PixelBrowser.module.css";

interface IListed {
	name: string;
	block: string;
	version: string;
	label: string;
	words: string;
	versionCount: number;
	/** It's drawn from a model with depth, not straight as pixels. */
	is3d: boolean;
}

interface IListedGroup {
	id: string;
	name: string;
	blocks: IListed[];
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
				...(one.versionCount > 1 ? [`${one.versionCount} looks`] : []),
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
			{one.is3d || one.versionCount > 1 ? (
				<Tooltip
					label={`${one.label}${one.is3d ? ", 3D" : ""}`}
					about={[
						...(one.versionCount > 1
							? [
									`Comes in ${one.versionCount} looks. Pick it, and choose one under Look in the panel at the right.`,
								]
							: []),
						...(one.is3d ? [ABOUT_3D] : []),
					].join(" ")}
				>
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

const MOST_FOUND = 90;

export const Blocks = ({ query, pixels }: { query: string; pixels: TPixels }) => {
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
