import { type PointerEvent as ReactPointerEvent, type RefObject, useEffect, useRef } from "react";

import { onRedrawRequest } from "#/editor/canvas/toolOverlay";
import { guideDrag, startGuideDrag } from "#/editor/commands/guides";
import { useEditor } from "#/editor/store/store";
import { chromeFont, useLook } from "#/lib/look";

import { canvasTokens } from "./tokens";

import styles from "./Viewport.module.css";

/** How thick a ruler is, in px. Must match `--ruler-size` in the stylesheet. */
const RULER_SIZE = 18;

/** The least room between two numbered ticks, in screen px. */
const LEAST_STEP = 56;

/** The distance between numbered ticks at a zoom: 1, 2 or 5 times a power of ten. */
export const rulerStepOf = (zoom: number) => {
	const least = LEAST_STEP / zoom;
	const power = 10 ** Math.floor(Math.log10(least));
	const lead = [1, 2, 5, 10].find((one) => one * power >= least) ?? 10;

	return lead * power;
};

const withAlpha = (hex: string, alpha: number) => {
	const value = Number.parseInt(hex.slice(1), 16);

	return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
};

interface IRulersProps {
	/** The canvas the rulers measure: guides dragged out of them land on it. */
	canvas: RefObject<HTMLCanvasElement | null>;
}

/**
 * Rulers along the top and left of the canvas, in the artboard's own px from its corner. A
 * drag out of the top one makes a horizontal guide, out of the left one a vertical guide.
 */
export const Rulers = ({ canvas }: IRulersProps) => {
	const top = useRef<HTMLCanvasElement>(null);
	const left = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		let scheduled = 0;
		/** Where the pointer is over the canvas, in its own px, or null when it's elsewhere. */
		let pointer: [number, number] | null = null;

		const drawOne = (element: HTMLCanvasElement | null, isTop: boolean) => {
			const ctx = element?.getContext("2d");

			if (!element || !ctx) {
				return;
			}

			const ratio = window.devicePixelRatio || 1;
			const box = element.getBoundingClientRect();
			const length = isTop ? box.width : box.height;
			const width = Math.max(Math.round(box.width * ratio), 1);
			const height = Math.max(Math.round(box.height * ratio), 1);

			if (element.width !== width || element.height !== height) {
				element.width = width;
				element.height = height;
			}

			const tokens = canvasTokens();
			const { view, doc } = useEditor.getState();
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
			ctx.fillStyle = tokens.surface;
			ctx.fillRect(0, 0, box.width, box.height);

			// Along the ruler is x from here on: the left one is drawn turned a quarter.
			if (!isTop) {
				ctx.translate(0, length);
				ctx.rotate(-Math.PI / 2);
			}

			const offset = isTop ? view.x : view.y;
			const toRuler = (position: number) => {
				const along = position * view.zoom + offset;

				return isTop ? along : length - along;
			};
			// The artboard's own stretch, a little lighter.
			const span = isTop ? doc.width : doc.height;
			const from = Math.min(toRuler(0), toRuler(span));
			ctx.fillStyle = withAlpha(tokens.text, 0.05);
			ctx.fillRect(from, 0, span * view.zoom, RULER_SIZE);

			const step = rulerStepOf(view.zoom);
			const first = Math.floor((0 - offset) / view.zoom / step) * step;
			const last = (length - offset) / view.zoom;
			ctx.strokeStyle = withAlpha(tokens.muted, 0.7);
			ctx.fillStyle = tokens.muted;
			ctx.font = chromeFont(9);
			ctx.textBaseline = "top";
			ctx.lineWidth = 1;
			ctx.beginPath();

			for (let value = first; value <= last + step; value += step) {
				for (let part = 0; part < 10; part++) {
					const along = Math.round(toRuler(value + (part * step) / 10)) + 0.5;
					const tick = part === 0 ? RULER_SIZE : part === 5 ? 7 : 4;
					ctx.moveTo(along, RULER_SIZE);
					ctx.lineTo(along, RULER_SIZE - tick);
				}

				const label = String(Math.round(value));
				const at = toRuler(value);
				ctx.fillText(label, isTop ? at + 3 : at - 3 - ctx.measureText(label).width, 2);
			}

			ctx.stroke();

			// Where the pointer is, and where a guide being dragged would land.
			const drag = guideDrag();
			const marks: { along: number; color: string }[] = [];

			if (pointer) {
				marks.push({
					along: isTop ? pointer[0] : length - pointer[1],
					color: tokens.text,
				});
			}

			if (drag?.isOnCanvas && (drag.axis === "vertical") === isTop) {
				marks.push({ along: toRuler(drag.position), color: tokens.guide });
			}

			for (const mark of marks) {
				ctx.strokeStyle = mark.color;
				ctx.beginPath();
				ctx.moveTo(Math.round(mark.along) + 0.5, 0);
				ctx.lineTo(Math.round(mark.along) + 0.5, RULER_SIZE);
				ctx.stroke();
			}
		};
		const draw = () => {
			scheduled = 0;
			drawOne(top.current, true);
			drawOne(left.current, false);
		};
		const schedule = () => {
			if (scheduled === 0) {
				scheduled = requestAnimationFrame(draw);
			}
		};
		const onMove = (event: PointerEvent) => {
			const box = canvas.current?.getBoundingClientRect();
			const isOver =
				box !== undefined &&
				event.clientX >= box.left &&
				event.clientX <= box.right &&
				event.clientY >= box.top &&
				event.clientY <= box.bottom;
			const next: [number, number] | null =
				box && isOver ? [event.clientX - box.left, event.clientY - box.top] : null;

			if (next !== null || pointer !== null) {
				pointer = next;
				schedule();
			}
		};
		window.addEventListener("pointermove", onMove);
		const unsubscribe = useEditor.subscribe(schedule);
		const unsubscribeLook = useLook.subscribe(schedule);
		const stopListening = onRedrawRequest(schedule);
		schedule();

		return () => {
			window.removeEventListener("pointermove", onMove);
			unsubscribe();
			unsubscribeLook();
			stopListening();
			cancelAnimationFrame(scheduled);
		};
	}, [canvas]);

	const dragOut = (axis: "horizontal" | "vertical") => (event: ReactPointerEvent) => {
		if (event.button !== 0 || !canvas.current) {
			return;
		}

		event.preventDefault();
		const { preferences, setPreferences } = useEditor.getState();

		if (!preferences.showsGuides) {
			// A guide dragged out is meant to be seen.
			setPreferences({ showsGuides: true });
		}

		startGuideDrag({ axis }, canvas.current, event);
	};

	return (
		<>
			<div className={styles.rulerCorner} />

			<canvas
				ref={top}
				className={styles.rulerTop}
				aria-label="Ruler: drag down for a horizontal guide"
				onPointerDown={dragOut("horizontal")}
			/>

			<canvas
				ref={left}
				className={styles.rulerLeft}
				aria-label="Ruler: drag right for a vertical guide"
				onPointerDown={dragOut("vertical")}
			/>
		</>
	);
};
