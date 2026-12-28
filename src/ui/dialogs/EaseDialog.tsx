import { type PointerEvent as ReactPointerEvent, useRef, useState } from "react";

import { curveOfEase, DEFAULT_EASE_CURVE, easeAlongCurve } from "#/doc/animation/easing";
import type { TEaseCurve } from "#/doc/schema/animation";
import { changeFollow, followOfRiders, ridersOf } from "#/editor/commands/follow";
import { setEaseOfSelectedKeys } from "#/editor/commands/keyframes";
import { useEditor } from "#/editor/store/store";
import { clamp } from "#/lib/math";

import { Dialog, FieldRow, NumberField } from "../kit";

import styles from "./EaseDialog.module.css";

/** The graph's box, in its own units: time runs across, progress up, with room above and below for overshoot. */
const SIZE = 200;
const ROOM = 60;
const LOW = -0.5;
const HIGH = 1.5;

const xOf = (time: number) => time * SIZE;
const yOf = (progress: number) => ROOM + (1 - progress) * SIZE;

/** The curve the selected keyframes have now, or the one nearest their named ease. */
const curveInHand = (): TEaseCurve => {
	const state = useEditor.getState();
	const ids = new Set(state.selectedKeyIds);

	for (const track of state.doc.animation.tracks) {
		for (const key of track.keys) {
			if (ids.has(key.id)) {
				return key.easeCurve ?? curveOfEase(key.ease) ?? DEFAULT_EASE_CURVE;
			}
		}
	}

	return DEFAULT_EASE_CURVE;
};

const round = (value: number) => Math.round(value * 100) / 100;

/** The curve a selected rider's laps have now, or the one nearest their named ease. */
const lapCurveInHand = (): TEaseCurve => {
	const follow = followOfRiders(ridersOf(useEditor.getState()));

	return follow?.easeCurve ?? (follow ? curveOfEase(follow.ease) : null) ?? DEFAULT_EASE_CURVE;
};

interface IEaseFormProps {
	/** What the graph shows, for screen readers. */
	label: string;
	initial: () => TEaseCurve;
	onApply: (curve: TEaseCurve) => void;
	onClose: () => void;
}

const EaseForm = ({ label, initial, onApply, onClose }: IEaseFormProps) => {
	const [curve, setCurve] = useState<TEaseCurve>(initial);
	const graph = useRef<SVGSVGElement>(null);
	const [x1, y1, x2, y2] = curve;

	const drag = (handle: 0 | 1) => ({
		onPointerDown: (event: ReactPointerEvent<SVGCircleElement>) => {
			event.currentTarget.setPointerCapture(event.pointerId);
		},
		onPointerMove: (event: ReactPointerEvent<SVGCircleElement>) => {
			const box = graph.current?.getBoundingClientRect();

			if (!box || !event.currentTarget.hasPointerCapture(event.pointerId)) {
				return;
			}

			const scale = box.width / SIZE;
			const time = round(clamp((event.clientX - box.left) / scale / SIZE, 0, 1));
			const progress = round(
				clamp(1 - ((event.clientY - box.top) / scale - ROOM) / SIZE, LOW, HIGH),
			);
			setCurve((now) =>
				handle === 0 ? [time, progress, now[2], now[3]] : [now[0], now[1], time, progress],
			);
		},
	});

	const set = (at: 0 | 1 | 2 | 3) => (value: number) =>
		setCurve((now) => {
			const next: TEaseCurve = [...now];
			next[at] = at % 2 === 0 ? clamp(value, 0, 1) : clamp(value, LOW, HIGH);

			return next;
		});

	const path = Array.from({ length: 41 }, (_, i) => {
		const time = i / 40;

		return `${i === 0 ? "M" : "L"}${xOf(time)} ${yOf(easeAlongCurve(curve, time))}`;
	}).join(" ");

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			title="Easing curve"
			closeLabel="Cancel"
			confirm={{ label: "Apply", onConfirm: () => onApply(curve) }}
		>
			<svg
				ref={graph}
				className={styles.graph}
				viewBox={`0 0 ${SIZE} ${SIZE + ROOM * 2}`}
				role="img"
				aria-label={label}
			>
				<rect className={styles.frame} x={0} y={yOf(1)} width={SIZE} height={SIZE} />

				<line className={styles.guide} x1={xOf(0)} y1={yOf(0)} x2={xOf(1)} y2={yOf(1)} />

				<line className={styles.arm} x1={xOf(0)} y1={yOf(0)} x2={xOf(x1)} y2={yOf(y1)} />

				<line className={styles.arm} x1={xOf(1)} y1={yOf(1)} x2={xOf(x2)} y2={yOf(y2)} />

				<path className={styles.curve} d={path} />

				<circle className={styles.handle} cx={xOf(x1)} cy={yOf(y1)} r={6} {...drag(0)} />

				<circle className={styles.handle} cx={xOf(x2)} cy={yOf(y2)} r={6} {...drag(1)} />
			</svg>

			<FieldRow>
				<NumberField label="Start X" value={x1} min={0} max={1} step={0.01} onChange={set(0)} />

				<NumberField
					label="Start Y"
					value={y1}
					min={LOW}
					max={HIGH}
					step={0.01}
					onChange={set(1)}
				/>
			</FieldRow>

			<FieldRow>
				<NumberField label="End X" value={x2} min={0} max={1} step={0.01} onChange={set(2)} />

				<NumberField label="End Y" value={y2} min={LOW} max={HIGH} step={0.01} onChange={set(3)} />
			</FieldRow>
		</Dialog>
	);
};

/**
 * The curve between the selected keyframes and the next ones: time runs across, progress up,
 * and two handles shape it. Past the top or under the bottom the value overshoots.
 */
export const EaseDialog = () => {
	const dialog = useEditor((s) => s.dialog);
	const setDialog = useEditor((s) => s.setDialog);

	// Mounted only while open, so it starts from the keyframes selected then.
	if (dialog === "ease") {
		return (
			<EaseForm
				label="Progress over time between two keyframes"
				initial={curveInHand}
				onApply={(curve) => setEaseOfSelectedKeys("custom", curve)}
				onClose={() => setDialog(null)}
			/>
		);
	}

	// The same graph for a lap along a motion path: time across, how far along the line up.
	if (dialog === "lapEase") {
		return (
			<EaseForm
				label="How far along the line over the time of one lap"
				initial={lapCurveInHand}
				onApply={(curve) => changeFollow({ ease: "custom", easeCurve: curve })}
				onClose={() => setDialog(null)}
			/>
		);
	}

	return null;
};
