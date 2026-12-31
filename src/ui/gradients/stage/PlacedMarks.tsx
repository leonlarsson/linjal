import { type RegisterableHotkey, useHotkeys } from "@tanstack/react-hotkeys";
import { type CSSProperties, type PointerEvent, useRef } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { pixelsOf, placeIn, unitsOf } from "#/doc/gradients/gradientUnits";
import { hotkeyWhen } from "#/editor/asking/typing";
import { sub, type TVec } from "#/lib/math";

import { useArrows, useKeepsFocus } from "../../kit";

import { type IPlacedMark, placedMarksOf } from "./markedPlaces";
import type { IPictureBox } from "./useHands";

import styles from "./Marks.module.css";

/** How far an arrow key moves one, in the picture's own units. */
const A_STEP = 0.02;
/** How much a key changes what's sharp, and by how many degrees it turns it. */
const [A_SIZE, A_TURN] = [0.04, 6];
const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

interface IPlacedMarksProps {
	gradient: TGradient;
	box: IPictureBox;
	picked: string | null;
	isShown: boolean;
	onPick: (id: string) => void;
	/** One is moved but still held, or no longer. */
	onDraft: (gradient: TGradient | null) => void;
	onChange: (gradient: TGradient) => void;
}

/** A white line with a dark edge, which shows on any color. */
const Line = ({ d, isDashed }: { d: string; isDashed?: boolean }) => (
	<>
		<path className={styles.under} d={d} />

		<path className={`${styles.over} ${isDashed ? styles.reach : ""}`} d={d} />
	</>
);

const circleOf = (radius: number, [x, y]: TVec = [0, 0]) =>
	`M${x - radius} ${y}a${radius} ${radius} 0 1 1 ${radius * 2} 0a${radius} ${radius} 0 1 1 ${-radius * 2} 0`;

/** What tells a lamp, a ripple and what's in focus from each other. */
const Glyph = ({ kind }: { kind: IPlacedMark["glyph"] }) => (
	<svg viewBox="-14 -14 28 28" aria-hidden="true">
		{kind === "light" ? (
			RAYS.map((angle) => (
				<g key={angle} transform={`rotate(${angle})`}>
					<Line d="M0-10V-13" />
				</g>
			))
		) : (
			<Line
				d={kind === "ring" ? circleOf(13.5) : "M-13-7V-13H-7M7-13H13V-7M13 7V13H7M-7 13H-13V7"}
			/>
		)}
	</svg>
);

/** What the one in hand is sharp within: a ring round it, or a line to each side. */
const Area = ({ at, area, unit }: { at: TVec; area: IPlacedMark["area"]; unit: number }) => {
	if (!area) {
		return null;
	}

	const reach = area.reach * unit;

	if (area.way === null) {
		return <Line d={circleOf(reach, at)} isDashed />;
	}

	// Far enough to go past every edge.
	const far = 9 * unit;
	const [x, y] = [Math.cos(area.way), -Math.sin(area.way)];

	return [-1, 1].map((side) => {
		const [fromX, fromY] = [at[0] - y * reach * side, at[1] + x * reach * side];

		return (
			<Line
				key={side}
				isDashed
				d={`M${fromX - x * far} ${fromY - y * far}L${fromX + x * far} ${fromY + y * far}`}
			/>
		);
	});
};

/** The lamps and the places of effects over the picture, to be taken hold of and moved. */
export const PlacedMarks = ({
	gradient,
	box,
	picked,
	isShown,
	onPick,
	onDraft,
	onChange,
}: IPlacedMarksProps) => {
	const marks = useRef<HTMLDivElement>(null);
	/** The one that's held, how far off its middle, whether by its grip, and what it's become. */
	const held = useRef<{
		id: string;
		off: TVec;
		isGrip: boolean;
		made: TGradient | null;
	} | null>(null);
	const { width, height } = box;
	const unit = unitsOf(width, height);
	const all = placedMarksOf(gradient);
	const inHand = all.find(({ id }) => id === picked);
	const corner = placeIn(width, height, [width, 0]);
	const inBox = (at: TVec) => pixelsOf(width, height, at);
	useKeepsFocus(marks, "[data-placed]");
	const pointerAt = ({ clientX, clientY }: PointerEvent): TVec => {
		const { left = 0, top = 0 } = marks.current?.getBoundingClientRect() ?? {};

		return [clientX - left, clientY - top];
	};
	const markOf = (target: EventTarget | null) =>
		target instanceof HTMLElement ? all.find(({ id }) => id === target.dataset.placed) : undefined;
	useArrows(marks, {
		name: "Move what's placed",
		onMove: (dx, dy, { target }) => {
			const mark = markOf(target);

			if (mark) {
				onChange(mark.moved([mark.at[0] + dx * A_STEP, mark.at[1] - dy * A_STEP], corner));
			}
		},
	});
	const keyOf = (
		hotkey: RegisterableHotkey,
		name: string,
		made: (mark: IPlacedMark) => TGradient | undefined,
	) => {
		const { callback, options } = hotkeyWhen(
			(target) => markOf(target) !== undefined,
			({ target }) => {
				const mark = markOf(target);
				const next = mark && made(mark);

				if (next) {
					onChange(next);
				}
			},
		);

		return { hotkey, callback, options: { ...options, meta: { name } } };
	};
	useHotkeys(
		[
			keyOf("Delete", "Remove what's placed", (mark) => mark.removed()),
			keyOf("Backspace", "Remove what's placed", (mark) => mark.removed()),
			keyOf("[", "Less of it sharp", ({ area }) => area?.resized(-A_SIZE)),
			keyOf("]", "More of it sharp", ({ area }) => area?.resized(A_SIZE)),
			keyOf(",", "Turn what's sharp left", ({ area }) => area?.turned(A_TURN)),
			keyOf(".", "Turn what's sharp right", ({ area }) => area?.turned(-A_TURN)),
		],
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
	const handsOn = (mark: IPlacedMark, at: TVec, isGrip: boolean) => ({
		onPointerDown: (event: PointerEvent<HTMLElement>) => {
			event.stopPropagation();

			if (event.button !== 0 || !event.isPrimary) {
				return;
			}

			event.currentTarget.setPointerCapture(event.pointerId);
			held.current = { id: mark.id, off: sub(at, pointerAt(event)), isGrip, made: null };
			onPick(mark.id);
		},
		onPointerMove: (event: PointerEvent<HTMLElement>) => {
			const { current } = held;

			if (current) {
				const [across, down] = pointerAt(event);
				const to = placeIn(width, height, [across + current.off[0], down + current.off[1]]);
				current.made = (current.isGrip && mark.area?.gripped(to)) || mark.moved(to, corner);
				onDraft(current.made);
			}
		},
		onPointerUp: letGo,
		onPointerCancel: letGo,
	});

	return (
		<div
			ref={marks}
			className={styles.marks}
			style={{ left: box.left, top: box.top, width, height }}
			data-shown={isShown || undefined}
		>
			{inHand?.area && (
				<>
					<svg className={styles.lines} data-cut="" aria-hidden="true">
						<Area at={inBox(inHand.at)} area={inHand.area} unit={unit} />
					</svg>

					<span
						className={styles.grip}
						style={{ transform: `translate(${inBox(inHand.area.grip).join("px, ")}px)` }}
						data-part={inHand.area.way === null ? "reach" : "turn"}
						{...handsOn(inHand, inBox(inHand.area.grip), true)}
					/>
				</>
			)}

			{all.map((mark) => {
				const at = inBox(mark.at);

				return (
					<button
						key={mark.id}
						type="button"
						className={`${styles.place} ${styles.lamp}`}
						style={
							{ transform: `translate(${at.join("px, ")}px)`, "--own": mark.color } as CSSProperties
						}
						data-placed={mark.id}
						aria-label={mark.label}
						aria-description={`Arrow keys move it, ${
							mark.area
								? `[ and ] change how much is sharp, ${mark.area.way === null ? "" : "comma and period turn it, "}`
								: ""
						}Delete removes it.`}
						aria-pressed={mark.id === picked}
						onFocus={() => onPick(mark.id)}
						{...handsOn(mark, at, false)}
					>
						<Glyph kind={mark.glyph} />
					</button>
				);
			})}
		</div>
	);
};
