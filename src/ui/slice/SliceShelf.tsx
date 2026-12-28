import { memo, type RefObject, useEffect, useLayoutEffect, useRef } from "react";

import type { TSlice, TSlicePiece } from "#/doc/slice/slice";
import {
	colorSetIn,
	colorsOfSlice,
	groundOf,
	isFor,
	matchedPiece,
	pieceIn,
	withPiece,
	withWorld,
	worldIn,
} from "#/editor/slice/slices";
import { type ISliceWorld, SLICE_WORLDS } from "#/editor/slice/sliceWorlds";
import { dropThumbs, useThumb } from "#/render/slice/sliceDraw";

import { PictureTile, useArrows } from "../kit";
import { useIsNear } from "../shell/useIsNear";

import styles from "./SliceShelf.module.css";

/** A tile's picture, in pixels: twice as large as it's shown. */
const TILE = { width: 128, height: 88 };

/** How much of a pattern a tile shows: its subject and a little round it, or some of one that's alike all over. */
const partOf = (world: ISliceWorld | null, width: number, height: number) => {
	const { at, reach } = world?.subject ?? { at: [0.5, 0.5], reach: 0.34 / (world?.scale ?? 1) };
	const tall = Math.min(reach * 2.5, 1) * height;
	const wide = Math.min((tall * TILE.width) / TILE.height, width);
	const high = (wide * TILE.height) / TILE.width;

	return {
		x: Math.min(Math.max(at[0] * width - wide / 2, 0), width - wide),
		y: Math.min(Math.max(at[1] * height - high / 2, 0), height - high),
		wide,
		high,
	};
};

interface IPieceTileProps {
	name: string;
	piece: Omit<TSlicePiece, "id">;
	isPicked: boolean;
	/** The one Tab stops at. */
	isStop?: boolean;
	onPick: () => void;
	/** What the tile is scrolled along with, or none where it's always in view. */
	scroller?: RefObject<HTMLElement | null>;
}

/** A pattern as cloth on the shelf: what makes it itself, in the picture's colors. */
export const PieceTile = ({
	name,
	piece,
	isPicked,
	isStop = true,
	onPick,
	scroller,
}: IPieceTileProps) => {
	const tile = useRef<HTMLButtonElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const isNear = useIsNear(tile, scroller);
	const picture = useThumb(piece, isNear);
	useLayoutEffect(() => {
		const context = canvas.current?.getContext("2d");

		// Those that are waited for keep the picture they had.
		if (!context || (piece.pattern && !picture)) {
			return;
		}

		context.fillStyle = piece.color;
		context.fillRect(0, 0, TILE.width, TILE.height);

		if (picture && picture.width > 0) {
			const part = partOf(worldIn(piece.pattern), picture.width, picture.height);
			context.imageSmoothingQuality = "high";
			context.drawImage(
				picture,
				part.x,
				part.y,
				part.wide,
				part.high,
				0,
				0,
				TILE.width,
				TILE.height,
			);
		}
	}, [picture, piece, isNear]);
	// The one in hand is on the shelf where it can be seen.
	useEffect(() => {
		if (isPicked) {
			tile.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
		}
	}, [isPicked]);

	return (
		<PictureTile
			ref={tile}
			name={name}
			hidesName
			isPicked={isPicked}
			tabIndex={isStop ? undefined : -1}
			onPick={onPick}
		>
			<span className={styles.picture}>
				{/* Every canvas on the page is looked at again for each frame of a cut that's drawn. */}
				{isNear && <canvas ref={canvas} width={TILE.width} height={TILE.height} />}
			</span>
		</PictureTile>
	);
};

interface ISliceShelfProps {
	slice: TSlice;
	/** The piece whose pattern is picked here, or null where it's what the next cut opens. */
	piece: TSlicePiece | null;
	chosen: ISliceWorld | null;
	onChoose: (world: ISliceWorld | null) => void;
	/** Given what's to change, as the picture may be another by the time these tiles know of it. */
	onChange: (change: (now: TSlice) => TSlice) => void;
}

/** Every pattern there is, in the picture's colors: for the piece that's picked, or for the next cut. */
const Shelf = ({ slice, piece, chosen, onChoose, onChange }: ISliceShelfProps) => {
	const shelf = useRef<HTMLDivElement>(null);
	/** The piece as it is now, with a pattern of the shelf's. */
	const change = (inIt: (now: TSlice, piece: TSlicePiece) => TSlicePiece) =>
		onChange((now) => {
			const there = now.pieces.find(({ id }) => id === piece?.id);

			return there ? withPiece(now, inIt(now, there)) : now;
		});
	const colors = colorSetIn(slice)?.id ?? colorsOfSlice(slice).join();
	const colorsBefore = useRef(colors);

	if (colorsBefore.current !== colors) {
		colorsBefore.current = colors;
		dropThumbs();
	}

	const worlds = SLICE_WORLDS.filter((one) => isFor(one, slice));
	const now = piece ? worldIn(piece.pattern) : chosen;
	const matched = piece && matchedPiece(slice, piece);
	const isMatched =
		!!matched && JSON.stringify(matched.pattern) === JSON.stringify(piece?.pattern ?? null);
	const isPlain = !!piece && !piece.pattern;
	const stopsAt = worlds.includes(now as ISliceWorld) ? now : worlds[0];
	useArrows(shelf, {
		name: "Along the shelf",
		onMove: (dx, dy) => {
			const tiles = [...(shelf.current?.querySelectorAll("button") ?? [])];
			const at = tiles.indexOf(document.activeElement as HTMLButtonElement);
			tiles[Math.min(Math.max(at + dx + dy, 0), tiles.length - 1)]?.focus();
		},
	});

	return (
		// biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields
		<div
			ref={shelf}
			className={styles.shelf}
			role="group"
			aria-label={piece ? "Pattern of this piece" : "Pattern the next cut opens"}
			// A mouse's wheel goes down only, and the shelf goes along.
			onWheel={({ deltaX, deltaY }) => {
				if (shelf.current && Math.abs(deltaY) > Math.abs(deltaX)) {
					shelf.current.scrollLeft += deltaY;
				}
			}}
		>
			{piece && (
				<PieceTile
					scroller={shelf}
					name="Plain color"
					piece={withWorld(slice, piece, null)}
					isPicked={isPlain}
					isStop={isPlain}
					onPick={() => change((now, there) => withWorld(now, there, null))}
				/>
			)}

			{matched && (
				<PieceTile
					scroller={shelf}
					name="Goes on from the piece beside it"
					piece={matched}
					isPicked={isMatched}
					isStop={false}
					onPick={() => change(() => matched)}
				/>
			)}

			{worlds.map((world) => (
				<PieceTile
					key={world.id}
					scroller={shelf}
					name={world.name}
					piece={pieceIn(slice, world, piece ? groundOf(piece) : "dark")}
					isPicked={world === now && !isMatched}
					isStop={world === stopsAt && !isPlain}
					onPick={() => {
						if (piece) {
							change((now, there) => withWorld(now, there, world));
						} else {
							onChoose(world === chosen ? null : world);
						}
					}}
				/>
			))}
		</div>
	);
};

/** Many tiles, so not while a cut is drawn: only when what they show changes. */
export const SliceShelf = memo(Shelf);
