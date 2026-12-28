import { type CSSProperties, type PointerEvent, useRef, useState } from "react";

import { colorAtOffset, moveStops } from "#/doc/look/gradientStops";
import { paintToCss } from "#/doc/look/paint/paintToCss";
import type { TGradientStop } from "#/doc/schema/paint";
import { clamp } from "#/lib/math";

import { percentOf } from "./percentOf";
import { StripOverview } from "./StripOverview";
import type { TPickedStops } from "./usePickedStops";
import type { TStripView } from "./useStripView";

import styles from "./GradientEditor.module.css";

/** Ruler steps, as shares of the gradient: the finest that leaves room between labels is used. */
const RULER_STEPS = [0.25, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001, 0.0005];
/** The least there is between two labels of the ruler, in px. */
const LABEL_ROOM = 70;
/** Handles nearer each other than this are drawn slim, in px. */
const HANDLE_ROOM = 13;

interface IStopStripProps {
	picks: TPickedStops;
	view: TStripView;
	/** Told of a press, so the editor's own keys work after it. */
	onPress: () => void;
}

const ticksOf = ({ zoom, width, start, span }: TStripView) => {
	const step =
		[...RULER_STEPS].reverse().find((candidate) => candidate * zoom * width >= LABEL_ROOM) ?? 0.25;
	const ticks: number[] = [];

	for (let tick = Math.ceil(start / step) * step; tick <= start + span + 1e-9; tick += step) {
		ticks.push(Math.round(tick * 100000) / 100000);
	}

	return ticks;
};

const crowdedIn = ({ stops, order }: TPickedStops, { zoom, width }: TStripView) =>
	new Set(
		order.filter((stop, at) => {
			const { offset } = stops[stop];
			const before = stops[order[at - 1]]?.offset ?? Number.NEGATIVE_INFINITY;
			const after = stops[order[at + 1]]?.offset ?? Number.POSITIVE_INFINITY;

			return Math.min(offset - before, after - offset) * zoom * width < HANDLE_ROOM;
		}),
	);

/** The gradient laid out to work on: a ruler, the strip, a handle for each stop, and all of it small. */
export const StopStrip = ({ picks, view, onPress }: IStopStripProps) => {
	const { stops, primary, pickedSet, pickedList, order, change, pick } = picks;
	const { area, track, zoom, start, span, shareOf, offsetAt, panTo } = view;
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

		onPress();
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
		const chosen = held.adds ? [...new Set([...pickedList, ...inside])] : inside;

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
		onPress();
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

	const crowded = crowdedIn(picks, view);
	const shown = stops
		.map((stop, i) => ({ stop, i, share: shareOf(stop.offset) }))
		// Picked handles sit over the rest by their stacking, not their order.
		// Moving a handle in the page would end a drag that has just picked it.
		.filter(({ share }) => share >= -0.02 && share <= 1.02);
	const background = (from: number, length: number) =>
		paintToCss({
			kind: "linear",
			gradientAngle: 0,
			span: "surface",
			stops: stops.map((stop) => ({ ...stop, offset: (stop.offset - from) / length })),
		});

	return (
		<div ref={area} className={styles.area}>
			<div className={styles.ruler}>
				{ticksOf(view).map((tick) => (
					<span key={tick} className={styles.tick} style={{ left: `${shareOf(tick) * 100}%` }}>
						{percentOf(tick)}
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
					.filter((i) => stops[i] && shareOf(stops[i].offset) >= 0 && shareOf(stops[i].offset) <= 1)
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
						// The list below names every stop and picks it from the keyboard.
						// A handle is for the pointer, and takes no focus, so the editor's own keys work on it.
						aria-hidden
						onPointerDown={(event) => pressStop(i, event)}
						onPointerMove={moveStop}
						onPointerUp={releaseStop}
						onPointerCancel={releaseStop}
					/>
				))}
			</div>

			<StripOverview background={background(0, 1)} start={start} span={span} onPan={panTo} />
		</div>
	);
};
