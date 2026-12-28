import { useHotkeys } from "@tanstack/react-hotkeys";
import { useRef, useState } from "react";

import styles from "./ResizeHandle.module.css";

/** How far an arrow key moves the edge, in px. */
const KEY_STEP = 16;

interface IResizeHandleProps {
	/** What it resizes, for screen readers and its tooltip-less hover: "Resize the layers". */
	label: string;
	/**
	 * The edge of the panel it sits on. It's placed on that edge of its nearest positioned
	 * parent, and dragging away from the panel makes it larger.
	 */
	edge: "left" | "right" | "top" | "bottom";
	/** The panel's size along the drag, in px. */
	value: number;
	min: number;
	max: number;
	onChange: (value: number) => void;
	/** Told once it's as large as it was meant to be: the drag is let go of, or a key was pressed. */
	onDone?: () => void;
	/** Double-click, or Home: back to the size it started with. */
	onReset?: () => void;
}

/**
 * The edge of a panel, to drag: a hairline that lights up under the pointer. It takes the
 * keyboard too (arrows move it, Home resets it).
 */
export const ResizeHandle = ({
	label,
	edge,
	value,
	min,
	max,
	onChange,
	onDone,
	onReset,
}: IResizeHandleProps) => {
	const handle = useRef<HTMLDivElement>(null);
	const drag = useRef<{ from: number; value: number } | null>(null);
	const [isDragging, setDragging] = useState(false);
	const isUpright = edge === "left" || edge === "right";
	// Towards the left or the top is a smaller coordinate, and a larger panel for those edges.
	const direction = edge === "left" || edge === "top" ? -1 : 1;
	const set = (next: number) => onChange(Math.round(Math.min(Math.max(next, min), max)));
	const step = (by: number) => {
		set(value + by);
		onDone?.();
	};
	const larger = () => step(KEY_STEP);
	const smaller = () => step(-KEY_STEP);
	const letGo = () => {
		if (drag.current) {
			drag.current = null;
			setDragging(false);
			onDone?.();
		}
	};

	useHotkeys(
		[
			{ hotkey: isUpright ? "ArrowLeft" : "ArrowUp", callback: direction < 0 ? larger : smaller },
			{
				hotkey: isUpright ? "ArrowRight" : "ArrowDown",
				callback: direction < 0 ? smaller : larger,
			},
			{ hotkey: "Home", callback: () => onReset?.() },
		],
		{ target: handle },
	);

	return (
		// biome-ignore lint/a11y/useSemanticElements: an <hr> can't take the keyboard or a drag.
		<div
			ref={handle}
			className={styles.handle}
			role="separator"
			aria-label={label}
			aria-orientation={isUpright ? "vertical" : "horizontal"}
			aria-valuenow={Math.round(value)}
			aria-valuemin={Math.round(min)}
			aria-valuemax={Math.round(max)}
			tabIndex={0}
			data-edge={edge}
			data-dragging={isDragging || undefined}
			onPointerDown={(event) => {
				if (event.button !== 0) {
					return;
				}

				event.preventDefault();
				event.currentTarget.setPointerCapture(event.pointerId);
				drag.current = { from: isUpright ? event.clientX : event.clientY, value };
				setDragging(true);
			}}
			onPointerMove={(event) => {
				if (drag.current) {
					const at = isUpright ? event.clientX : event.clientY;
					set(drag.current.value + (at - drag.current.from) * direction);
				}
			}}
			onPointerUp={letGo}
			onPointerCancel={letGo}
			onDoubleClick={() => onReset?.()}
		/>
	);
};
