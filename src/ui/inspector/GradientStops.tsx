import { type PointerEvent, useEffect, useRef, useState } from "react";

import { reverseStops } from "#/doc/look/gradientStops";
import { paintToCss } from "#/doc/look/paint";
import { type TGradientStop } from "#/doc/schema/paint";
import { useEditor } from "#/editor/store/store";
import { mixColors } from "#/lib/color";

import {
	ColorField,
	ColorSwatch,
	IconButton,
	OwnedFields,
	SliderField,
	useFieldFilter,
} from "../kit";

import { GradientEditor } from "./GradientEditor";

import styles from "./GradientStops.module.css";

/** The closest the strip zooms in: a stop a thousandth apart from the next is still its own. */
const MAX_ZOOM = 64;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

interface IGradientStopsProps {
	stops: TGradientStop[];
	onChange: (stops: TGradientStop[]) => void;
	swatches?: string[];
}

/**
 * A gradient's colours: a strip with a swatch per stop, which can be dragged along it, and the
 * picked stop's colour and place below. With many stops close together, the strip zooms in
 * (the buttons, or Ctrl and the wheel over it) and the arrows step from stop to stop in order.
 */
export const GradientStops = ({ stops, onChange, swatches }: IGradientStopsProps) => {
	// The same stop is picked here and on the canvas, where the Gradient tool drags them.
	const picked = useEditor((s) => s.pickedStop);
	const setPicked = useEditor((s) => s.setPickedStop);
	const index = Math.min(picked, stops.length - 1);
	const stop = stops[index];
	const [isEditorOpen, setEditorOpen] = useState(false);
	const [zoom, setZoom] = useState(1);
	const [viewStart, setViewStart] = useState(0);
	const span = 1 / zoom;
	const start = clamp(viewStart, 0, 1 - span);
	const track = useRef<HTMLDivElement>(null);
	const [trackWidth, setTrackWidth] = useState(0);
	useEffect(() => {
		const element = track.current;

		if (!element) {
			return;
		}

		const observer = new ResizeObserver(() => setTrackWidth(element.clientWidth));
		observer.observe(element);

		return () => observer.disconnect();
	}, []);
	const strip = useRef<HTMLDivElement>(null);

	// Stops in the order they lie along the strip: how they're numbered and stepped through.
	const order = stops.map((_, i) => i).sort((a, b) => stops[a].offset - stops[b].offset || a - b);
	const rank = order.indexOf(index);
	const shareOf = (offset: number) => (offset - start) / span;

	const setStop = (changes: Partial<TGradientStop>) =>
		onChange(stops.map((other, i) => (i === index ? { ...other, ...changes } : other)));

	/** Shows `offset` in the middle of the strip, as far as the ends allow. */
	const showAt = (offset: number, nextZoom = zoom) => {
		const nextSpan = 1 / nextZoom;
		setViewStart(clamp(offset - nextSpan / 2, 0, 1 - nextSpan));
	};

	// The picked stop stays in view when it's picked elsewhere (the canvas, the arrows) or
	// dragged past an end.
	const pickedOffset = stop?.offset ?? 0;
	useEffect(() => {
		const margin = span * 0.04;

		if (pickedOffset < start + margin || pickedOffset > start + span - margin) {
			setViewStart(clamp(pickedOffset - span / 2, 0, 1 - span));
		}
	}, [pickedOffset, index, zoom]);

	// Ctrl (or a pinch) and the wheel zoom around the pointer; sideways, or with Shift, it pans.
	// A plain wheel is left to scroll the panel.
	const wheelState = useRef({ zoom, start });
	wheelState.current = { zoom, start };
	useEffect(() => {
		const element = strip.current?.parentElement;

		if (!element) {
			return;
		}

		const onWheel = (event: WheelEvent) => {
			const rect = (track.current ?? element).getBoundingClientRect();
			const { zoom: was, start: from } = wheelState.current;
			const wasSpan = 1 / was;

			if (event.ctrlKey || event.metaKey) {
				event.preventDefault();
				const share = clamp((event.clientX - rect.left) / rect.width, 0, 1);
				const at = from + share * wasSpan;
				const next = clamp(was * Math.exp(-event.deltaY * 0.01), 1, MAX_ZOOM);
				setZoom(next);
				setViewStart(clamp(at - share / next, 0, 1 - 1 / next));

				return;
			}

			const sideways = event.shiftKey ? event.deltaY : event.deltaX;

			if (sideways !== 0 && was > 1) {
				event.preventDefault();
				setViewStart(clamp(from + (sideways / rect.width) * wasSpan, 0, 1 - wasSpan));
			}
		};
		element.addEventListener("wheel", onWheel, { passive: false });

		return () => element.removeEventListener("wheel", onWheel);
	}, []);

	const offsetAt = (clientX: number) => {
		const rect = track.current?.getBoundingClientRect();

		return rect ? clamp(start + ((clientX - rect.left) / rect.width) * span, 0, 1) : 0;
	};

	// A press on the strip picks the stop nearest it; a double click opens the editor.
	const pickNearest = (event: PointerEvent<HTMLDivElement>) => {
		const at = offsetAt(event.clientX);
		let nearest = index;

		for (const i of order) {
			if (Math.abs(stops[i].offset - at) < Math.abs(stops[nearest].offset - at)) {
				nearest = i;
			}
		}

		setPicked(nearest);
	};
	const addInWidestGap = () => {
		let widest = 0;

		for (let i = 1; i < order.length - 1; i++) {
			const gap = stops[order[i + 1]].offset - stops[order[i]].offset;

			if (gap > stops[order[widest + 1]].offset - stops[order[widest]].offset) {
				widest = i;
			}
		}

		const before = stops[order[widest]];
		const after = stops[order[widest + 1]] ?? before;
		const at = (before.offset + after.offset) / 2;
		onChange([...stops, { offset: at, color: mixColors(before.color, after.color, 0.5) }]);
		setPicked(stops.length);
	};

	// A thumb is dragged along the strip; the further in it's zoomed, the finer it moves.
	const drag = useRef<{ id: number; x: number; from: number; moved: boolean } | null>(null);
	const pressThumb = (i: number, event: PointerEvent<HTMLSpanElement>) => {
		if (event.button !== 0) {
			return;
		}

		setPicked(i);
		drag.current = { id: event.pointerId, x: event.clientX, from: stops[i].offset, moved: false };
		event.currentTarget.setPointerCapture(event.pointerId);
	};
	const moveThumb = (i: number, event: PointerEvent<HTMLSpanElement>) => {
		const held = drag.current;
		const width = track.current?.getBoundingClientRect().width ?? 0;

		if (!held || held.id !== event.pointerId || width === 0) {
			return;
		}

		const dx = event.clientX - held.x;

		if (!held.moved && Math.abs(dx) < 2) {
			return;
		}

		held.moved = true;
		const offset = Math.round(clamp(held.from + (dx / width) * span, 0, 1) * 1000) / 1000;
		onChange(stops.map((other, j) => (j === i ? { ...other, offset } : other)));
	};
	const releaseThumb = () => {
		drag.current = null;
	};

	// A stop too close to a neighbour for a whole swatch is a slim tick, so every stop shows and
	// can be grabbed; the picked one is always a swatch.
	const crowded = new Set<number>();

	for (let r = 0; r < order.length; r++) {
		const at = stops[order[r]].offset;
		const before = r > 0 ? stops[order[r - 1]].offset : Number.NEGATIVE_INFINITY;
		const after = r < order.length - 1 ? stops[order[r + 1]].offset : Number.POSITIVE_INFINITY;

		if (Math.min(at - before, after - at) * zoom * trackWidth < 15) {
			crowded.add(order[r]);
		}
	}

	const visible = stops
		.map((one, i) => ({ one, i, share: shareOf(one.offset) }))
		// The picked thumb sits over its neighbours by its stacking, not its order: moving it in
		// the page would end a drag that has just picked it.
		.filter(({ share }) => share >= -0.01 && share <= 1.01);

	// Searched, the strip shows only when the stops are what's looked for, as a field would.
	const filter = useFieldFilter("Gradient stops");

	return (
		<>
			<OwnedFields
				name={`Stop ${rank + 1} of ${stops.length}`}
				namePrefix="Stop"
				owner={
					<div className={styles.stops} hidden={filter.hidden} data-gradient-stops="">
						<div
							ref={strip}
							className={styles.strip}
							style={{
								background: paintToCss({
									kind: "linear",
									gradientAngle: 0,
									span: "surface",
									stops: stops.map((one) => ({ ...one, offset: shareOf(one.offset) })),
								}),
							}}
							onPointerDown={pickNearest}
							onDoubleClick={() => setEditorOpen(true)}
						/>

						<div ref={track} className={styles.thumbs}>
							{visible.map(({ one, i, share }) => (
								<span
									key={i}
									className={styles.thumb}
									data-picked={i === index || undefined}
									style={{ left: `${share * 100}%` }}
									data-stop={i}
									onPointerDown={(event) => pressThumb(i, event)}
									onPointerMove={(event) => moveThumb(i, event)}
									onPointerUp={releaseThumb}
									onPointerCancel={releaseThumb}
								>
									{crowded.has(i) && i !== index ? (
										<span className={styles.tick} style={{ background: one.color }} />
									) : (
										<ColorSwatch
											color={one.color}
											size={14}
											isSelected={i === index}
											label={`Stop ${order.indexOf(i) + 1} at ${Math.round(one.offset * 1000) / 10}%`}
											onClick={() => setPicked(i)}
										/>
									)}
								</span>
							))}
						</div>

						<IconButton
							icon="maximize"
							label="Edit gradient"
							about="Opens the gradient editor: a wide strip to zoom into, and every stop in a list. A double click on the strip opens it too."
							size="sm"
							onClick={() => setEditorOpen(true)}
						/>

						<IconButton icon="plus" label="Add stop" size="sm" onClick={addInWidestGap} />

						<IconButton
							icon="trash"
							label="Remove stop"
							size="sm"
							disabled={stops.length <= 2}
							onClick={() => {
								// The stop before it along the strip is picked next (after the first, the one after).
								const neighbour = order[rank > 0 ? rank - 1 : 1];
								onChange(stops.filter((_, i) => i !== index));
								setPicked(neighbour > index ? neighbour - 1 : neighbour);
							}}
						/>

						<div className={styles.navigator}>
							<IconButton
								icon="chevronLeft"
								label="Previous stop"
								size="sm"
								disabled={rank <= 0}
								onClick={() => setPicked(order[rank - 1])}
							/>

							<span className={styles.count}>
								Stop {rank + 1} of {stops.length}
							</span>

							<IconButton
								icon="chevronRight"
								label="Next stop"
								size="sm"
								disabled={rank >= order.length - 1}
								onClick={() => setPicked(order[rank + 1])}
							/>

							<IconButton
								icon="flipH"
								label="Reverse"
								about="Turns the gradient end for end."
								size="sm"
								onClick={() => onChange(reverseStops(stops))}
							/>

							<span className={styles.gap} />

							<IconButton
								icon="minus"
								label="Zoom out"
								about="Shows more of the strip. Ctrl and the wheel over it zoom too."
								size="sm"
								disabled={zoom <= 1}
								onClick={() => {
									const next = Math.max(zoom / 2, 1);
									setZoom(next);
									showAt(start + span / 2, next);
								}}
							/>

							<span className={styles.count}>
								{zoom < 10 ? zoom.toFixed(1).replace(/\.0$/, "") : Math.round(zoom)}×
							</span>

							<IconButton
								icon="plus"
								label="Zoom in"
								about="Spreads the stops around the picked one apart. Ctrl and the wheel over the strip zoom too."
								size="sm"
								disabled={zoom >= MAX_ZOOM}
								onClick={() => {
									const next = Math.min(zoom * 2, MAX_ZOOM);
									setZoom(next);
									showAt(pickedOffset, next);
								}}
							/>
						</div>
					</div>
				}
			>
				<ColorField
					label="Color"
					value={stop.color}
					swatches={swatches}
					onChange={(color) => setStop({ color })}
				/>

				<SliderField
					label="Position"
					value={Math.round(stop.offset * 1000) / 10}
					min={0}
					max={100}
					step={0.1}
					suffix="%"
					onChange={(value) => setStop({ offset: clamp(value / 100, 0, 1) })}
				/>
			</OwnedFields>

			<GradientEditor
				open={isEditorOpen}
				onOpenChange={setEditorOpen}
				stops={stops}
				onChange={onChange}
				swatches={swatches}
			/>
		</>
	);
};
