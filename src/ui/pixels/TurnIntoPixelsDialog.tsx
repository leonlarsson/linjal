import { useEffect, useRef, useState } from "react";

import { PIXEL_PALETTES } from "#/doc/pixels/ramps";
import { leastPixelSize } from "#/doc/pixels/shape";
import type { TShape } from "#/doc/schema/shape";
import { notify } from "#/editor/asking/toasts";
import { newPixelSizeOf } from "#/editor/pixels/pictures";
import { NO_SELECTION, useEditor } from "#/editor/store/store";
import {
	frameCountOf,
	type IPixelsFrom,
	MOST_FRAMES,
	movesAtAll,
	pixelsAt,
	pixelsThrough,
} from "#/render/pictures/turnIntoPixels";

import { Dialog, Hint, NumberField, SegmentedField, SelectField } from "../kit";

/** What stands for the drawing's own colors in the list of palettes. */
const OWN = "own";

const TurnForm = ({ onClose }: { onClose: () => void }) => {
	const doc = useEditor((s) => s.doc);
	const time = useEditor((s) => s.time);
	const commit = useEditor((s) => s.commit);
	const select = useEditor((s) => s.select);
	const setPreview = useEditor((s) => s.setPreview);
	const setPlaying = useEditor((s) => s.setPlaying);
	const [shapeIds] = useState(() => {
		const picked = useEditor.getState().selection.shapeIds;

		return picked.length > 0 ? picked : null;
	});
	const [pixelSize, setPixelSize] = useState(() => newPixelSizeOf(doc, null));
	const [paletteId, setPaletteId] = useState<string>(OWN);
	const [colorCount, setColorCount] = useState(32);
	const [dither, setDither] = useState(0.5);
	const canMove = movesAtAll(doc);
	const [isAnimated, setIsAnimated] = useState(canMove);
	const [framesPerSecond, setFramesPerSecond] = useState(8);
	const [done, setDone] = useState<number | null>(null);
	const isOpen = useRef(true);

	const options: IPixelsFrom = {
		shapeIds,
		pixelSize,
		paletteId: paletteId === OWN ? null : paletteId,
		colorCount,
		dither,
		framesPerSecond: isAnimated ? framesPerSecond : null,
	};
	const isBusy = done !== null;
	const count = frameCountOf(options, doc);

	useEffect(() => {
		isOpen.current = true;
		setPlaying(false);

		return () => {
			isOpen.current = false;
		};
	}, [setPlaying]);

	/** The document's shapes with the picture in place of what it was made from, which stays, hidden, under it. */
	const withPicture = (shapes: readonly TShape[], picture: TShape) => {
		const from = shapeIds && new Set(shapeIds);
		const above = from ? shapes.map(({ id }) => from.has(id)).lastIndexOf(true) + 1 : shapes.length;
		const hidden = shapes.map((shape) =>
			!from || from.has(shape.id) ? { ...shape, isHidden: true } : shape,
		);

		return [...hidden.slice(0, above), picture, ...hidden.slice(above)];
	};

	// The moment at the playhead, as it would be, in place of the drawing.
	useEffect(() => {
		const picture = pixelsAt(
			doc,
			{
				shapeIds,
				pixelSize,
				paletteId: paletteId === OWN ? null : paletteId,
				colorCount,
				dither,
				framesPerSecond: null,
			},
			time,
		);
		setPreview(
			picture && {
				apply: ({ shapes, groups }) => ({ shapes: withPicture(shapes, picture), groups }),
				shapeCount: 1,
			},
		);

		return () => setPreview(null);
	}, [doc, time, shapeIds, pixelSize, paletteId, colorCount, dither, setPreview]);

	const turn = async () => {
		setDone(0);
		const picture = await pixelsThrough(doc, options, time, (made) => {
			setDone(made);

			return isOpen.current;
		});

		if (!isOpen.current) {
			return;
		}

		if (picture) {
			commit((next) => {
				next.shapes = withPicture(doc.shapes, picture);
			});
			select({ ...NO_SELECTION, shapeIds: [picture.id] });
			notify("Turned into pixels", "What it was made from is hidden under it in the layers.");
		}

		onClose();
	};

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			title="Turn into pixels"
			description={
				shapeIds
					? "Draws what's selected again as a pixel picture you can paint on."
					: "Draws all of it again as a pixel picture you can paint on."
			}
			showsArtwork
			closeLabel="Cancel"
			confirm={{
				label: isBusy ? `Frame ${done} of ${count}` : "Turn into pixels",
				disabled: isBusy,
				keepOpen: true,
				onConfirm: () => void turn(),
			}}
		>
			<NumberField
				label="Pixel size"
				hint="How large each pixel is on the artboard."
				value={pixelSize}
				min={leastPixelSize(doc.width, doc.height)}
				max={64}
				step={1}
				suffix="px"
				disabled={isBusy}
				onChange={(value) => setPixelSize(Math.round(value))}
			/>

			<SelectField
				label="Palette"
				hint="The drawing's own colors keep its look. With one of the palettes it goes with blocks and textures, and changes with the palette and the daylight."
				value={paletteId}
				options={[
					{ value: OWN, label: "Its own colors" },
					...PIXEL_PALETTES.map(({ id, name }) => ({ value: id, label: name })),
				]}
				disabled={isBusy}
				onChange={setPaletteId}
			/>

			<NumberField
				label="Colors"
				hint={
					paletteId === OWN
						? "How many of its own colors it keeps."
						: "A palette has its own number."
				}
				value={colorCount}
				min={2}
				max={128}
				step={1}
				disabled={isBusy || paletteId !== OWN}
				onChange={(value) => setColorCount(Math.round(value))}
			/>

			<NumberField
				label="Dither"
				hint="Dots of two colors where the drawing's color lies between them."
				value={Math.round(dither * 100)}
				min={0}
				max={100}
				step={5}
				suffix="%"
				disabled={isBusy}
				onChange={(value) => setDither(value / 100)}
			/>

			<SegmentedField
				label="Motion"
				value={isAnimated ? "loop" : "still"}
				options={[
					{ value: "still", label: "Still", about: "The moment at the playhead." },
					{
						value: "loop",
						label: "Whole loop",
						about: "A frame for every step of the loop.",
						disabled: !canMove,
						disabledReason: "Nothing in it moves.",
					},
				]}
				disabled={isBusy}
				onChange={(value) => setIsAnimated(value === "loop")}
			/>

			<NumberField
				label="Frames"
				hint="How many pictures a second. Few of them look the most drawn by hand."
				value={framesPerSecond}
				min={1}
				max={30}
				step={1}
				suffix="a second"
				disabled={isBusy || !isAnimated}
				onChange={(value) => setFramesPerSecond(Math.round(value))}
			/>

			{isAnimated && count === MOST_FRAMES && (
				<Hint>{`A picture has at most ${MOST_FRAMES} frames, so they're spread over the loop.`}</Hint>
			)}
		</Dialog>
	);
};

/** Object → Turn into pixels: any drawing as pixel art, moving or still. */
export const TurnIntoPixelsDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "turnIntoPixels");
	const setDialog = useEditor((s) => s.setDialog);

	return isOpen ? <TurnForm onClose={() => setDialog(null)} /> : null;
};
