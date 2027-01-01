import type { TGradient } from "#/doc/gradients/gradientSchema";
import { placeIn } from "#/doc/gradients/gradientUnits";
import { stirredOn, takenHold, withBend } from "#/editor/gradients/bends";
import type { TVec } from "#/lib/math";
import type { ISize } from "#/lib/size";

import { easeInOut } from "./easing";

/** One move of a cursor over a film's picture, in the picture's pixels from its top left corner. */
export interface IMove {
	/** When it's there, in seconds of the shot. */
	from: number;
	until: number;
	to: TVec;
	/** How far it bows out to its left on the way, against how far it goes. */
	bow?: number;
	/** Whether the button is held down all the way. */
	isPressed?: boolean;
}

export interface IHand {
	start: TVec;
	moves: IMove[];
}

/** How long the cursor takes to go down and up again. */
const PRESS_SECONDS = 0.12;

const shareOf = ({ from, until }: IMove, seconds: number) =>
	Math.min(Math.max((seconds - from) / (until - from), 0), 1);

/** Where the cursor is, and whether it's pressed. */
export const handAt = ({ start, moves }: IHand, seconds: number) => {
	let at = start;
	let pressed = 0;

	for (const move of moves) {
		if (seconds < move.from - PRESS_SECONDS) {
			break;
		}

		const share = easeInOut(shareOf(move, seconds));
		const [dx, dy] = [move.to[0] - at[0], move.to[1] - at[1]];
		const out = (move.bow ?? 0) * 4 * share * (1 - share);
		at = [at[0] + dx * share + dy * out, at[1] + dy * share - dx * out];

		if (move.isPressed) {
			const down = (seconds - move.from) / PRESS_SECONDS + 1;
			const up = (move.until - seconds) / PRESS_SECONDS + 1;
			pressed = Math.max(pressed, Math.min(Math.max(Math.min(down, up), 0), 1));
		}
	}

	return { at, pressed };
};

interface IPull {
	kind?: "pull" | "stir";
	reach?: number;
}

const STEPS_A_SECOND = 120;

/** A gradient as the hand has made it by then, by the same steps a hand in the editor goes through. */
export const pulledBy =
	(gradient: TGradient, hand: IHand, size: ISize, { kind = "pull", reach = 0.9 }: IPull = {}) =>
	(seconds: number): TGradient => {
		const placeAt = (at: number) => placeIn(size.width, size.height, handAt(hand, at).at);

		return hand.moves
			.filter(({ isPressed, from }) => isPressed && from < seconds)
			.reduce((made, { from, until }) => {
				const held = takenHold(made, placeAt(from), reach, kind);
				const end = Math.min(until, seconds);

				if (kind === "pull") {
					const [toX, toY] = placeAt(end);

					return withBend(held.gradient, held.id, { toX, toY });
				}

				const steps = Math.ceil((end - from) * STEPS_A_SECOND);

				return Array.from({ length: steps }).reduce<TGradient>(
					(stirred, _, i) =>
						stirredOn(stirred, held.id, placeAt(Math.min(from + (i + 1) / STEPS_A_SECOND, end))),
					held.gradient,
				);
			}, gradient);
	};

/** An arrow, its tip where it points. */
const ARROW = "M0 0V21.5L5.2 16.6L8.6 24.4L12.4 22.8L9 15.2H16Z";
const ARROW_SIZE = 3.1;

export const drawCursor = (
	ctx: CanvasRenderingContext2D,
	hand: IHand,
	seconds: number,
	opacity = 1,
) => {
	const { at, pressed } = handAt(hand, seconds);
	ctx.save();
	ctx.translate(...at);

	if (pressed > 0) {
		ctx.globalAlpha = pressed * opacity;
		ctx.beginPath();
		ctx.arc(0, 0, 30 + 16 * (1 - pressed), 0, Math.PI * 2);
		ctx.fillStyle = "rgb(255 255 255 / 0.22)";
		ctx.fill();
		ctx.lineWidth = 3;
		ctx.strokeStyle = "rgb(255 255 255 / 0.9)";
		ctx.stroke();
	}

	ctx.globalAlpha = opacity;
	const size = ARROW_SIZE * (1 - 0.1 * pressed);
	ctx.scale(size, size);
	const arrow = new Path2D(ARROW);
	ctx.lineJoin = "round";
	ctx.lineWidth = 2.6;
	ctx.strokeStyle = "#101010";
	ctx.stroke(arrow);
	ctx.fillStyle = "#ffffff";
	ctx.fill(arrow);
	ctx.restore();
};
