import { useHotkeys } from "@tanstack/react-hotkeys";
import { type CSSProperties, type PointerEvent, useRef } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { pixelsOf, placeIn } from "#/doc/gradients/gradientUnits";
import { hotkeyWhen } from "#/editor/asking/typing";
import { lampMovedTo, lampsOf, withoutLamp } from "#/editor/gradients/lamps";
import { sub, type TVec } from "#/lib/math";

import { useArrows, useKeepsFocus } from "../../kit";

import type { IPictureBox } from "./useHands";

import styles from "./Marks.module.css";

/** How far an arrow key moves one, in the picture's own units. */
const A_STEP = 0.02;
const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

interface ILampMarksProps {
	gradient: TGradient;
	box: IPictureBox;
	picked: string | null;
	isShown: boolean;
	onPick: (id: string) => void;
	/** One is moved but still held, or no longer. */
	onDraft: (gradient: TGradient | null) => void;
	onChange: (gradient: TGradient) => void;
}

/** The lamps over the picture, to be taken hold of and moved. */
export const LampMarks = ({
	gradient,
	box,
	picked,
	isShown,
	onPick,
	onDraft,
	onChange,
}: ILampMarksProps) => {
	const marks = useRef<HTMLDivElement>(null);
	/** The one that's held, how far off its middle, and what it's become. */
	const held = useRef<{ id: string; off: TVec; made: TGradient | null } | null>(null);
	const { width, height } = box;
	const lamps = lampsOf(gradient);
	const corner = placeIn(width, height, [width, 0]);
	useKeepsFocus(marks, "[data-lamp]");
	const pointerAt = ({ clientX, clientY }: PointerEvent): TVec => {
		const { left = 0, top = 0 } = marks.current?.getBoundingClientRect() ?? {};

		return [clientX - left, clientY - top];
	};
	const lampOf = (target: EventTarget | null) =>
		target instanceof HTMLElement ? lamps.find(({ id }) => id === target.dataset.lamp) : undefined;
	useArrows(marks, {
		name: "Move the lamp",
		onMove: (dx, dy, { target }) => {
			const lamp = lampOf(target);

			if (lamp) {
				const to: TVec = [lamp.x + dx * A_STEP, lamp.y - dy * A_STEP];
				onChange(lampMovedTo(gradient, lamp.id, to, corner));
			}
		},
	});
	const remove = hotkeyWhen(
		(target) => lampOf(target) !== undefined,
		({ target }) => {
			const lamp = lampOf(target);

			if (lamp) {
				onChange(withoutLamp(gradient, lamp.id));
			}
		},
	);
	const about = { ...remove.options, meta: { name: "Remove the lamp" } };
	useHotkeys(
		(["Delete", "Backspace"] as const).map((hotkey) => ({
			hotkey,
			callback: remove.callback,
			options: about,
		})),
		{ target: marks },
	);
	const letGo = () => {
		const made = held.current?.made;
		held.current = null;

		if (made) {
			onChange(made);
			onDraft(null);
		}
	};

	return (
		<div
			ref={marks}
			className={styles.marks}
			style={{ left: box.left, top: box.top, width, height }}
			data-shown={isShown || undefined}
		>
			{lamps.map((lamp, i) => {
				const [x, y] = pixelsOf(width, height, [lamp.x, lamp.y]);

				return (
					<button
						key={lamp.id}
						type="button"
						className={`${styles.place} ${styles.lamp}`}
						style={{ transform: `translate(${x}px, ${y}px)`, "--own": lamp.color } as CSSProperties}
						data-lamp={lamp.id}
						aria-label={`Lamp ${i + 1} of ${lamps.length}`}
						aria-description="Arrow keys move it, Delete removes it."
						aria-pressed={lamp.id === picked}
						onFocus={() => onPick(lamp.id)}
						onPointerDown={(event) => {
							event.stopPropagation();

							if (event.button !== 0 || !event.isPrimary) {
								return;
							}

							event.currentTarget.setPointerCapture(event.pointerId);
							held.current = { id: lamp.id, off: sub([x, y], pointerAt(event)), made: null };
							onPick(lamp.id);
						}}
						onPointerMove={(event) => {
							const { current } = held;

							if (current) {
								const [across, down] = pointerAt(event);
								const to = placeIn(width, height, [across + current.off[0], down + current.off[1]]);
								current.made = lampMovedTo(gradient, current.id, to, corner);
								onDraft(current.made);
							}
						}}
						onPointerUp={letGo}
						onPointerCancel={letGo}
					>
						<svg viewBox="-14 -14 28 28" aria-hidden="true">
							{RAYS.map((angle) => (
								<g key={angle} transform={`rotate(${angle})`}>
									<path className={styles.under} d="M0-10V-13" />

									<path className={styles.over} d="M0-10V-13" />
								</g>
							))}
						</svg>
					</button>
				);
			})}
		</div>
	);
};
