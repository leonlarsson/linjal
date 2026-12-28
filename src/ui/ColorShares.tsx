import { useHotkeys } from "@tanstack/react-hotkeys";
import { type PointerEvent as ReactPointerEvent, useRef } from "react";

import { contrastOn } from "#/lib/color";
import { Field, IconButton, Tooltip } from "#/ui/kit";

import styles from "./ColorShares.module.css";

/** The least share a colour is dragged down to, so it can still be taken hold of. */
const LEAST = 0.02;

interface IColorSharesProps {
	colors: string[];
	/** Each colour's share, adding up to 1 (`sharesOf()`). */
	shares: number[];
	/** Whether all are alike, so there's nothing to even out. */
	isEven: boolean;
	/** Why the pattern doesn't go by them, when it doesn't: shown on the strip, in a few words and in full. */
	whyNot: { label: string; detail: string } | null;
	onChange: (shares: number[]) => void;
	onEven: () => void;
}

/**
 * How much of a pattern each colour takes, as one strip split into the colours in order: a drag
 * on the line between two colours gives one what the other gives up, as the stops of a gradient
 * move, with hard edges.
 */
export const ColorShares = ({
	colors,
	shares,
	isEven,
	whyNot,
	onChange,
	onEven,
}: IColorSharesProps) => {
	const isDisabled = whyNot !== null;

	return (
		<Field
			label="Shares"
			hint="How much of the pattern each color takes. Drag the line between two colors to give one more of it."
			disabled={isDisabled}
			action={
				<IconButton
					icon="reset"
					label="Even shares"
					size="sm"
					disabled={isDisabled || isEven}
					onClick={onEven}
				/>
			}
		>
			{whyNot ? (
				// Greyed: the colours faint, and why, so it never just looks broken.
				<Tooltip label={whyNot.detail}>
					<div className={styles.strip} data-disabled data-why-not>
						{colors.map((color, index) => (
							<span
								// biome-ignore lint/suspicious/noArrayIndexKey: the colours are a list by place, as in the rows above
								key={index}
								className={styles.part}
								style={{ flexGrow: shares[index], background: color }}
							/>
						))}

						<span className={styles.whyNot}>{whyNot.label}</span>
					</div>
				</Tooltip>
			) : (
				<div className={styles.strip}>
					{colors.map((color, index) => (
						<span
							// biome-ignore lint/suspicious/noArrayIndexKey: the colours are a list by place, as in the rows above
							key={index}
							className={styles.part}
							style={{ flexGrow: shares[index], background: color, color: contrastOn(color) }}
						>
							{shares[index] >= 0.1 ? `${Math.round(shares[index] * 100)}%` : ""}
						</span>
					))}

					{colors.slice(0, -1).map((_, index) => (
						<Divider
							// biome-ignore lint/suspicious/noArrayIndexKey: one between each two colours, by place
							key={index}
							index={index}
							shares={shares}
							isDisabled={isDisabled}
							onChange={onChange}
						/>
					))}
				</div>
			)}
		</Field>
	);
};

interface IDividerProps {
	/** It's between colour `index` and the next. */
	index: number;
	shares: number[];
	isDisabled: boolean;
	onChange: (shares: number[]) => void;
}

/** The line between two colours of the strip, dragged or stepped with the arrow keys. */
const Divider = ({ index, shares, isDisabled, onChange }: IDividerProps) => {
	const line = useRef<HTMLDivElement>(null);
	// A drag outlives the render it began in, so it reads the shares as they are now from here.
	const latest = useRef({ shares, onChange });
	latest.current = { shares, onChange };
	const at = shares.slice(0, index + 1).reduce((sum, one) => sum + one, 0);
	/** Puts the line at `to` along the strip, between the two colours' far edges. */
	const moveTo = (to: number) => {
		const now = latest.current.shares;
		const from = now.slice(0, index).reduce((sum, one) => sum + one, 0);
		const pair = now[index] + now[index + 1];
		const left = Math.min(
			Math.max(to - from, Math.min(LEAST, pair / 2)),
			pair - Math.min(LEAST, pair / 2),
		);
		latest.current.onChange(
			now.map((one, other) => (other === index ? left : other === index + 1 ? pair - left : one)),
		);
	};
	const nudge = (by: number) => {
		const now = latest.current.shares;
		moveTo(now.slice(0, index + 1).reduce((sum, one) => sum + one, 0) + by);
	};
	useHotkeys(
		[
			{
				hotkey: "ArrowLeft",
				callback: () => nudge(-0.01),
				options: { meta: { name: "Give the left color less" } },
			},
			{
				hotkey: "ArrowRight",
				callback: () => nudge(0.01),
				options: { meta: { name: "Give the left color more" } },
			},
			{
				hotkey: "Shift+ArrowLeft",
				callback: () => nudge(-0.1),
				options: { meta: { name: "Give the left color much less" } },
			},
			{
				hotkey: "Shift+ArrowRight",
				callback: () => nudge(0.1),
				options: { meta: { name: "Give the left color much more" } },
			},
		],
		{ target: line, enabled: !isDisabled },
	);
	const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
		const strip = line.current?.parentElement;

		if (isDisabled || !strip) {
			return;
		}

		event.preventDefault();
		line.current?.focus();
		const box = strip.getBoundingClientRect();
		const follow = (move: PointerEvent) => moveTo((move.clientX - box.left) / box.width);
		const stop = () => {
			window.removeEventListener("pointermove", follow);
			window.removeEventListener("pointerup", stop);
			window.removeEventListener("pointercancel", stop);
		};
		window.addEventListener("pointermove", follow);
		window.addEventListener("pointerup", stop);
		window.addEventListener("pointercancel", stop);
	};

	return (
		<div
			ref={line}
			className={styles.divider}
			style={{ left: `${at * 100}%` }}
			role="slider"
			tabIndex={isDisabled ? -1 : 0}
			aria-label={`Between color ${index + 1} and color ${index + 2}`}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={Math.round(shares[index] * 100)}
			aria-valuetext={`Color ${index + 1} ${Math.round(shares[index] * 100)}%, color ${index + 2} ${Math.round(shares[index + 1] * 100)}%`}
			aria-disabled={isDisabled || undefined}
			onPointerDown={onPointerDown}
		/>
	);
};
