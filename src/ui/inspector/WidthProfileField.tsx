import { useHotkeys } from "@tanstack/react-hotkeys";
import { type PointerEvent as ReactPointerEvent, useRef } from "react";

import { type TWidthStop, widthShareAt } from "#/doc/geometry/widthProfile";
import { clamp } from "#/lib/math";

import { Field, useArrows, useKeepsFocus } from "../kit";

import styles from "./WidthProfileField.module.css";

interface IWidthProfileFieldProps {
	label: string;
	hint?: string;
	/** The stops of the profile; none is a line of one width. */
	value: TWidthStop[];
	disabled?: boolean;
	onChange: (stops: TWidthStop[]) => void;
	/** A handle was taken hold of, or a stop is about to be added: a new edit starts. */
	onGrab?: () => void;
}

/** The most stops a profile holds (the document allows no more). */
const MOST_STOPS = 16;
/** How close two stops may come along the line. */
const APART = 0.02;

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * A stroke's width profile, drawn as the line's own silhouette from its start (left) to its
 * end (right), with a handle on every stop. Drag a handle to move the stop along the line and
 * to make the line wider or thinner there; click the shape to add a stop; double-click a
 * handle to take it away. On a handle, the arrow keys move it, Enter adds one after it and
 * Delete takes it away.
 */
export const WidthProfileField = ({
	label,
	hint,
	value,
	disabled,
	onChange,
	onGrab,
}: IWidthProfileFieldProps) => {
	const box = useRef<HTMLDivElement>(null);
	// A line of one width is shown as its two ends, both full: dragging one starts a profile.
	const stops: TWidthStop[] =
		value.length > 0
			? [...value].sort((a, b) => a[0] - b[0])
			: [
					[0, 1],
					[1, 1],
				];

	const spotOf = (event: { clientX: number; clientY: number }): TWidthStop => {
		const frame = box.current?.getBoundingClientRect();

		if (!frame) {
			return [0, 1];
		}

		const along = clamp((event.clientX - frame.left) / Math.max(frame.width, 1), 0, 1);
		// From the middle line out to the edge is the whole width.
		const out = Math.abs(event.clientY - (frame.top + frame.height / 2)) / (frame.height / 2);
		// Nearly nothing is nothing and nearly all is all: a point and the full width are easy to hit.
		const share = out < 0.06 ? 0 : out > 0.94 ? 1 : clamp(out, 0, 1);

		return [round(along), round(share)];
	};

	/** The stop at `index` put at a place, between its neighbours; the two ends stay at the ends. */
	const moveStop = (index: number, along: number, share: number) => {
		const isEnd = index === 0 || index === stops.length - 1;
		const least = isEnd ? stops[index][0] : stops[index - 1][0] + APART;
		const most = isEnd ? stops[index][0] : stops[index + 1][0] - APART;
		onChange(
			stops.map(
				(stop, at): TWidthStop =>
					at === index ? [round(clamp(along, least, most)), round(clamp(share, 0, 1))] : stop,
			),
		);
	};

	const drag = (index: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
		if (disabled || event.button !== 0) {
			return;
		}

		event.preventDefault();
		event.stopPropagation();
		onGrab?.();
		const handle = event.currentTarget;
		handle.setPointerCapture(event.pointerId);
		const onMove = (move: PointerEvent) => {
			moveStop(index, ...spotOf(move));
		};
		const onUp = () => {
			handle.removeEventListener("pointermove", onMove);
			handle.removeEventListener("pointerup", onUp);
			handle.removeEventListener("pointercancel", onUp);
		};
		handle.addEventListener("pointermove", onMove);
		handle.addEventListener("pointerup", onUp);
		handle.addEventListener("pointercancel", onUp);
	};

	const addAt = (along: number) => {
		if (
			disabled ||
			stops.length >= MOST_STOPS ||
			stops.some((stop) => Math.abs(stop[0] - along) < APART)
		) {
			return;
		}

		// The new stop takes the width the line already has there, so nothing jumps.
		onGrab?.();
		const added: TWidthStop = [along, round(widthShareAt(stops, along))];
		onChange([...stops, added].sort((a, b) => a[0] - b[0]));
	};

	const remove = (index: number) => {
		// The two ends stay: a profile is always from one end of the line to the other.
		if (disabled || index <= 0 || index === stops.length - 1) {
			return;
		}

		onGrab?.();
		onChange(stops.filter((_, at) => at !== index));
	};

	const stopWith = (focused: EventTarget | null) =>
		focused instanceof HTMLElement
			? [...(box.current?.querySelectorAll("button") ?? [])].indexOf(focused as HTMLButtonElement)
			: -1;
	useArrows(box, {
		name: "Move width stop",
		isMeant: (focused) => stopWith(focused) >= 0,
		onMove: (dx, dy, event) => {
			const index = stopWith(event.target);

			if (!event.repeat) {
				onGrab?.();
			}

			moveStop(index, stops[index][0] + dx / 100, stops[index][1] - dy / 100);
		},
	});
	useHotkeys(
		(["Delete", "Backspace"] as const).map((hotkey) => ({
			hotkey,
			callback: (event) => remove(stopWith(event.target)),
			options: { meta: { name: "Remove width stop" } },
		})),
		{ target: box },
	);
	useKeepsFocus(box, "button");

	const top = stops.map(([along, share]) => `${along * 100},${50 - share * 46}`);
	const bottom = [...stops].reverse().map(([along, share]) => `${along * 100},${50 + share * 46}`);

	return (
		<Field label={label} hint={hint} disabled={disabled}>
			<div
				ref={box}
				className={styles.profile}
				data-disabled={disabled || undefined}
				onPointerDown={(event) => {
					if (event.button === 0) {
						addAt(spotOf(event)[0]);
					}
				}}
			>
				<svg
					className={styles.shape}
					viewBox="0 0 100 100"
					preserveAspectRatio="none"
					aria-hidden="true"
				>
					<polygon points={[...top, ...bottom].join(" ")} />
				</svg>

				{stops.map(([along, share], index) => (
					<button
						// biome-ignore lint/suspicious/noArrayIndexKey: stops have no id, and their order is their identity while one is dragged.
						key={index}
						type="button"
						className={styles.stop}
						disabled={disabled}
						style={{ left: `${along * 100}%`, top: `${50 - share * 46}%` }}
						aria-label={`Width stop at ${Math.round(along * 100)}%, ${Math.round(share * 100)}% wide`}
						aria-description="The arrow keys move it, Enter adds one after it, Delete removes it."
						onPointerDown={drag(index)}
						// From the keyboard: the pointer adds one by pressing the shape.
						onClick={(event) => {
							if (event.detail === 0) {
								const next = Math.min(index + 1, stops.length - 1);
								addAt(round((stops[next - 1][0] + stops[next][0]) / 2));
								// The new one lies where the next one did, and is what the arrow keys go on with.
								const { currentTarget } = event;
								requestAnimationFrame(() => {
									const { nextElementSibling } = currentTarget;

									if (nextElementSibling instanceof HTMLElement) {
										nextElementSibling.focus();
									}
								});
							}
						}}
						onDoubleClick={() => remove(index)}
					/>
				))}
			</div>
		</Field>
	);
};
