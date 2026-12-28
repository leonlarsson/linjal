import { useEffect, useMemo, useState } from "react";

import type { TAnchor } from "#/doc/artboard";
import {
	fillsArtboard,
	type IPixelRoom,
	roomOfDrawing,
	shapeWithRoom,
	shapeWithScale,
} from "#/doc/pixels/picture/resize";
import { MOST_PIXELS_ACROSS } from "#/doc/pixels/schema";
import { frameInHand, pictureInHand, type TPixelShape } from "#/editor/pixels/pictures";
import { putResized } from "#/editor/pixels/resize";
import { useEditor } from "#/editor/store/store";

import { AnchorField, Button, Dialog, Field, Hint, SegmentedField, VectorField } from "../kit";

import styles from "./Pixels.module.css";

type TWay = "room" | "scale";

const SizeForm = ({ shape, onClose }: { shape: TPixelShape; onClose: () => void }) => {
	const setPreview = useEditor((s) => s.setPreview);
	const page = useEditor((s) => s.doc);
	const { width: hadWidth, height: hadHeight } = shape.pixels;
	const [way, setWay] = useState<TWay>("room");
	const [size, setSize] = useState<[number, number]>([hadWidth, hadHeight]);
	const [anchor, setAnchor] = useState<TAnchor>([0.5, 0.5]);
	const [isLinked, setIsLinked] = useState(true);
	// Fitted to what's drawn, the room has a place of its own, until the size or the anchor is changed.
	const [fitted, setFitted] = useState<IPixelRoom | null>(null);
	const ofDrawing = useMemo(() => roomOfDrawing(shape.pixels), [shape]);
	const [width, height] = size;

	const resized = useMemo(
		() => (onlyFrameId?: string) =>
			way === "scale"
				? shapeWithScale(shape, { width, height }, onlyFrameId)
				: shapeWithRoom(
						shape,
						fitted ?? {
							width,
							height,
							left: Math.round((width - hadWidth) * anchor[0]),
							top: Math.round((height - hadHeight) * anchor[1]),
						},
						onlyFrameId,
					),
		[way, shape, width, height, hadWidth, hadHeight, anchor, fitted],
	);

	useEffect(() => {
		const shown = resized(frameInHand(shape.pixels));
		setPreview({
			apply: ({ shapes, groups }) => ({
				groups,
				shapes: shapes.map((one) => (one.id === shape.id ? shown : one)),
			}),
			shapeCount: 1,
		});

		return () => setPreview(null);
	}, [resized, shape, setPreview]);

	const isSame = width === hadWidth && height === hadHeight && fitted === null;
	const by = width / hadWidth;
	const isUneven = way === "scale" && (by < 1 ? 1 / by : by) % 1 !== 0;

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			title="Picture size"
			description={
				fillsArtboard(shape, page)
					? "Every frame is resized, and the artboard with them."
					: "Every frame is resized."
			}
			showsArtwork
			closeLabel="Cancel"
			confirm={{
				label: "Resize",
				disabled: isSame,
				onConfirm: () => {
					setPreview(null);
					putResized(shape, resized());
				},
			}}
		>
			<SegmentedField
				label="Resize"
				value={way}
				options={[
					{
						value: "room",
						label: "Room",
						about: "Adds empty pixels round the drawing, or crops it.",
					},
					{ value: "scale", label: "Drawing", about: "Draws the same in more or fewer pixels." },
				]}
				onChange={(next) => {
					setWay(next);
					setFitted(null);
					setSize([hadWidth, hadHeight]);
				}}
			/>

			<VectorField
				label="Size"
				labels={["W", "H"]}
				value={size}
				min={1}
				max={MOST_PIXELS_ACROSS}
				step={1}
				link={
					way === "scale"
						? {
								isLinked,
								onChange: setIsLinked,
								label: "Keep proportion",
								about: "Changing one side changes the other by as much.",
							}
						: undefined
				}
				onChange={([across, down], changed) => {
					setFitted(null);
					const sideOf = (value: number) =>
						Math.min(Math.max(Math.round(value), 1), MOST_PIXELS_ACROSS);

					if (way === "scale" && isLinked) {
						setSize(
							changed === 0
								? [sideOf(across), sideOf((across * hadHeight) / hadWidth)]
								: [sideOf((down * hadWidth) / hadHeight), sideOf(down)],
						);

						return;
					}

					setSize([sideOf(across), sideOf(down)]);
				}}
			/>

			{way === "room" ? (
				<>
					<AnchorField
						label="Anchor"
						hint="What stays where it is: the room is added or taken away on the other sides."
						value={anchor}
						onChange={(next) => {
							setFitted(null);
							setAnchor(next);
						}}
					/>

					<Field label="Fit to">
						<Button
							size="sm"
							disabled={!ofDrawing}
							disabledReason={ofDrawing ? undefined : "Nothing is drawn yet"}
							onClick={() => {
								if (ofDrawing) {
									setFitted(ofDrawing);
									setSize([ofDrawing.width, ofDrawing.height]);
								}
							}}
						>
							What's drawn
						</Button>
					</Field>
				</>
			) : (
				<Field label="Scale to">
					<div className={styles.times}>
						{[0.5, 2, 3, 4].map((times) => {
							const [across, down] = [hadWidth * times, hadHeight * times];
							const fits =
								Math.max(across, down) <= MOST_PIXELS_ACROSS && across % 1 === 0 && down % 1 === 0;

							return (
								<Button
									key={times}
									size="sm"
									isActive={width === across && height === down}
									disabled={!fits}
									disabledReason={
										fits
											? undefined
											: times < 1
												? "Its sides don't halve into whole pixels"
												: `A picture has at most ${MOST_PIXELS_ACROSS} pixels a side`
									}
									onClick={() => setSize([across, down])}
								>
									{times === 0.5 ? "½" : `${times}×`}
								</Button>
							);
						})}
					</div>
				</Field>
			)}

			{isUneven && (
				<Hint>At a size between whole ones, some pixels come out wider than others.</Hint>
			)}
		</Dialog>
	);
};

/** Gives the pixel picture in hand another size: more or less room, or more or fewer pixels. */
export const PixelSizeDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "pixelSize");
	const doc = useEditor((s) => s.doc);
	const selection = useEditor((s) => s.selection);
	const setDialog = useEditor((s) => s.setDialog);
	const shape = pictureInHand({ doc, selection });

	return isOpen && shape ? (
		<SizeForm key={shape.id} shape={shape} onClose={() => setDialog(null)} />
	) : null;
};
