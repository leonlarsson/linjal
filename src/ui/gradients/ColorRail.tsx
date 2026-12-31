import { useHotkeys } from "@tanstack/react-hotkeys";
import { type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from "react";

import { colorAt, RAMP_LENGTH, rampPixels } from "#/doc/gradients/gradientRamp";
import { MOST_COLORS, type TGradient } from "#/doc/gradients/gradientSchema";
import { notify } from "#/editor/asking/toasts";
import { hotkeyWhen } from "#/editor/asking/typing";
import {
	canLoseColor,
	colorsInOrder,
	hasAllColors,
	withColor,
	withColorAt,
	withKept,
	withoutColor,
} from "#/editor/gradients/gradientStops";
import { singleKeysWork } from "#/editor/keeping/preferences";
import { contrastOn } from "#/lib/color";
import { clamp } from "#/lib/math";

import { Button, ColorPicker, Icon, Popover, useArrows, useKeepsFocus } from "../kit";

import styles from "./ColorRail.module.css";

/** How far a color is dragged off the rail before letting go removes it, in px. */
const AWAY = 40;
const A_PRESS = 4;

interface IDrag {
	id: string;
	startX: number;
	/** How far from the middle of the color it was taken hold of, in px. */
	aside: number;
	isPress: boolean;
}

/** The colors as a bitmap, stretched as wide as it's shown. */
const Ramp = ({ gradient }: { gradient: TGradient }) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const { colors, blend } = gradient;
	useLayoutEffect(() => {
		const pixels = new ImageData(rampPixels({ colors, blend }), RAMP_LENGTH, 1);
		// Read often means kept in memory: one on the graphics card is emptied when that starts over.
		const context = canvas.current?.getContext("2d", { willReadFrequently: true });
		context?.putImageData(pixels, 0, 0);
	}, [colors, blend]);

	return <canvas ref={canvas} className={styles.ramp} width={RAMP_LENGTH} height={1} aria-hidden />;
};

interface IColorRailProps {
	gradient: TGradient;
	onChange: (gradient: TGradient) => void;
}

/** The gradient's colors from dark to light as one long strip: to slide along, add to and pull off. */
export const ColorRail = ({ gradient, onChange }: IColorRailProps) => {
	const rail = useRef<HTMLDivElement>(null);
	const drag = useRef<IDrag | null>(null);
	const [openId, setOpenId] = useState<string | null>(null);
	const [leavingId, setLeavingId] = useState<string | null>(null);
	const opened = gradient.colors.find(({ id }) => id === openId);
	const anchor = useRef<Element | null>(null);
	useKeepsFocus(rail, "[data-color]");
	const isGone = openId !== null && !opened;
	useEffect(() => {
		// Gone by an undo, its id may be the next one's, which mustn't open for that.
		if (isGone) {
			setOpenId(null);
		}
	}, [isGone]);
	useEffect(() => {
		anchor.current = rail.current?.querySelector(`[data-color="${openId}"]`) ?? null;
	}, [openId]);
	const atOf = (clientX: number) => {
		const rect = rail.current?.getBoundingClientRect();

		return rect ? clamp((clientX - rect.left) / rect.width, 0, 1) : 0;
	};
	const sayFull = () =>
		notify(`${MOST_COLORS} colors are the most`, "Pull one off to add another.");
	const open = (id: string) => {
		anchor.current = rail.current?.querySelector(`[data-color="${id}"]`) ?? null;
		setOpenId(id);
	};
	const remove = (id: string) => {
		if (!canLoseColor(gradient)) {
			notify("Two colors are the least", "Add one before you remove this one.");

			return;
		}

		setOpenId(null);
		onChange(withoutColor(gradient, id));
	};

	const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		if (event.button !== 0 || !event.isPrimary) {
			return;
		}

		const { target } = event;
		const id = target instanceof HTMLElement ? target.dataset.color : undefined;
		event.currentTarget.setPointerCapture(event.pointerId);

		if (id) {
			const rect = (target as HTMLElement).getBoundingClientRect();
			drag.current = {
				id,
				startX: event.clientX,
				aside: event.clientX - (rect.left + rect.right) / 2,
				isPress: true,
			};

			return;
		}

		if (hasAllColors(gradient)) {
			sayFull();

			return;
		}

		const added = withColorAt(gradient, atOf(event.clientX));
		onChange(added.gradient);
		drag.current = { id: added.id, startX: event.clientX, aside: 0, isPress: true };
	};
	const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
		const { current: held } = drag;

		if (
			!held ||
			(held.isPress && Math.abs(event.clientX - held.startX) < A_PRESS && !isAway(event))
		) {
			return;
		}

		held.isPress = false;
		setOpenId(null);
		setLeavingId(canLoseColor(gradient) && isAway(event) ? held.id : null);
		onChange(withColor(gradient, held.id, { at: atOf(event.clientX - held.aside) }));
	};
	const isAway = ({ clientY }: PointerEvent) => {
		const rect = rail.current?.getBoundingClientRect();

		return rect ? clientY < rect.top - AWAY || clientY > rect.bottom + AWAY : false;
	};
	const onPointerUp = () => {
		const { current: held } = drag;
		drag.current = null;
		setLeavingId(null);

		if (!held) {
			return;
		}

		if (held.isPress) {
			open(held.id);
		} else if (leavingId) {
			onChange(withoutColor(gradient, leavingId));
		}
	};

	const colorInFocus = () => {
		const { activeElement } = document;

		return activeElement instanceof HTMLElement && rail.current?.contains(activeElement)
			? gradient.colors.find(({ id }) => id === activeElement.dataset.color)
			: undefined;
	};
	const isColor = (target: EventTarget | null) =>
		target instanceof HTMLElement && target.dataset.color !== undefined;
	useArrows(rail, {
		name: "Move the color",
		isMeant: isColor,
		onMove: (dx) => {
			const color = colorInFocus();

			if (color) {
				onChange(withColor(gradient, color.id, { at: color.at + dx * 0.01 }));
			}
		},
	});
	const removing = hotkeyWhen(isColor, () => {
		const color = colorInFocus();

		if (color) {
			remove(color.id);
		}
	});
	useHotkeys(
		(["Delete", "Backspace"] as const).map((hotkey) => ({
			hotkey,
			callback: removing.callback,
			options: { ...removing.options, meta: { name: "Remove the color" } },
		})),
		{ target: rail },
	);

	const [usesKeys] = useState(singleKeysWork);
	const keeping = hotkeyWhen(isColor, () => {
		const color = colorInFocus();

		if (color) {
			onChange(withKept(gradient, color.id, !color.isKept));
		}
	});
	useHotkeys(
		[
			{
				hotkey: "K",
				callback: keeping.callback,
				options: { ...keeping.options, enabled: usesKeys, meta: { name: "Keep the color" } },
			},
		],
		{ target: rail },
	);

	const [darkest, lightest] = [colorAt(gradient, 0), colorAt(gradient, 1)];

	return (
		<div
			className={styles.frame}
			style={{ background: `linear-gradient(to right, ${darkest} 50%, ${lightest} 50%)` }}
		>
			{/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields. */}
			<div
				ref={rail}
				className={styles.rail}
				data-one-step=""
				role="group"
				aria-label="Colors"
				onPointerDown={onPointerDown}
				onPointerMove={onPointerMove}
				onPointerUp={onPointerUp}
				onPointerCancel={onPointerUp}
			>
				<Ramp gradient={gradient} />

				{gradient.colors.map(({ id, color, at, isKept }) => (
					<button
						key={id}
						type="button"
						className={styles.color}
						data-color={id}
						data-leaving={id === leavingId || undefined}
						data-open={id === openId || undefined}
						style={{
							left: `${at * 100}%`,
							backgroundColor: color.slice(0, 7),
							color: contrastOn(color),
						}}
						aria-label={`Color ${color}, ${Math.round(at * 100)}% along${isKept ? ", kept" : ""}`}
						aria-description={`Enter changes it, the arrow keys move it, Delete removes it${usesKeys ? `, K ${isKept ? "lets go of" : "keeps"} it` : ""}.`}
						onClick={(event) => {
							// A press with the pointer is the drag's.
							if (event.detail === 0) {
								open(id);
							}
						}}
					>
						{isKept && <Icon name="lock" size={10} />}
					</button>
				))}
			</div>

			<Popover
				anchor={anchor}
				side="top"
				align="center"
				label="Color"
				open={opened !== undefined}
				onOpenChange={(isOpen) => !isOpen && setOpenId(null)}
			>
				{opened && (
					<div className={styles.picker} data-one-step="">
						<ColorPicker
							isOpaque
							value={opened.color}
							swatches={colorsInOrder(gradient)}
							onChange={(color) =>
								onChange(withColor(gradient, opened.id, { color: color.slice(0, 7) }))
							}
						/>

						<div className={styles.actions}>
							<Button
								block
								size="sm"
								icon={opened.isKept ? "lock" : "unlock"}
								isActive={Boolean(opened.isKept)}
								hint="Stays when the others change"
								onClick={() => onChange(withKept(gradient, opened.id, !opened.isKept))}
							>
								Keep
							</Button>

							<Button
								block
								size="sm"
								icon="trash"
								disabled={!canLoseColor(gradient)}
								disabledReason="Two colors are the least"
								onClick={() => remove(opened.id)}
							>
								Remove
							</Button>
						</div>
					</div>
				)}
			</Popover>
		</div>
	);
};
