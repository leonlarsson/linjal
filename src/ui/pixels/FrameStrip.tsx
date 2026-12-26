import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";

import { pictureOf } from "#/doc/pixels/draw";
import { hasOwnSheet } from "#/doc/pixels/frames";
import { isPaintLayer, type TPixels } from "#/doc/pixels/schema";
import {
	addClip,
	clipInHand,
	pickClip,
	removeClip,
	renameClip,
	useClipInHand,
} from "#/editor/pixels/clips";
import {
	addFrame,
	goToFrame,
	moveFrame,
	removeFrame,
	setFrameSeconds,
	setOwnSheet,
	useOnionSkin,
} from "#/editor/pixels/frames";
import { usePixelOptions } from "#/editor/pixels/options";
import {
	pickAllFrames,
	pickedFramesOf,
	pickFrame,
	usePickedFrames,
} from "#/editor/pixels/pickedFrames";
import { layerInHand } from "#/editor/pixels/pictures";
import { pixelCanvasOf } from "#/render/drawCanvas";

import {
	IconButton,
	InlineNumber,
	InlineText,
	LabeledSwitch,
	Menu,
	MenuGroupLabel,
	MenuItem,
	MenuPopup,
	MenuRadioGroup,
	MenuRadioItem,
	MenuSeparator,
	MenuTrigger,
} from "../kit";
import { useIsNear } from "../useIsNear";

import { FramePreview } from "./FramePreview";
import { useFrameShown, usePicture } from "./usePicture";

import styles from "./FrameStrip.module.css";

const THUMB_HEIGHT = 44;

/** One frame as it looks, small. */
const FramePicture = ({ pixels, frameId }: { pixels: TPixels; frameId: string }) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const isNear = useIsNear(canvas);
	const { width, height } = pixels;
	const tall = THUMB_HEIGHT * 2;
	const wide = Math.max(Math.round((tall * width) / height), 1);
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");
		if (ctx && isNear) {
			ctx.clearRect(0, 0, wide, tall);
			ctx.imageSmoothingEnabled = width > wide;
			ctx.imageSmoothingQuality = "high";
			ctx.drawImage(pixelCanvasOf(pictureOf(pixels, frameId)), 0, 0, wide, tall);
		}
	}, [pixels, frameId, width, wide, tall, isNear]);
	return <canvas ref={canvas} width={wide} height={tall} />;
};

/** The frames of the picture that's drawn on, one after another, and what the one in hand is like. */
export const FrameStrip = () => {
	const { shape, pixels } = usePicture();
	const shown = useFrameShown(pixels);
	const layerId = usePixelOptions((s) => s.layerId);
	const onion = useOnionSkin();
	const row = useRef<HTMLDivElement>(null);
	const [dragged, setDragged] = useState<{ id: string; to: number } | null>(null);
	const clipId = useClipInHand((s) => s.clipId);
	const pickedIds = usePickedFrames((s) => s.ids);
	const { frames } = pixels;
	useEffect(() => {
		row.current
			?.querySelector(`[data-frame="${shown}"]`)
			?.scrollIntoView({ block: "nearest", inline: "nearest" });
	}, [shown]);
	if (!shape || frames.length < 2) {
		return null;
	}
	const at = frames.findIndex(({ id }) => id === shown);
	const picked = new Set(pickedFramesOf(pixels, shown, pickedIds));
	const isMany = picked.size > 1;
	const clip = clipInHand(pixels, clipId);
	const inClip = clip && new Set(clip.frameIds);
	const startsClip = new Map(pixels.clips.map(({ frameIds, name }) => [frameIds[0], name]));
	const layer = layerInHand(pixels, layerId);
	const paintLayer = layer && isPaintLayer(layer) ? layer : null;
	const isOwn = paintLayer !== null && hasOwnSheet(paintLayer, shown);
	const drag = (id: string) => (event: ReactPointerEvent<HTMLButtonElement>) => {
		if (event.button !== 0) {
			return;
		}
		if (event.shiftKey || event.ctrlKey || event.metaKey) {
			pickFrame(pixels, shown, id, event.shiftKey ? "run" : "one-more");
			return;
		}
		pickFrame(pixels, shown, id);
		goToFrame(shape, id);
		const startX = event.clientX;
		let to: number | null = null;
		const onMove = ({ clientX }: PointerEvent) => {
			if (to === null && Math.abs(clientX - startX) < 5) {
				return;
			}
			const others = [...(row.current?.querySelectorAll<HTMLElement>("[data-frame]") ?? [])].filter(
				(one) => one.dataset.frame !== id,
			);
			to = others.filter((one) => {
				const { left, width } = one.getBoundingClientRect();
				return clientX > left + width / 2;
			}).length;
			setDragged({ id, to });
		};
		const onUp = () => {
			window.removeEventListener("pointermove", onMove);
			window.removeEventListener("pointerup", onUp);
			window.removeEventListener("pointercancel", onUp);
			setDragged(null);
			if (to !== null) {
				moveFrame(id, to);
			}
		};
		window.addEventListener("pointermove", onMove);
		window.addEventListener("pointerup", onUp);
		window.addEventListener("pointercancel", onUp);
	};
	const ordered = dragged ? frames.filter(({ id }) => id !== dragged.id) : [...frames];
	if (dragged) {
		ordered.splice(dragged.to, 0, ...frames.filter(({ id }) => id === dragged.id));
	}
	return (
		<section className={styles.strip} aria-label="Frames">
			<FramePreview pixels={pixels} shown={shown} clipId={clip?.id} />

			<div className={styles.bar}>
				<span className={styles.count}>
					{`Frame ${at + 1} of ${frames.length}${isMany ? ` · ${picked.size} picked` : ""}`}
				</span>

				<Menu>
					<MenuTrigger
						label="Animation"
						tooltip="Name some of the frames, Walk say, to play and export them alone"
					>
						{clip?.name ?? "Whole strip"}
					</MenuTrigger>

					<MenuPopup>
						<MenuRadioGroup
							value={clip?.id ?? ""}
							onValueChange={(id) => pickClip(shape, id || null)}
						>
							<MenuRadioItem value="" label="Whole strip" />

							{pixels.clips.map(({ id, name }) => (
								<MenuRadioItem key={id} value={id} label={name} />
							))}
						</MenuRadioGroup>

						<MenuSeparator />

						<MenuGroupLabel>Some of the frames, with a name</MenuGroupLabel>

						<MenuItem
							icon="plus"
							label={isMany ? "New from picked frames" : "New from this frame"}
							description="Shift+click a frame first to pick a run of them."
							onClick={() => addClip(shape)}
						/>

						<MenuItem
							icon="trash"
							label="Remove name"
							description="The frames stay."
							disabled={!clip}
							onClick={() => clip && removeClip(shape, clip.id)}
						/>
					</MenuPopup>
				</Menu>

				{clip && (
					<div className={styles.name}>
						<InlineText
							label="Name"
							value={clip.name}
							onChange={(name) => renameClip(shape, clip.id, name.trim() || clip.name)}
						/>
					</div>
				)}

				<IconButton
					icon="copy"
					label="Duplicate frame"
					shortcut="Alt+N"
					onClick={() => addFrame()}
				/>

				<IconButton
					icon="plus"
					label="Add empty frame"
					about="Empty on the layer you draw on. The other layers go on as they are."
					shortcut="Alt+B"
					onClick={() => addFrame(true)}
				/>

				<IconButton
					icon="trash"
					label={isMany ? "Delete picked frames" : "Delete frame"}
					disabled={picked.size === frames.length}
					onClick={removeFrame}
				/>

				<InlineNumber
					label="Shows for"
					about="How long this frame stays before the next one, and those picked with it. 125 ms is 8 frames a second."
					value={Math.round((frames[at]?.seconds ?? 0) * 1000)}
					min={10}
					max={10000}
					step={5}
					suffix="ms"
					width={132}
					onChange={(ms) => setFrameSeconds(shown, ms / 1000)}
				/>

				<IconButton
					icon="link"
					label="Same length for every frame"
					onClick={() => setFrameSeconds(shown, frames[at]?.seconds ?? 0, true)}
				/>

				<LabeledSwitch
					label="All frames"
					checked={picked.size === frames.length}
					about="What you draw, erase, move or paste changes every frame, at the same place. For only some: Shift+click a frame for a run of them, Ctrl+click for one more."
					onChange={(isAll) => pickAllFrames(pixels, isAll)}
				/>

				<LabeledSwitch
					label="Own drawing"
					checked={isOwn}
					disabled={!paintLayer || at === 0}
					about={
						!paintLayer
							? "For layers you paint on. A block changes between frames by itself: pick it and see Animate."
							: at === 0
								? "The first frame always has a drawing of its own."
								: `Off, "${paintLayer.name}" goes on with the drawing before, and what you draw changes both.`
					}
					onChange={(next) => paintLayer && setOwnSheet(shape, paintLayer, next)}
				/>

				<LabeledSwitch
					label="Onion skin"
					checked={onion.showsBefore}
					about="Shows the frame before faintly while you draw. It's never exported."
					onChange={(showsBefore) => useOnionSkin.setState({ showsBefore })}
				/>

				<LabeledSwitch
					label="Next too"
					checked={onion.showsAfter}
					about="Shows the frame after faintly as well."
					onChange={(showsAfter) => useOnionSkin.setState({ showsAfter })}
				/>
			</div>

			<div ref={row} className={styles.row}>
				{ordered.map(({ id }, i) => {
					// By where it'd be, while one is dragged.
					const number = i + 1;
					return (
						<button
							key={id}
							type="button"
							className={styles.frame}
							data-frame={id}
							data-dragged={dragged?.id === id || undefined}
							data-outside={(inClip && !inClip.has(id)) || undefined}
							data-picked={picked.has(id) || undefined}
							aria-label={
								picked.has(id) && id !== shown ? `Frame ${number}, picked` : `Frame ${number}`
							}
							aria-pressed={id === shown}
							onPointerDown={drag(id)}
							onClick={(event) => {
								// The pointer's press has done it; this is the keyboard's.
								if (event.detail === 0) {
									pickFrame(pixels, shown, id);
									goToFrame(shape, id);
								}
							}}
						>
							<FramePicture pixels={pixels} frameId={id} />

							<span className={styles.number}>
								{number}

								{startsClip.has(id) && ` · ${startsClip.get(id)}`}
							</span>
						</button>
					);
				})}

				<div className={styles.add}>
					<IconButton
						icon="plus"
						label="Add frame"
						shortcut="Alt+N"
						about="Another drawing after this one, starting as a copy of it. Change it a little each time and they play as an animation."
						onClick={() => addFrame()}
					/>
				</div>
			</div>
		</section>
	);
};
