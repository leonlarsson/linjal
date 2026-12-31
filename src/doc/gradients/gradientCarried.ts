import { add, rotate, scale, sub, type TVec } from "#/lib/math";

import { STEP_NUMBERS } from "./gradientBends";
import { BEND_KINDS } from "./gradientSchema";

const PULL = BEND_KINDS.indexOf("pull");

/**
 * Where a place of the picture goes by all that was done to it, step by step as `bendSteps()` has them.
 * It's what `bendShader.ts` undoes, done again. Drops don't move what lies over the picture.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const carriedAlong = (steps: ArrayLike<number>) => {
	const [stir, comb, drop, ripple] = [1, 2, 3, 4];
	const count = steps.length / 8;
	const inBlock = 16;
	/** Where so many steps after each other do anything: a stir does only near where it goes. */
	const blocks = Array.from({ length: Math.ceil(count / inBlock) }, (_, block) => {
		const around = [
			Number.POSITIVE_INFINITY,
			Number.POSITIVE_INFINITY,
			Number.NEGATIVE_INFINITY,
			Number.NEGATIVE_INFINITY,
		];

		for (let at = block * inBlock * 8; at < Math.min((block + 1) * inBlock, count) * 8; at += 8) {
			const far = steps[at + 7] === stir ? steps[at + 4] * 3.2 : Number.POSITIVE_INFINITY;

			for (const axis of [0, 1]) {
				const [from, to] = [steps[at + axis], steps[at + axis + 2]];
				around[axis] = Math.min(around[axis], from - far, to - far);
				around[axis + 2] = Math.max(around[axis + 2], from + far, to + far);
			}
		}

		return around;
	});

	return ([startX, startY]: TVec): TVec => {
		let [x, y] = [startX, startY];

		for (let i = 0; i < count; i++) {
			if (i % inBlock === 0) {
				const [left, low, right, high] = blocks[i / inBlock];

				if (x < left || x > right || y < low || y > high) {
					i += inBlock - 1;
					continue;
				}
			}

			const at = i * 8;
			const fromX = steps[at];
			const fromY = steps[at + 1];
			const movedX = steps[at + 2] - fromX;
			const movedY = steps[at + 3] - fromY;
			const reach = steps[at + 4];
			const kind = steps[at + 7];

			if (kind === stir) {
				const fromMidX = x - fromX - movedX / 2;
				const fromMidY = y - fromY - movedY / 2;
				const far = reach * reach;

				if (fromMidX * fromMidX + fromMidY * fromMidY > 9 * far) {
					continue;
				}

				const speed = Math.max(movedX * movedX + movedY * movedY, 1e-12);
				let goneX = 0;
				let goneY = 0;

				// How far it flows is looked up halfway there, which is closed in on.
				for (let pass = 0; pass < 3; pass++) {
					const offX = fromMidX + goneX / 2;
					const offY = fromMidY + goneY / 2;
					const beside = offY * movedX - offX * movedY;
					const ahead = offX * movedX + offY * movedY;
					const near = Math.exp(-(offX * offX + offY * offY) / far);
					const back = (2 * beside) / (far * speed);
					goneX = near * (movedX - back * (beside * movedX + ahead * movedY));
					goneY = near * (movedY - back * (beside * movedY - ahead * movedX));
				}

				x += goneX;
				y += goneY;
			} else if (kind === comb) {
				const long = Math.max(Math.hypot(movedX, movedY), 1e-6);
				const beside = ((y - fromY) * movedX - (x - fromX) * movedY) / long;
				const share = beside / reach + 0.5;
				const off = Math.abs(share - Math.floor(share) - 0.5) * 2;
				const goes = -0.3 + 1.3 * Math.exp((-3.2 * off * off) / (off + 0.18));
				x += movedX * goes;
				y += movedY * goes;
			} else if (kind === ripple) {
				const [offX, offY] = [x - fromX, y - fromY];
				const far = Math.max(Math.hypot(offX, offY), 1e-4);
				let gone = 0;

				for (let pass = 0; pass < 3; pass++) {
					const off = (far + gone - steps[at + 2]) / reach;
					const by = Math.min(Math.max((far + gone) / reach, 0), 1);
					gone = steps[at + 3] * Math.exp(-off * off) * by * by * (3 - 2 * by);
				}

				x += (offX / far) * gone;
				y += (offY / far) * gone;
			} else if (kind !== drop) {
				const [turn, growth] = [steps[at + 5], steps[at + 6]];
				const wide = (reach + 0.75 * Math.hypot(movedX, movedY)) ** 2;
				const [offX, offY] = [x - fromX, y - fromY];
				// How much of it a place goes along with depends on where it ends up, so that's closed in on.
				let [low, high] = [0, 1];

				for (let pass = 0; pass < 18; pass++) {
					const near = (low + high) / 2;
					const left = (offX - movedX * (1 - near)) ** 2 + (offY - movedY * (1 - near)) ** 2;
					const isMore = Math.exp((-Math.exp(2 * growth * near) * left) / wide) > near;
					[low, high] = isMore ? [near, high] : [low, near];
				}

				const near = (low + high) / 2;
				const [atX, atY] = [offX - movedX * (1 - near), offY - movedY * (1 - near)];
				const [cos, sin] = [Math.cos(turn * near), Math.sin(turn * near)];
				const grown = Math.exp(growth * near);
				x = steps[at + 2] + grown * (cos * atX - sin * atY);
				y = steps[at + 3] + grown * (sin * atX + cos * atY);
			}
		}

		return [x, y];
	};
};

/** Where a place was before all that hands did, so what's drawn on a bent picture stays under the hand. */
export const takenBack = (steps: Float32Array<ArrayBuffer>) => {
	const count = steps.length / STEP_NUMBERS;
	const undoing = Array.from({ length: count }, (_, i) => {
		const step = steps.slice(i * STEP_NUMBERS, (i + 1) * STEP_NUMBERS);
		const [fromX, fromY, toX, toY, reach, turn, growth, kind] = step;

		if (kind !== PULL) {
			return carriedAlong([toX, toY, fromX, fromY, reach, turn, growth, kind]);
		}

		const [from, to]: [TVec, TVec] = [
			[fromX, fromY],
			[toX, toY],
		];
		const moved = sub(to, from);
		const wide = (reach + 0.75 * Math.hypot(...moved)) ** 2;

		return (place: TVec): TVec => {
			const off = sub(place, to);
			const near = Math.exp(-(off[0] ** 2 + off[1] ** 2) / wide);

			return sub(
				add(to, scale(rotate(off, -turn * near), Math.exp(-growth * near))),
				scale(moved, near),
			);
		};
	}).reverse();

	return (place: TVec) => undoing.reduce((at, undo) => undo(at), place);
};
