import { type CSSProperties, type HTMLAttributes, useEffect, useRef } from "react";

import { onBlocks } from "#/doc/pixels/blockLoader";
import { drawPixels } from "#/doc/pixels/draw";
import { frameAt } from "#/doc/pixels/frames";
import { whyNoMerge } from "#/doc/pixels/layerStack";
import { isKnownLayer, kindOf } from "#/doc/pixels/layers";
import {
	isBlockLayer,
	isPaintLayer,
	type TPixelLayer,
	type TPixels,
	type TPlacedBlock,
	tableOf,
} from "#/doc/pixels/schema";
import { dropBlock, pickBlockInList, pickBlocks } from "#/editor/pixels/blocks";
import {
	addLayer,
	dropLayer,
	duplicateLayer,
	mergeLayerDown,
	moveLayer,
	removeLayer,
	setLayer,
} from "#/editor/pixels/layers";
import { unfoldLayer, usePixelOptions } from "#/editor/pixels/options";
import { layerInHand, type TPixelShape } from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store/store";
import { pointAtBlock } from "#/editor/tools/pixelBlocks";
import { pixelCanvasOf } from "#/render/canvas/pixelPictures";

import {
	Hint,
	Icon,
	IconButton,
	InlineText,
	releaseFocusAfterPointerClick,
	SwitchField,
	Tooltip,
} from "../kit";
import { useIsNear } from "../shell/useIsNear";

import rows from "../layers/LayersPanel.module.css";
import styles from "./Pixels.module.css";

/** The room a layer's picture has, and how much finer it's drawn. */
const ROOM = { width: 32, height: 20 };
const FINER = 2;

/** How long a layer has been left as it is before its picture follows, in ms. */
const RESTS_FOR = 120;

const isComing = (layer: TPixelLayer) => kindOf(layer)?.isComing?.(layer) === true;

/** What's on one layer, small. */
const LayerPicture = ({ pixels, layer }: { pixels: TPixels; layer: TPixelLayer }) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const isNear = useIsNear(canvas);
	const frameId = useEditor((s) => frameAt(pixels, s.time, s.doc.animation.duration));
	const isPlaying = useEditor((s) => s.isPlaying);
	const { width, height, paletteId, palettes, colors, lights, daylight } = pixels;
	const fits = Math.min(ROOM.width / width, ROOM.height / height) * FINER;
	const wide = Math.max(Math.round(width * fits), 1);
	const tall = Math.max(Math.round(height * fits), 1);
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");

		if (!ctx || !isNear || isPlaying) {
			return;
		}

		const draw = () => {
			const drawn = drawPixels(pixels, { layerId: layer.id, frameId });
			ctx.clearRect(0, 0, wide, tall);
			ctx.imageSmoothingEnabled = width > wide;
			ctx.imageSmoothingQuality = "high";
			ctx.drawImage(pixelCanvasOf({ ...drawn, table: tableOf(pixels) }), 0, 0, wide, tall);
		};
		// Once a drag rests, and again when blocks it was drawn without are built.
		let isWaiting = isComing(layer);
		let timer = window.setTimeout(draw, RESTS_FOR);
		const stop = onBlocks(() => {
			if (isWaiting) {
				isWaiting = isComing(layer);
				window.clearTimeout(timer);
				timer = window.setTimeout(draw, RESTS_FOR);
			}
		});

		return () => {
			window.clearTimeout(timer);
			stop();
		};
		// Only when this layer, or what gives it its colors, is another: a stroke is on one of them.
	}, [
		layer,
		frameId,
		isNear,
		isPlaying,
		wide,
		tall,
		paletteId,
		palettes,
		colors,
		lights,
		daylight,
	]);

	return (
		<span className={styles.layerPicture}>
			<canvas ref={canvas} width={wide} height={tall} style={{ width: wide / FINER }} />
		</span>
	);
};

interface IPixelLayerRowProps {
	shape: TPixelShape;
	layer: TPixelLayer;
	/** Whether its blocks are listed under it; null when it has none. */
	isOpen: boolean | null;
	/** Others beside it can be opened, so its picture keeps in line with theirs. */
	hasFolds: boolean;
	/** Whether a block on it is picked: that's what's in hand then, and not the whole layer. */
	hasPicked: boolean;
	/** What makes it a row of the list: its place there, for a screen reader. */
	place: HTMLAttributes<HTMLDivElement>;
	style: CSSProperties;
	isRenaming: boolean;
	onRename: (isRenaming: boolean) => void;
	/** Where a dragged row would land: above or below this one. */
	dropSide: "above" | "below" | null;
	onDragOver: (side: "above" | "below" | null) => void;
}

const DRAGGED = "pixel-layer:";

/** One layer of a picture, as a row of the Layers panel: what it is, whether it's locked and shows. */
export const PixelLayerRow = ({
	shape,
	layer,
	isOpen,
	hasFolds,
	hasPicked,
	place,
	style,
	isRenaming,
	onRename,
	dropSide,
	onDragOver,
}: IPixelLayerRowProps) => {
	const { pixels } = shape;
	const isInHand = usePixelOptions((s) => layerInHand(pixels, s.layerId)?.id === layer.id);
	const setOptions = usePixelOptions((s) => s.set);
	// With a tool in hand it's where paint goes, which is marked as that: only what's selected is lit.
	const isDrawnOn = useEditor((s) => s.tool === "pixels") && isInHand;
	const name = layer.name || "Layer";
	const isKnown = isKnownLayer(layer);
	const button = (
		<button
			type="button"
			className={rows.name}
			data-layer-name=""
			aria-pressed={isInHand}
			aria-keyshortcuts="F2"
			disabled={!isKnown}
			onClick={(event) => {
				releaseFocusAfterPointerClick(event);
				setOptions({ layerId: layer.id });
				pickBlocks([]);
			}}
			onDoubleClick={() => onRename(true)}
		>
			{`${name} `}

			{isBlockLayer(layer) ? (
				<span className={rows.words}>
					{`${layer.blocks.length} ${layer.blocks.length === 1 ? "block" : "blocks"}`}
				</span>
			) : (
				isPaintLayer(layer) && <span className={rows.words}>painted</span>
			)}
		</button>
	);

	return (
		<div
			className={rows.row}
			{...place}
			style={style}
			data-layer-row={layer.id}
			data-selected={(isInHand && !hasPicked && !isDrawnOn) || undefined}
			data-hidden={layer.isHidden || undefined}
			data-drop={dropSide ?? undefined}
			draggable={!isRenaming}
			onDragStart={(event) => {
				event.dataTransfer.setData("text/plain", `${DRAGGED}${layer.id}`);
				event.dataTransfer.effectAllowed = "move";
			}}
			onDragOver={(event) => {
				event.preventDefault();
				const box = event.currentTarget.getBoundingClientRect();
				onDragOver(event.clientY < box.top + box.height / 2 ? "above" : "below");
			}}
			onDragLeave={() => onDragOver(null)}
			onDrop={(event) => {
				event.preventDefault();
				const data = event.dataTransfer.getData("text/plain");
				onDragOver(null);

				if (data.startsWith(DRAGGED) && dropSide) {
					dropLayer(shape, data.slice(DRAGGED.length), { besideId: layer.id, side: dropSide });
				}
			}}
		>
			{isOpen === null ? (
				hasFolds && <span className={rows.foldRoom} />
			) : (
				<button
					type="button"
					className={rows.fold}
					aria-label={isOpen ? `Collapse ${name}` : `Expand ${name}`}
					aria-expanded={isOpen}
					onClick={(event) => {
						releaseFocusAfterPointerClick(event);
						unfoldLayer(layer.id, !isOpen);
					}}
				>
					<Icon name={isOpen ? "chevronDown" : "chevronRight"} size={12} />
				</button>
			)}

			<LayerPicture pixels={pixels} layer={layer} />

			{isRenaming && isKnown ? (
				<InlineText
					label={`Name of ${name}`}
					value={name}
					startsFocused
					onChange={(value) => setLayer(shape, layer.id, { name: value.slice(0, 80) })}
					onDone={() => onRename(false)}
				/>
			) : isKnown ? (
				button
			) : (
				<Tooltip label="Made with a newer version: it's kept as it is">{button}</Tooltip>
			)}

			{isDrawnOn && (
				<Tooltip
					label="What you draw goes on this layer"
					about={
						isBlockLayer(layer)
							? "Where a block can't be painted on, it goes on a layer just above."
							: undefined
					}
				>
					<span className={rows.drawnOn}>Drawing here</span>
				</Tooltip>
			)}

			<span className={rows.switches} data-set={layer.isLocked || layer.isHidden || undefined}>
				<IconButton
					size="sm"
					icon={layer.isLocked ? "lock" : "unlock"}
					label={layer.isLocked ? `Unlock ${name}` : `Lock ${name}`}
					isBare
					isActive={layer.isLocked}
					isSaidByLabel
					onClick={() => setLayer(shape, layer.id, { isLocked: !layer.isLocked })}
				/>

				<IconButton
					size="sm"
					icon={layer.isHidden ? "eyeOff" : "eye"}
					label={layer.isHidden ? `Show ${name}` : `Hide ${name}`}
					isBare
					isActive={layer.isHidden}
					isSaidByLabel
					onClick={() => setLayer(shape, layer.id, { isHidden: !layer.isHidden })}
				/>
			</span>
		</div>
	);
};

const DRAGGED_BLOCK = "pixel-block:";

interface IBlockRowProps extends Pick<IPixelLayerRowProps, "shape" | "layer" | "place" | "style"> {
	placed: TPlacedBlock;
	name: string;
	isPicked: boolean;
	dropSide: IPixelLayerRowProps["dropSide"];
	onDragOver: IPixelLayerRowProps["onDragOver"];
}

/** A block on a layer, as a row under it: a click picks it on the canvas, a drag puts it before others. */
export const BlockRow = ({
	shape,
	layer,
	placed,
	name,
	place,
	style,
	isPicked,
	dropSide,
	onDragOver,
}: IBlockRowProps) => {
	const whyNot = layer.isHidden
		? "Its layer is hidden"
		: layer.isLocked
			? "Its layer is locked"
			: null;
	const button = (
		<button
			type="button"
			className={rows.name}
			data-layer-name=""
			aria-pressed={isPicked}
			aria-disabled={whyNot !== null || undefined}
			onClick={(event) => {
				releaseFocusAfterPointerClick(event);

				if (whyNot === null) {
					pickBlockInList(
						shape,
						{ layerId: layer.id, blockId: placed.id },
						event.shiftKey || event.ctrlKey || event.metaKey,
					);
				}
			}}
		>
			{name}
		</button>
	);

	return (
		<div
			className={rows.row}
			{...place}
			style={style}
			data-layer-row={placed.id}
			data-selected={isPicked || undefined}
			data-hidden={layer.isHidden || undefined}
			data-drop={dropSide ?? undefined}
			onPointerEnter={() => pointAtBlock(shape, whyNot === null ? placed : null)}
			onPointerLeave={() => pointAtBlock(shape, null)}
			draggable={whyNot === null}
			onDragStart={(event) => {
				event.dataTransfer.setData("text/plain", `${DRAGGED_BLOCK}${placed.id}`);
				event.dataTransfer.effectAllowed = "move";
			}}
			onDragOver={(event) => {
				event.preventDefault();
				const box = event.currentTarget.getBoundingClientRect();
				onDragOver(event.clientY < box.top + box.height / 2 ? "above" : "below");
			}}
			onDragLeave={() => onDragOver(null)}
			onDrop={(event) => {
				event.preventDefault();
				const data = event.dataTransfer.getData("text/plain");
				onDragOver(null);

				if (data.startsWith(DRAGGED_BLOCK) && dropSide && whyNot === null) {
					dropBlock(shape, data.slice(DRAGGED_BLOCK.length), {
						besideId: placed.id,
						side: dropSide,
					});
				}
			}}
		>
			{whyNot ? <Tooltip label={whyNot}>{button}</Tooltip> : button}
		</div>
	);
};

/** The Layers panel's buttons while a picture is in hand: they work on the layer in hand. */
export const PixelLayerActions = ({ shape }: { shape: TPixelShape }) => {
	const layerId = usePixelOptions((s) => s.layerId);
	const layer = layerInHand(shape.pixels, layerId);
	const { layers } = shape.pixels;
	const at = layer ? layers.indexOf(layer) : -1;
	const whyNot = layer ? whyNoMerge(shape.pixels, layer) : "No layer is picked";
	const whyNoDelete =
		layers.length === 1 ? "A picture has at least one" : layer?.isLocked ? "Unlock it first" : null;

	return (
		<>
			<IconButton
				icon="plus"
				label="Add layer"
				size="sm"
				disabled={shape.isLocked}
				onClick={() => addLayer(shape)}
			/>

			<IconButton
				icon="arrowUp"
				label="Move layer up"
				size="sm"
				disabled={!layer || at === layers.length - 1}
				onClick={() => layer && moveLayer(shape, layer.id, 1)}
			/>

			<IconButton
				icon="arrowDown"
				label="Move layer down"
				size="sm"
				disabled={at <= 0}
				onClick={() => layer && moveLayer(shape, layer.id, -1)}
			/>

			<IconButton
				icon="copy"
				label="Duplicate layer"
				size="sm"
				disabled={!layer}
				onClick={() => layer && duplicateLayer(shape, layer)}
			/>

			<IconButton
				icon="merge"
				label="Merge down"
				about={whyNot ?? "Paints it into the layer below"}
				size="sm"
				disabled={whyNot !== null}
				onClick={() => layer && mergeLayerDown(shape, layer)}
			/>

			<IconButton
				icon="trash"
				label="Delete layer"
				about={whyNoDelete ?? undefined}
				size="sm"
				disabled={!layer || whyNoDelete !== null}
				onClick={() => layer && removeLayer(shape, layer.id)}
			/>
		</>
	);
};

/** How the layer in hand is painted on and shown. */
export const PixelLayerSettings = ({ shape }: { shape: TPixelShape }) => {
	const layerId = usePixelOptions((s) => s.layerId);
	const layer = layerInHand(shape.pixels, layerId);

	if (!layer) {
		return <Hint>For the layer that's picked in Layers.</Hint>;
	}

	const at = shape.pixels.layers.indexOf(layer);

	return (
		<>
			<SwitchField
				label="Lock empty"
				checked={isPaintLayer(layer) && layer.keepsEmpty}
				disabled={!isPaintLayer(layer)}
				hint={
					isPaintLayer(layer)
						? "Empty pixels stay empty, so you can shade what's painted without going outside it."
						: "Only a painted layer has empty pixels to lock."
				}
				onChange={(keepsEmpty) => setLayer(shape, layer.id, { keepsEmpty })}
			/>

			<SwitchField
				label="Clip to below"
				checked={layer.clipsToBelow}
				disabled={at === 0}
				hint={
					at === 0
						? "There's no layer below it."
						: "Shows only where the layer below has something, which stays as it is."
				}
				onChange={(clipsToBelow) => setLayer(shape, layer.id, { clipsToBelow })}
			/>
		</>
	);
};
