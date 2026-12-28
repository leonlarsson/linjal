import { useHotkeys } from "@tanstack/react-hotkeys";
import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from "react";

import {
	adjustColor,
	colorAtOffset,
	type IColorAdjustment,
	moveStops,
	recolorStops,
	reverseStops,
	simplifyStops,
	spreadStops,
	stopOrder,
} from "#/doc/look/gradientStops";
import { paintToCss } from "#/doc/look/paint";
import type { TGradientStop } from "#/doc/schema/paint";
import { notify } from "#/editor/asking/toasts";
import { useEditor } from "#/editor/store/store";
import { clamp } from "#/lib/math";

import {
	Button,
	ColorPicker,
	Dialog,
	IconButton,
	NumberField,
	SliderField,
	useKeepsFocus,
} from "../kit";

import styles from "./GradientEditor.module.css";

/** The closest the strip zooms in. */
const MAX_ZOOM = 200;

/** How far Simplify lets a colour stray, in channel levels: less than the eye can tell. */
const SIMPLIFY_TOLERANCE = 2;

const NO_ADJUSTMENT: IColorAdjustment = { hueShift: 0, lightness: 0, opacityScale: 1 };

/** Ruler steps, as shares of the gradient: the finest that leaves room between labels is used. */
const RULER_STEPS = [0.25, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001, 0.0005];

const percent = (offset: number) => `${Math.round(offset * 1000) / 10}%`;

interface IGradientEditorProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	stops: TGradientStop[];
	onChange: (stops: TGradientStop[]) => void;
	swatches?: string[];
}

/**
 * The gradient editor: a wide strip to zoom into with the wheel and pan, every stop in a list,
 * stops picked one by one, with Shift and Ctrl, or by dragging across the strip, and moved,
 * copied, recoloured and tidied together. Its edits show on the artwork as they're made.
 */
export const GradientEditor = ({
	open,
	onOpenChange,
	stops,
	onChange,
	swatches,
}: IGradientEditorProps) => (
	<Dialog open={open} onOpenChange={onOpenChange} title="Gradient" wide showsArtwork>
		{open && <GradientEditorBody stops={stops} onChange={onChange} swatches={swatches} />}
	</Dialog>
);

interface IGradientEditorBodyProps {
	stops: TGradientStop[];
	onChange: (stops: TGradientStop[]) => void;
	swatches?: string[];
}

const GradientEditorBody = ({ stops, onChange, swatches }: IGradientEditorBodyProps) => {
	// The stop picked last is the one the colour and place below edit, and the one the canvas
	// shows picked; the others picked with it move, recolour and go with it.
	const pickedStop = useEditor((s) => s.pickedStop);
	const setPickedStop = useEditor((s) => s.setPickedStop);
	const primary = Math.min(pickedStop, stops.length - 1);
	const [picked, setPicked] = useState<number[]>(() => [primary]);
	const pickedSet = new Set(picked.includes(primary) ? picked : [primary]);
	const pickedList = [...pickedSet];

	const [zoom, setZoom] = useState(1);
	const [viewStart, setViewStart] = useState(0);
	const span = 1 / zoom;
	const start = clamp(viewStart, 0, 1 - span);
	const order = stopOrder(stops);
	const rank = order.indexOf(primary);

	// A colour adjustment is worked from the stops as they were when it began, so dragging a
	// slider back undoes it exactly. Any other edit begins afresh.
	const [adjustment, setAdjustment] = useState<{
		base: TGradientStop[] | null;
		values: IColorAdjustment;
	}>({ base: null, values: NO_ADJUSTMENT });

	const body = useRef<HTMLDivElement>(null);
	const area = useRef<HTMLDivElement>(null);
	const track = useRef<HTMLDivElement>(null);
	const list = useRef<HTMLDivElement>(null);
	useKeepsFocus(list, "[data-row]");
	const [width, setWidth] = useState(0);

	useEffect(() => {
		body.current?.focus({ preventScroll: true });
		const element = track.current;

		if (!element) {
			return;
		}

		const observer = new ResizeObserver(() => setWidth(element.clientWidth));
		observer.observe(element);

		return () => observer.disconnect();
	}, []);

	// A recolouring of several stops is worked from them as they were when it began too, so
	// one drag in the colour picker keeps every stop's own shade however far it goes.
	const [recolorBase, setRecolorBase] = useState<TGradientStop[] | null>(null);

	const change = (next: TGradientStop[]) => {
		setAdjustment({ base: null, values: NO_ADJUSTMENT });
		setRecolorBase(null);
		onChange(next);
	};
	const pick = (indices: number[], main: number) => {
		setPicked(indices.includes(main) ? indices : [...indices, main]);
		setPickedStop(main);
		setAdjustment({ base: null, values: NO_ADJUSTMENT });
		setRecolorBase(null);
	};

	const shareOf = (offset: number) => (offset - start) / span;
	const offsetAt = (clientX: number) => {
		const rect = track.current?.getBoundingClientRect();

		return rect && rect.width > 0 ? start + ((clientX - rect.left) / rect.width) * span : 0;
	};
	const showAt = (offset: number, nextZoom: number) => {
		const nextSpan = 1 / nextZoom;
		setZoom(nextZoom);
		setViewStart(clamp(offset - nextSpan / 2, 0, 1 - nextSpan));
	};

	// The primary stop is kept in view when it's picked from the list or the keys.
	const primaryOffset = stops[primary]?.offset ?? 0;
	useEffect(() => {
		const margin = span * 0.03;

		if (primaryOffset < start + margin || primaryOffset > start + span - margin) {
			setViewStart(clamp(primaryOffset - span / 2, 0, 1 - span));
		}

		// The list scrolls to its row by itself (the list is the rows' offset parent): scrolling
		// the row into view would move the dialog too.
		const box = list.current;
		const row = box?.querySelector<HTMLElement>(`[data-row="${primary}"]`);

		if (box && row) {
			if (row.offsetTop < box.scrollTop) {
				box.scrollTop = row.offsetTop;
			} else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) {
				box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight;
			}
		}
	}, [primary, primaryOffset]);

	// The wheel zooms around the pointer; sideways, or with Shift, it pans.
	const view = useRef({ zoom, start });
	view.current = { zoom, start };
	useEffect(() => {
		const element = area.current;

		if (!element) {
			return;
		}

		const onWheel = (event: WheelEvent) => {
			event.preventDefault();
			const rect = (track.current ?? element).getBoundingClientRect();
			const { zoom: was, start: from } = view.current;
			const sideways = event.shiftKey ? event.deltaY : event.deltaX;

			if (Math.abs(sideways) > Math.abs(event.deltaY) || event.shiftKey) {
				setViewStart(clamp(from + sideways / rect.width / was, 0, 1 - 1 / was));

				return;
			}

			const share = clamp((event.clientX - rect.left) / rect.width, 0, 1);
			const at = from + share / was;
			// About a quarter closer for each notch of a mouse wheel.
			const next = clamp(was * Math.exp(-event.deltaY * 0.0025), 1, MAX_ZOOM);
			setZoom(next);
			setViewStart(clamp(at - share / next, 0, 1 - 1 / next));
		};
		element.addEventListener("wheel", onWheel, { passive: false });

		return () => element.removeEventListener("wheel", onWheel);
	}, []);

	// --- Picking and moving on the strip ---

	/** A press on the strip: a drag picks the stops it crosses, a click the nearest stop. */
	const sweep = useRef<{
		id: number;
		x: number;
		from: number;
		adds: boolean;
		moved: boolean;
	} | null>(null);
	const [sweptRange, setSweptRange] = useState<[number, number] | null>(null);
	const pressStrip = (event: PointerEvent<HTMLDivElement>) => {
		if (event.button !== 0) {
			return;
		}

		body.current?.focus({ preventScroll: true });
		sweep.current = {
			id: event.pointerId,
			x: event.clientX,
			from: offsetAt(event.clientX),
			adds: event.shiftKey || event.ctrlKey || event.metaKey,
			moved: false,
		};
		event.currentTarget.setPointerCapture(event.pointerId);
	};
	const moveOnStrip = (event: PointerEvent<HTMLDivElement>) => {
		const held = sweep.current;

		if (!held || held.id !== event.pointerId) {
			return;
		}

		if (!held.moved && Math.abs(event.clientX - held.x) < 3) {
			return;
		}

		held.moved = true;
		const to = offsetAt(event.clientX);
		const range: [number, number] = [Math.min(held.from, to), Math.max(held.from, to)];
		setSweptRange(range);
		const inside = order.filter((i) => stops[i].offset >= range[0] && stops[i].offset <= range[1]);
		const chosen = held.adds ? [...new Set([...picked, ...inside])] : inside;

		if (chosen.length > 0) {
			pick(chosen, inside[0] ?? primary);
		}
	};
	const releaseStrip = (event: PointerEvent<HTMLDivElement>) => {
		const held = sweep.current;
		sweep.current = null;
		setSweptRange(null);

		if (!held || held.moved || held.id !== event.pointerId) {
			return;
		}

		const at = offsetAt(event.clientX);
		const nearest = order.reduce((best, i) =>
			Math.abs(stops[i].offset - at) < Math.abs(stops[best].offset - at) ? i : best,
		);
		pick(held.adds ? [...pickedList, nearest] : [nearest], nearest);
	};
	const addAt = (clientX: number) => {
		const at = Math.round(clamp(offsetAt(clientX), 0, 1) * 10000) / 10000;
		change([...stops, { offset: at, color: colorAtOffset(stops, at) }]);
		pick([stops.length], stops.length);
	};

	/** A press on a stop picks it; a drag moves every picked stop with it (Alt: copies of them). */
	const grab = useRef<{
		id: number;
		x: number;
		base: TGradientStop[];
		moving: number[];
		moved: boolean;
	} | null>(null);
	const pressStop = (index: number, event: PointerEvent<HTMLSpanElement>) => {
		if (event.button !== 0) {
			return;
		}

		event.stopPropagation();
		body.current?.focus({ preventScroll: true });
		let chosen: number[];

		if (event.shiftKey || event.ctrlKey || event.metaKey) {
			chosen =
				pickedSet.has(index) && pickedSet.size > 1
					? pickedList.filter((i) => i !== index)
					: [...pickedList, index];
		} else {
			chosen = pickedSet.has(index) ? pickedList : [index];
		}

		const main = chosen.includes(index) ? index : chosen[0];
		pick(chosen, main);
		let base = stops;
		let moving = chosen.includes(index) ? chosen : [];

		if (event.altKey && moving.length > 0) {
			// The copies are what moves; the originals stay where they were.
			const copies = moving.map((i) => ({ ...stops[i] }));
			base = [...stops, ...copies];
			moving = copies.map((_, k) => stops.length + k);
			change(base);
			pick(moving, stops.length + chosen.indexOf(index));
		}

		grab.current = { id: event.pointerId, x: event.clientX, base, moving, moved: false };
		event.currentTarget.setPointerCapture(event.pointerId);
	};
	const moveStop = (event: PointerEvent<HTMLSpanElement>) => {
		const held = grab.current;
		const trackWidth = track.current?.getBoundingClientRect().width ?? 0;

		if (!held || held.id !== event.pointerId || trackWidth === 0) {
			return;
		}

		const dx = event.clientX - held.x;

		if (!held.moved && Math.abs(dx) < 2) {
			return;
		}

		held.moved = true;
		change(moveStops(held.base, held.moving, (dx / trackWidth) * span));
	};
	const releaseStop = () => {
		grab.current = null;
	};

	// --- The keys, while the editor has the focus (a field typed in keeps its own) ---

	const nudge = (amount: number) => change(moveStops(stops, pickedList, amount));
	const step = (by: number, isExtending: boolean) => {
		const next = order[clamp(rank + by, 0, order.length - 1)];
		pick(isExtending ? [...pickedList, next] : [next], next);
	};
	const removePicked = () => {
		if (stops.length - pickedSet.size < 2) {
			notify("A gradient keeps at least two stops");

			return;
		}

		// The stop before the first one removed is picked next (or, from the start, the first left).
		const firstRank = Math.min(...pickedList.map((i) => order.indexOf(i)));
		const neighbour =
			order
				.slice(0, firstRank)
				.reverse()
				.find((i) => !pickedSet.has(i)) ??
			order.find((i) => !pickedSet.has(i)) ??
			0;
		const kept = stops.filter((_, i) => !pickedSet.has(i));
		const newIndex = kept.indexOf(stops[neighbour]);
		change(kept);
		pick([newIndex], newIndex);
	};
	useHotkeys(
		[
			{ hotkey: "ArrowLeft", callback: () => nudge(-0.001) },
			{ hotkey: "ArrowRight", callback: () => nudge(0.001) },
			{ hotkey: "Shift+ArrowLeft", callback: () => nudge(-0.01) },
			{ hotkey: "Shift+ArrowRight", callback: () => nudge(0.01) },
			{ hotkey: "ArrowUp", callback: () => step(-1, false) },
			{ hotkey: "ArrowDown", callback: () => step(1, false) },
			{ hotkey: "Shift+ArrowUp", callback: () => step(-1, true) },
			{ hotkey: "Shift+ArrowDown", callback: () => step(1, true) },
			{ hotkey: "Delete", callback: removePicked },
			{ hotkey: "Backspace", callback: removePicked },
			{ hotkey: "Mod+A", callback: () => pick(order, primary) },
		],
		{ target: body, ignoreInputs: true },
	);

	// --- What's drawn ---

	// A stop too close to a neighbour for a whole handle is a slim one.
	const crowded = new Set<number>();

	for (let r = 0; r < order.length; r++) {
		const at = stops[order[r]].offset;
		const before = r > 0 ? stops[order[r - 1]].offset : Number.NEGATIVE_INFINITY;
		const after = r < order.length - 1 ? stops[order[r + 1]].offset : Number.POSITIVE_INFINITY;

		if (Math.min(at - before, after - at) * zoom * width < 13) {
			crowded.add(order[r]);
		}
	}

	const shown = stops
		.map((stop, i) => ({ stop, i, share: shareOf(stop.offset) }))
		// Picked handles sit over the rest by their stacking, not their order: moving a handle
		// in the page would end a drag that has just picked it.
		.filter(({ share }) => share >= -0.02 && share <= 1.02);
	// The finest step that leaves 70px between labels.
	const rulerStep =
		[...RULER_STEPS].reverse().find((candidate) => candidate * zoom * width >= 70) ?? 0.25;
	const ticks: number[] = [];

	for (let t = Math.ceil(start / rulerStep) * rulerStep; t <= start + span + 1e-9; t += rulerStep) {
		ticks.push(Math.round(t * 100000) / 100000);
	}

	const background = (from: number, length: number) =>
		paintToCss({
			kind: "linear",
			gradientAngle: 0,
			span: "surface",
			stops: stops.map((stop) => ({ ...stop, offset: (stop.offset - from) / length })),
		});

	const primaryStop = stops[primary];
	const adjust = (values: Partial<IColorAdjustment>) => {
		const base = adjustment.base ?? stops;
		const next = { ...adjustment.values, ...values };
		setAdjustment({ base, values: next });
		setRecolorBase(null);
		onChange(
			base.map((stop, i) =>
				pickedSet.has(i) ? { ...stop, color: adjustColor(stop.color, next) } : stop,
			),
		);
	};

	// The picker shows the main stop; the other picked stops change as it does.
	const recolor = (color: string) => {
		const base = recolorBase ?? stops;
		setRecolorBase(base);
		setAdjustment({ base: null, values: NO_ADJUSTMENT });
		onChange(recolorStops(base, pickedList, primary, color));
	};
	const matchColor = () =>
		change(
			stops.map((stop, i) => (pickedSet.has(i) ? { ...stop, color: primaryStop.color } : stop)),
		);

	return (
		<section
			ref={body}
			className={styles.editor}
			tabIndex={-1}
			aria-label="Stops"
			aria-description="Up and down go to another stop, left and right move it, Delete removes it."
			data-gradient-editor=""
		>
			<div className={styles.toolbar}>
				<IconButton
					icon="minus"
					label="Zoom out"
					size="sm"
					disabled={zoom <= 1}
					onClick={() => showAt(start + span / 2, Math.max(zoom / 2, 1))}
				/>

				<span className={styles.zoom}>
					{zoom < 10 ? Math.round(zoom * 10) / 10 : Math.round(zoom)}×
				</span>

				<IconButton
					icon="plus"
					label="Zoom in"
					about="The wheel over the strip zooms too, around the pointer."
					size="sm"
					disabled={zoom >= MAX_ZOOM}
					onClick={() => showAt(primaryOffset, Math.min(zoom * 2, MAX_ZOOM))}
				/>

				<Button size="sm" disabled={zoom <= 1} onClick={() => showAt(0.5, 1)}>
					Fit
				</Button>

				<span className={styles.gap} />

				<Button size="sm" icon="flipH" onClick={() => change(reverseStops(stops))}>
					Reverse
				</Button>

				<Button
					size="sm"
					about="Spreads the picked stops evenly between the outer two of them; with fewer than three picked, spreads them all."
					onClick={() => change(spreadStops(stops, pickedList))}
				>
					Space evenly
				</Button>

				<Button
					size="sm"
					about="Takes away the stops that make no visible difference."
					disabled={stops.length <= 2}
					onClick={() => {
						const simple = simplifyStops(stops, SIMPLIFY_TOLERANCE);

						if (simple.length === stops.length) {
							notify("Every stop makes a difference", "Nothing to take away.");

							return;
						}

						notify(`Simplified ${stops.length} stops to ${simple.length}`, "It looks the same.");
						change(simple);
						pick([0], 0);
					}}
				>
					Simplify
				</Button>
			</div>

			<div ref={area} className={styles.area}>
				<div className={styles.ruler}>
					{ticks.map((tick) => (
						<span key={tick} className={styles.tick} style={{ left: `${shareOf(tick) * 100}%` }}>
							{percent(tick)}
						</span>
					))}
				</div>

				<div
					className={styles.strip}
					style={{ background: `${background(start, span)}, var(--checker)` }}
					onPointerDown={pressStrip}
					onPointerMove={moveOnStrip}
					onPointerUp={releaseStrip}
					onPointerCancel={() => {
						sweep.current = null;
						setSweptRange(null);
					}}
					onDoubleClick={(event) => addAt(event.clientX)}
				>
					{pickedList
						.filter(
							(i) => stops[i] && shareOf(stops[i].offset) >= 0 && shareOf(stops[i].offset) <= 1,
						)
						.map((i) => (
							<span
								key={i}
								className={styles.marker}
								data-primary={i === primary || undefined}
								style={{ left: `${shareOf(stops[i].offset) * 100}%` }}
							/>
						))}

					{sweptRange && (
						<span
							className={styles.swept}
							style={{
								left: `${shareOf(sweptRange[0]) * 100}%`,
								width: `${(sweptRange[1] - sweptRange[0]) * zoom * 100}%`,
							}}
						/>
					)}
				</div>

				<div ref={track} className={styles.handles}>
					{shown.map(({ stop, i, share }) => (
						<span
							key={i}
							className={styles.handle}
							data-stop={i}
							data-picked={pickedSet.has(i) || undefined}
							data-primary={i === primary || undefined}
							data-slim={(crowded.has(i) && i !== primary) || undefined}
							style={{ left: `${share * 100}%`, "--stop-color": stop.color } as CSSProperties}
							// The list below names every stop and picks it from the keyboard; a handle is
							// for the pointer, and takes no focus, so the editor's own keys work on it.
							aria-hidden
							onPointerDown={(event) => pressStop(i, event)}
							onPointerMove={moveStop}
							onPointerUp={releaseStop}
							onPointerCancel={releaseStop}
						/>
					))}
				</div>

				<Overview
					background={background(0, 1)}
					start={start}
					span={span}
					onPan={(offset) => setViewStart(clamp(offset - span / 2, 0, 1 - span))}
				/>
			</div>

			<div className={styles.columns}>
				<div className={styles.listColumn}>
					<div className={styles.listHeader}>
						<span>
							{stops.length} stops{pickedSet.size > 1 ? `, ${pickedSet.size} picked` : ""}
						</span>
					</div>

					<div ref={list} className={styles.list}>
						{order.map((i, r) => (
							<button
								key={i}
								type="button"
								className={styles.row}
								data-row={i}
								aria-label={`Stop ${r + 1} ${stops[i].color} ${percent(stops[i].offset)}`}
								aria-pressed={pickedSet.has(i)}
								data-picked={pickedSet.has(i) || undefined}
								data-primary={i === primary || undefined}
								onClick={(event) => {
									if (event.shiftKey) {
										// Every stop between the primary one and this one, along the gradient.
										const [a, b] = [rank, r].sort((x, y) => x - y);
										pick([...new Set([...pickedList, ...order.slice(a, b + 1)])], i);
									} else if (event.ctrlKey || event.metaKey) {
										pick(
											pickedSet.has(i) && pickedSet.size > 1
												? pickedList.filter((j) => j !== i)
												: [...pickedList, i],
											pickedSet.has(i) && pickedSet.size > 1
												? (pickedList.find((j) => j !== i) ?? i)
												: i,
										);
									} else {
										pick([i], i);
									}
								}}
							>
								<span className={styles.rowNumber}>{r + 1}</span>

								<span
									className={styles.rowSwatch}
									style={{ "--stop-color": stops[i].color } as CSSProperties}
								/>

								<span className={styles.rowColor}>{stops[i].color}</span>

								<span className={styles.rowOffset}>{percent(stops[i].offset)}</span>
							</button>
						))}
					</div>
				</div>

				<div className={styles.stopColumn}>
					{primaryStop && (
						<>
							<div className={styles.stopTitle}>
								{`Stop ${rank + 1}${pickedSet.size > 1 ? ` and ${pickedSet.size - 1} more` : ""}`}
							</div>

							<ColorPicker value={primaryStop.color} swatches={swatches} onChange={recolor} />

							<NumberField
								label="Position"
								value={Math.round(primaryStop.offset * 1000) / 10}
								min={0}
								max={100}
								step={0.1}
								suffix="%"
								onChange={(value) =>
									change(
										moveStops(stops, pickedList, clamp(value / 100, 0, 1) - primaryStop.offset),
									)
								}
							/>

							<SliderField
								label="Hue"
								hint="Turns the hue of every picked stop."
								value={adjustment.values.hueShift}
								min={-180}
								max={180}
								step={1}
								suffix="°"
								onChange={(hueShift) => adjust({ hueShift })}
							/>

							<SliderField
								label="Lightness"
								hint="Lightens or darkens every picked stop."
								value={Math.round(adjustment.values.lightness * 100)}
								min={-50}
								max={50}
								step={1}
								suffix="%"
								onChange={(lightness) => adjust({ lightness: lightness / 100 })}
							/>

							<SliderField
								label="Opacity"
								hint="How much of each picked stop's own opacity is kept."
								value={Math.round(adjustment.values.opacityScale * 100)}
								min={0}
								max={100}
								step={1}
								suffix="%"
								onChange={(opacity) => adjust({ opacityScale: opacity / 100 })}
							/>

							<div className={styles.stopActions}>
								<Button
									size="sm"
									disabled={pickedSet.size < 2}
									about="Gives every picked stop this stop's color, flat. The color picker instead recolors them together and keeps each one's shade."
									onClick={matchColor}
								>
									Same color
								</Button>

								<Button
									size="sm"
									icon="trash"
									disabled={stops.length - pickedSet.size < 2}
									onClick={removePicked}
								>
									{pickedSet.size > 1 ? `Remove ${pickedSet.size} stops` : "Remove stop"}
								</Button>
							</div>
						</>
					)}
				</div>
			</div>
		</section>
	);
};

interface IOverviewProps {
	background: string;
	start: number;
	span: number;
	onPan: (offset: number) => void;
}

/** The whole gradient, with the part the strip shows outlined: press or drag to look elsewhere. */
const Overview = ({ background, start, span, onPan }: IOverviewProps) => {
	const bar = useRef<HTMLDivElement>(null);
	const offsetAt = (clientX: number) => {
		const rect = bar.current?.getBoundingClientRect();

		return rect && rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
	};

	return (
		<div
			ref={bar}
			className={styles.overview}
			style={{ background }}
			onPointerDown={(event) => {
				event.currentTarget.setPointerCapture(event.pointerId);
				onPan(offsetAt(event.clientX));
			}}
			onPointerMove={(event) => {
				if (event.currentTarget.hasPointerCapture(event.pointerId)) {
					onPan(offsetAt(event.clientX));
				}
			}}
		>
			<span
				className={styles.window}
				data-whole={span >= 0.999 || undefined}
				style={{ left: `${start * 100}%`, width: `${span * 100}%` }}
			/>
		</div>
	);
};
