import { useRef, useState } from "react";

import { hexOf } from "#/doc/pixels/draw";
import { MATERIALS, PIXEL_PALETTES, SHADES } from "#/doc/pixels/ramps";
import {
	colorIdsOf,
	isBlockLayer,
	isPaintLayer,
	paletteOf,
	type TPixelLayer,
	type TPixels,
	tableOf,
} from "#/doc/pixels/schema";
import { TEXTURE_GROUPS, textureOf } from "#/doc/pixels/textureList";
import { LIGHTS_ID, pickColor, usePixelOptions } from "#/editor/pixels/options";
import {
	addLayer,
	changePixels,
	layerInHand,
	makeColor,
	moveLayer,
	pickPalette,
	pixelSizeOf,
	removeLayer,
	type TPixelShape,
} from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store";

import {
	Button,
	ColorField,
	ColorSwatch,
	Hint,
	IconButton,
	PictureTile,
	Section,
	SelectField,
	useArrows,
} from "../kit";

import { BlockPanel, useBlocksShown } from "./BlockPanel";
import { nameOfMaterial } from "./colorNames";
import { Lights } from "./Lights";
import { Sample } from "./Sample";
import { pictureOfPalette, pictureOfTexture } from "./samples";
import { usePicture } from "./usePicture";

import styles from "./Pixels.module.css";

/** Every color there is, a row each from dark to light. */
const Colors = ({ pixels }: { pixels: TPixels }) => {
	const { of, shade, texture, ownColor } = usePixelOptions();
	const grid = useRef<HTMLDivElement>(null);
	const table = tableOf(pixels);
	const ids = colorIdsOf(pixels);
	const palette = paletteOf(pixels);
	// A palette of a few colors is the same for every material: one row says it all.
	const isShared = "ramps" in palette && Array.isArray(palette.ramps);
	const materials = isShared
		? [(MATERIALS as readonly string[]).includes(of) ? of : MATERIALS[0]]
		: [...MATERIALS];
	const isNew = ownColor !== null && !pixels.colors.some(({ id }) => id === ownColor.id);
	const rows = [
		...materials.map((id) => ({ id, name: isShared ? "Palette" : nameOfMaterial(id) })),
		...pixels.colors.map(({ id, name }) => ({ id, name: name || "Own color" })),
		...(isNew ? [{ id: ownColor.id, name: ownColor.name }] : []),
	].map((row) => {
		const place = ids.indexOf(row.id);
		const shades = Array.from({ length: SHADES }, (_, i) =>
			place >= 0 ? hexOf(table, place * SHADES + i) : (ownColor?.shades[i] ?? "#000000"),
		);
		return { ...row, shades };
	});
	const at = rows.findIndex(({ id }) => id === of);
	const inHand = rows[at]?.shades[shade] ?? "#808080";
	useArrows(grid, {
		name: "Pick color",
		onMove: (dx, dy) => {
			const row = rows[Math.min(Math.max(at + dy, 0), rows.length - 1)];
			if (row) {
				pickColor(row.id, Math.min(Math.max(shade + dx, 0), SHADES - 1));
				requestAnimationFrame(() =>
					grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus(),
				);
			}
		},
	});
	return (
		<>
			<div ref={grid} className={styles.colors}>
				{rows.map((row, y) => (
					<div key={row.id} className={styles.ramp}>
						<span className={styles.rampName}>{row.name}</span>

						{row.shades.map((color, i) => {
							const isPicked = texture === null && row.id === of && i === shade;
							return (
								<ColorSwatch
									// biome-ignore lint/suspicious/noArrayIndexKey: a shade is its place in the row.
									key={i}
									color={color}
									size={18}
									label={`${row.name} ${i + 1}, ${color}`}
									isSelected={isPicked}
									tabIndex={(at < 0 ? y === 0 && i === 0 : row.id === of && i === shade) ? 0 : -1}
									onClick={() => pickColor(row.id, i)}
								/>
							);
						})}
					</div>
				))}
			</div>

			<ColorField
				label="Own color"
				value={inHand}
				hint="Exactly the color you pick, with darker and lighter shades made round it. Painting with it adds it to the picture."
				onChange={makeColor}
			/>
		</>
	);
};

const Textures = ({ pixels }: { pixels: TPixels }) => {
	const { texture, set } = usePixelOptions();
	const [shown, setShown] = useState<string>(
		() =>
			TEXTURE_GROUPS.find(({ textures }) => textures.some(({ id }) => id === texture))?.id ??
			TEXTURE_GROUPS[0].id,
	);
	const group = TEXTURE_GROUPS.find(({ id }) => id === shown) ?? TEXTURE_GROUPS[0];
	return (
		<>
			<SelectField
				label="Kind"
				value={shown}
				options={TEXTURE_GROUPS.map(({ id, name }) => ({ value: id as string, label: name }))}
				onChange={setShown}
			/>

			<div className={styles.tiles} data-many="">
				{group.textures.map(({ id, name }) => (
					<PictureTile
						key={id}
						name={name}
						hidesName
						isPicked={id === texture}
						onPick={() => set({ texture: id === texture ? null : id })}
					>
						<Sample url={pictureOfTexture(id, pixels)} />
					</PictureTile>
				))}
			</div>
		</>
	);
};

const Palettes = ({ pixels }: { pixels: TPixels }) => {
	return (
		<div className={styles.tiles}>
			{PIXEL_PALETTES.map(({ id, name }) => (
				<PictureTile
					key={id}
					name={name}
					isPicked={id === pixels.paletteId}
					onPick={() => pickPalette(id)}
				>
					<Sample url={pictureOfPalette({ paletteId: id, palettes: [] })} />
				</PictureTile>
			))}
		</div>
	);
};

const canBeInHand = (layer: TPixelLayer) => isPaintLayer(layer) || isBlockLayer(layer);

const Layers = ({ shape }: { shape: TPixelShape }) => {
	const layerId = usePixelOptions((s) => s.layerId);
	const setOptions = usePixelOptions((s) => s.set);
	const inHand = layerInHand(shape.pixels, layerId);
	const { layers } = shape.pixels;
	return (
		<>
			{layers.map((_, i) => {
				// The front one first, as in the layers list.
				const place = layers.length - 1 - i;
				const layer = layers[place];
				const name = layer.name || "Layer";
				const isInHand = layer.id === inHand?.id;
				return (
					<div key={layer.id} className={styles.layer} data-hidden={layer.isHidden || undefined}>
						<Button
							variant="ghost"
							size="sm"
							block
							isActive={isInHand}
							disabled={!canBeInHand(layer)}
							disabledReason={
								canBeInHand(layer) ? undefined : "Made with a newer version: it's kept as it is"
							}
							onClick={() => setOptions({ layerId: layer.id })}
						>
							{name}
						</Button>

						<IconButton
							icon="arrowUp"
							label={`Move ${name} up`}
							size="sm"
							disabled={i === 0}
							onClick={() => moveLayer(shape, layer.id, 1)}
						/>

						<IconButton
							icon="arrowDown"
							label={`Move ${name} down`}
							size="sm"
							disabled={place === 0}
							onClick={() => moveLayer(shape, layer.id, -1)}
						/>

						<IconButton
							icon={layer.isHidden ? "eyeOff" : "eye"}
							label={layer.isHidden ? `Show ${name}` : `Hide ${name}`}
							size="sm"
							onClick={() =>
								changePixels(shape.id, (draft) => {
									draft.layers[place].isHidden = !layer.isHidden;
								})
							}
						/>

						<IconButton
							icon="trash"
							label={`Delete ${name}`}
							size="sm"
							disabled={layers.length === 1}
							onClick={() => removeLayer(shape, layer.id)}
						/>
					</div>
				);
			})}
		</>
	);
};

const roundedOff = (value: number) => Math.round(value * 100) / 100;

/** How many pixels a picture is, and how large they are on the page. */
export const PixelSizeLine = ({ shape }: { shape: TPixelShape }) => {
	const { width, height } = shape.pixels;
	const [across, down] = pixelSizeOf(shape).map(roundedOff);
	const setDialog = useEditor((s) => s.setDialog);
	return (
		<div className={styles.sizeLine}>
			<Hint>
				{width} × {height} pixels, each {across === down ? across : `${across} × ${down}`} px
			</Hint>

			<Button
				variant="ghost"
				size="sm"
				disabled={shape.isLocked}
				disabledReason={shape.isLocked ? "The picture is locked" : undefined}
				onClick={() => setDialog("pixelSize")}
			>
				Resize…
			</Button>
		</div>
	);
};

/** The inspector while the pixel tools are at hand: what they draw with, and the picture's own settings. */
export const PixelPanel = () => {
	const { shape, pixels } = usePicture();
	const texture = usePixelOptions((s) => s.texture);
	const blocks = useBlocksShown();
	const isPixelTool = useEditor((s) => s.tool === "pixels");
	const areLightsInHand = usePixelOptions((s) => s.toolId === LIGHTS_ID) && isPixelTool;
	const palette = paletteOf(pixels);
	const isLocked = useEditor((s) =>
		s.doc.shapes.some(({ id, isLocked: is }) => id === shape?.id && is),
	);
	// Right under the line at the top, and open, while they're worked on the canvas.
	const lights = (
		<Section
			key={areLightsInHand ? "in hand" : "beside"}
			title="Light"
			id={areLightsInHand ? "pixels.lightInHand" : "pixels.light"}
			keywords="sun lamp daylight night"
			defaultOpen={areLightsInHand}
		>
			{shape && !isLocked ? <Lights shape={shape} /> : <Hint>For a picture that's drawn on.</Hint>}
		</Section>
	);
	return (
		<>
			<div className={styles.line}>
				{shape ? (
					<PixelSizeLine shape={shape} />
				) : (
					<Hint>Draw on the canvas to make a pixel picture across the artboard.</Hint>
				)}
			</div>

			{areLightsInHand && lights}

			{blocks && !areLightsInHand ? (
				<BlockPanel />
			) : (
				<>
					<Section title="Color" id="pixels.color" keywords="swatches shade">
						<Colors pixels={pixels} />
					</Section>

					<Section
						title="Texture"
						id="pixels.texture"
						defaultOpen={false}
						summary={texture ? textureOf(texture)?.name : "None"}
					>
						<Textures pixels={pixels} />
					</Section>

					<Section title="Palette" id="pixels.palette" summary={palette.name} defaultOpen={false}>
						<Palettes pixels={pixels} />
					</Section>
				</>
			)}

			{!areLightsInHand && lights}

			<Section
				title="Picture layers"
				id="pixels.layers"
				defaultOpen={false}
				summary={shape ? String(shape.pixels.layers.length) : undefined}
				action={
					<IconButton
						icon="plus"
						label="Add layer"
						size="sm"
						disabled={!shape || isLocked}
						onClick={() => shape && addLayer(shape)}
					/>
				}
			>
				{shape ? <Layers shape={shape} /> : <Hint>For a picture that's drawn on.</Hint>}
			</Section>
		</>
	);
};
