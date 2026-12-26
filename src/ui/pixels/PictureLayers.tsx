import { useEffect, useRef, useState } from "react";

import { drawPixels } from "#/doc/pixels/draw";
import { frameAt } from "#/doc/pixels/frames";
import { baseOf, whyNoMerge } from "#/doc/pixels/layerStack";
import { isKnownLayer } from "#/doc/pixels/layers";
import { isPaintLayer, type TPixelLayer, type TPixels, tableOf } from "#/doc/pixels/schema";
import {
	duplicateLayer,
	mergeLayerDown,
	moveLayer,
	removeLayer,
	setLayer,
} from "#/editor/pixels/layers";
import { usePixelOptions } from "#/editor/pixels/options";
import { layerInHand, type TPixelShape } from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store";
import { pixelCanvasOf } from "#/render/drawCanvas";

import { Button, IconButton, InlineText, SwitchField } from "../kit";
import { useIsNear } from "../useIsNear";

import styles from "./Pixels.module.css";

/** The room a layer's picture has, and how much finer it's drawn. */
const ROOM = { width: 32, height: 22 };
const FINER = 2;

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
		const drawn = drawPixels(pixels, { layerId: layer.id, frameId });
		ctx.clearRect(0, 0, wide, tall);
		ctx.imageSmoothingEnabled = width > wide;
		ctx.imageSmoothingQuality = "high";
		ctx.drawImage(pixelCanvasOf({ ...drawn, table: tableOf(pixels) }), 0, 0, wide, tall);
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

interface ILayerRowProps {
	shape: TPixelShape;
	layer: TPixelLayer;
	isRenaming: boolean;
	setRenaming: (isRenaming: boolean) => void;
}

/** One layer: what it is, whether it's locked and whether it shows. */
const LayerRow = ({ shape, layer, isRenaming, setRenaming }: ILayerRowProps) => {
	const { pixels } = shape;
	const isInHand = usePixelOptions((s) => layerInHand(pixels, s.layerId)?.id === layer.id);
	const setOptions = usePixelOptions((s) => s.set);
	const name = layer.name || "Layer";
	const isKnown = isKnownLayer(layer);
	return (
		<div
			className={styles.layer}
			data-hidden={layer.isHidden || undefined}
			data-clipped={baseOf(pixels.layers, layer) !== null || undefined}
		>
			<LayerPicture pixels={pixels} layer={layer} />

			{isRenaming ? (
				<InlineText
					label={`Name of ${name}`}
					value={name}
					startsFocused
					onChange={(value) => setLayer(shape, layer.id, { name: value.slice(0, 80) })}
					onDone={() => setRenaming(false)}
				/>
			) : (
				<span className={styles.layerName} onDoubleClick={() => isKnown && setRenaming(true)}>
					<Button
						variant="ghost"
						size="sm"
						block
						isActive={isInHand}
						disabled={!isKnown}
						disabledReason={isKnown ? undefined : "Made with a newer version: it's kept as it is"}
						onClick={() => setOptions({ layerId: layer.id })}
					>
						{name}
					</Button>
				</span>
			)}

			<IconButton
				icon={layer.isLocked ? "lock" : "unlock"}
				label={layer.isLocked ? `Unlock ${name}` : `Lock ${name}`}
				isSaidByLabel
				isActive={layer.isLocked}
				isBare
				size="sm"
				onClick={() => setLayer(shape, layer.id, { isLocked: !layer.isLocked })}
			/>

			<IconButton
				icon={layer.isHidden ? "eyeOff" : "eye"}
				label={layer.isHidden ? `Show ${name}` : `Hide ${name}`}
				size="sm"
				onClick={() => setLayer(shape, layer.id, { isHidden: !layer.isHidden })}
			/>
		</div>
	);
};

interface ILayerInHandProps {
	shape: TPixelShape;
	layer: TPixelLayer;
	onRename: () => void;
}

/** What can be done with the layer in hand. */
const LayerInHand = ({ shape, layer, onRename }: ILayerInHandProps) => {
	const { layers } = shape.pixels;
	const at = layers.indexOf(layer);
	const whyNot = whyNoMerge(shape.pixels, layer);
	const whyNoDelete =
		layers.length === 1 ? "A picture has at least one" : layer.isLocked ? "Unlock it first" : null;
	return (
		<>
			<div className={styles.layerActions}>
				<IconButton
					icon="arrowUp"
					label="Move layer up"
					size="sm"
					disabled={at === layers.length - 1}
					onClick={() => moveLayer(shape, layer.id, 1)}
				/>

				<IconButton
					icon="arrowDown"
					label="Move layer down"
					size="sm"
					disabled={at === 0}
					onClick={() => moveLayer(shape, layer.id, -1)}
				/>

				<IconButton icon="pencil" label="Rename layer" size="sm" onClick={onRename} />

				<IconButton
					icon="copy"
					label="Duplicate layer"
					size="sm"
					onClick={() => duplicateLayer(shape, layer)}
				/>

				<IconButton
					icon="merge"
					label="Merge down"
					about={whyNot ?? "Paints it into the layer below"}
					size="sm"
					disabled={whyNot !== null}
					onClick={() => mergeLayerDown(shape, layer)}
				/>

				<IconButton
					icon="trash"
					label="Delete layer"
					about={whyNoDelete ?? undefined}
					size="sm"
					disabled={whyNoDelete !== null}
					onClick={() => removeLayer(shape, layer.id)}
				/>
			</div>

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

/** A picture's own layers, the front one first, and what can be done with the one in hand. */
export const PictureLayers = ({ shape }: { shape: TPixelShape }) => {
	const layerId = usePixelOptions((s) => s.layerId);
	const [renamedId, setRenamedId] = useState<string | null>(null);
	const { layers } = shape.pixels;
	const inHand = layerInHand(shape.pixels, layerId);
	return (
		<>
			<div className={styles.layers}>
				{[...layers].reverse().map((layer) => (
					<LayerRow
						key={layer.id}
						shape={shape}
						layer={layer}
						isRenaming={layer.id === renamedId}
						setRenaming={(isRenaming) => setRenamedId(isRenaming ? layer.id : null)}
					/>
				))}
			</div>

			{inHand && (
				<LayerInHand shape={shape} layer={inHand} onRename={() => setRenamedId(inHand.id)} />
			)}
		</>
	);
};
