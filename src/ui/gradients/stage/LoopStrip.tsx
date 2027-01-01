import { useEffect, useRef } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { announce } from "#/editor/asking/announce";
import {
	isLoopFull,
	mostSecondsAt,
	rowOf,
	secondsIn,
	withAnother,
	withInHand,
	withMovedTo,
	withoutInHand,
	withSecondsAt,
	withSpeedAt,
} from "#/editor/gradients/loop";
import { nameOfGradient } from "#/editor/gradients/readyGradients";
import { clamp } from "#/lib/math";

import { Button, IconButton, PictureTile, useArrows, useKeepsFocus } from "../../kit";
import { SmallGradient } from "../SmallGradient";

import { MotionInLoop } from "./MotionInLoop";
import { useCardDrag } from "./useCardDrag";
import { useShownInLoop } from "./useShownInLoop";

import styles from "./LoopStrip.module.css";

interface ILoopStripProps {
	gradient: TGradient;
	onChange: (gradient: TGradient) => void;
	/** Another of them taken in hand, which changes nothing in the picture. */
	onTurn: (gradient: TGradient) => void;
	/** The same loop with one of it faster, there for longer or at another place, only to see as it plays. */
	onMotion: (gradient: TGradient) => void;
	isPlaying: boolean;
	/** How far round the loop it is. */
	timeNow: () => number | undefined;
	/** Shows the variations of the one in hand. */
	onVary: () => void;
}

/** The gradients a loop goes through, over the picture: one is in hand, and there's room for more. */
export const LoopStrip = ({
	gradient,
	onChange,
	onTurn,
	onMotion,
	isPlaying,
	timeNow,
	onVary,
}: ILoopStripProps) => {
	const shown = useShownInLoop(gradient, isPlaying, timeNow);
	const strip = useRef<HTMLDivElement>(null);
	const bar = useRef<HTMLDivElement>(null);
	useKeepsFocus(bar, "button");
	const row = rowOf(gradient);
	const seconds = secondsIn(gradient);
	useEffect(() => {
		// On a phone there's no room for all of them.
		strip.current?.children[gradient.place]?.scrollIntoView({ block: "nearest" });
	}, [gradient.place, row.length]);
	const move = (from: number, to: number) => onMotion(withMovedTo(gradient, from, to));
	const { dragged, styleOf, onPointerDown, onClickCapture } = useCardDrag(strip, move);
	const tiles = () => [...(strip.current?.querySelectorAll("[data-tile] button") ?? [])];
	useArrows(strip, {
		name: "Move in the loop",
		isMeant: (focused) => tiles().includes(focused),
		onMove: (dx) => {
			const from = tiles().indexOf(document.activeElement as Element);
			const to = clamp(from + dx, 0, row.length - 1);

			if (to !== from) {
				move(from, to);
				announce(`Moved to ${to + 1} of ${row.length}`);
				requestAnimationFrame(() => (tiles()[to] as HTMLElement).focus());
			}
		},
	});
	const isFull = isLoopFull(gradient);
	const add = () => onChange(withAnother(gradient));

	if (row.length === 1) {
		return (
			<div ref={bar} className={styles.strip}>
				<Button variant="ghost" icon="plus" onClick={add}>
					Add to loop
				</Button>

				<Button variant="ghost" icon="shapes" onClick={onVary}>
					Variations
				</Button>
			</div>
		);
	}

	return (
		<div ref={bar} className={styles.strip} role="toolbar" aria-label="Loop">
			<div
				ref={strip}
				className={styles.row}
				data-moving={dragged !== null || undefined}
				onClickCapture={onClickCapture}
			>
				{row.map((one, place) => {
					const name = `${place + 1}: ${nameOfGradient(one)}`;

					return (
						<div
							// biome-ignore lint/suspicious/noArrayIndexKey: its place is all that's its own.
							key={place}
							className={styles.card}
							data-shown={place === shown || undefined}
							data-dragged={place === dragged || undefined}
							style={styleOf(place)}
						>
							<div
								className={styles.tile}
								data-tile=""
								onPointerDown={(event) => onPointerDown(event, place)}
							>
								<PictureTile
									hidesName
									name={nameOfGradient(one)}
									about="Drag to reorder"
									label={name}
									isPicked={place === gradient.place}
									onPick={() => onTurn(withInHand(gradient, place))}
								>
									<span className={styles.picture}>
										<SmallGradient gradient={one} width={144} height={84} />
									</span>
								</PictureTile>
							</div>

							<MotionInLoop
								seconds={seconds[place]}
								most={mostSecondsAt(gradient, place)}
								speed={one.speed}
								name={name}
								onSeconds={(wanted) => onMotion(withSecondsAt(gradient, place, wanted))}
								onSpeed={(speed) => onMotion(withSpeedAt(gradient, place, speed))}
							/>
						</div>
					);
				})}
			</div>

			<IconButton
				icon="plus"
				label="Add to loop"
				disabled={isFull}
				about={isFull ? `${row.length} are the most` : undefined}
				onClick={add}
			/>

			<IconButton
				icon="trash"
				label="Remove from loop"
				onClick={() => onChange(withoutInHand(gradient))}
			/>

			<IconButton icon="shapes" label="Variations" onClick={onVary} />
		</div>
	);
};
