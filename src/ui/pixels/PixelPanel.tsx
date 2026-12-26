import { useRef, useState } from "react";

import { hexOf } from "#/doc/pixels/draw";
import { MATERIALS, PIXEL_PALETTES, SHADES } from "#/doc/pixels/ramps";
import { colorIdsOf, paletteOf, type TPixels, tableOf } from "#/doc/pixels/schema";
import { leastPixelSize } from "#/doc/pixels/shape";
import { TEXTURE_GROUPS, textureOf } from "#/doc/pixels/textureList";
import {
	LIGHTS_ID,
	pickColor,
	pickTexture,
	textureInUse,
	usePixelOptions,
} from "#/editor/pixels/options";
import {
	layerInHand,
	makeColor,
	newPixelSizeOf,
	pickPalette,
	pixelSizeOf,
	SQUARE_SIDES,
	setNewPictureSize,
	type TPixelShape,
} from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store";

import {
	Button,
	ColorField,
	ColorSwatch,
	Hint,
	NumberField,
	PictureTile,
	Section,
	SelectField,
	useArrows,
} from "../kit";
import { Subheader } from "../Subheader";

import { BlockPanel, useBlocksShown } from "./BlockPanel";
import { nameOfMaterial } from "./colorNames";
import { Lights } from "./Lights";
import { PixelLayerSettings } from "./PictureLayers";
import { Sample } from "./Sample";
import { pictureOfPalette, pictureOfTexture } from "./samples";
import { usePicture } from "./usePicture";

import styles from "./Pixels.module.css";

/** Every color there is, a row each from dark to light. */
const Colors = ({ pixels }: { pixels: TPixels }) => {
	const { of, shade, ownColor } = usePixelOptions();
	const texture = usePixelOptions(textureInUse);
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
	const texture = usePixelOptions(textureInUse);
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
						onPick={() => pickTexture(id)}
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

/** How large the picture will be that the first stroke starts. */
const NewPictureSize = () => {
	const doc = useEditor((s) => s.doc);
	const { squareSide, pixelSize, set } = usePixelOptions();
	return (
		<>
			<SelectField
				label="Picture size"
				hint="For the picture your first stroke starts. It can be resized later."
				value={String(squareSide ?? 0)}
				options={[
					{ value: "0", label: "Whole artboard" },
					...SQUARE_SIDES.map((side) => ({
						value: String(side),
						label: `${side} × ${side} pixels`,
					})),
				]}
				onChange={(side) => setNewPictureSize(Number(side) || null)}
			/>

			{squareSide === null && (
				<NumberField
					label="Pixel size"
					hint="How large each pixel is on the artboard."
					value={newPixelSizeOf(doc, pixelSize)}
					min={leastPixelSize(doc.width, doc.height)}
					max={128}
					suffix="px"
					onChange={(size) => set({ pixelSize: Math.round(size) })}
				/>
			)}
		</>
	);
};

/** The inspector while the pixel tools are at hand: what they draw with, and the picture's own settings. */
export const PixelPanel = () => {
	const { shape, pixels } = usePicture();
	const texture = usePixelOptions(textureInUse);
	const layerId = usePixelOptions((s) => s.layerId);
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
			title="Light in the picture"
			id={areLightsInHand ? "pixels.lightInHand" : "pixels.light"}
			keywords="sun lamp daylight night"
			defaultOpen={areLightsInHand}
		>
			{shape && !isLocked ? <Lights shape={shape} /> : <Hint>For a picture that's drawn on.</Hint>}
		</Section>
	);
	const size = (
		<div className={styles.line}>
			{shape ? <PixelSizeLine shape={shape} /> : <NewPictureSize />}
		</div>
	);
	const areBlocksShown = blocks !== null && !areLightsInHand;
	return (
		<>
			{!areBlocksShown && size}

			{areLightsInHand && lights}

			{areBlocksShown ? (
				<>
					<BlockPanel />

					<Subheader kind="Whole picture" title={shape?.name ?? "New picture"} />

					{size}
				</>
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
				title="Layer"
				id="pixels.layers"
				defaultOpen={false}
				summary={shape ? layerInHand(shape.pixels, layerId)?.name : undefined}
			>
				{shape ? <PixelLayerSettings shape={shape} /> : <Hint>For a picture that's drawn on.</Hint>}
			</Section>
		</>
	);
};
