import { numberOf } from "#/doc/svg/compact/shortPaths";
import { type TVec } from "#/lib/math";

import { isSameMove, takenApart } from "../moves";
import { type INode, node, saidOnce } from "../nodes";
import { Rows } from "../tracks";

import { MotionPaints } from "./motionPaints";
import { decimalsFor } from "./precision";
import { everyRow, type IUnit, isStillAt, shifted, type TWork } from "./written";

/** What only moves, turns or grows, written as that instead of as other paths. */
export class MotionMoves extends MotionPaints {
	protected runsOf(units: IUnit[]): IUnit[][] {
		const runs: IUnit[][] = [];

		for (const unit of units) {
			const run = runs[runs.length - 1];
			const lead = run?.[0];

			if (
				lead &&
				!lead.staysOut &&
				!unit.staysOut &&
				(lead.move && unit.move
					? lead.from === unit.from &&
						isSameMove(
							lead.move,
							unit.move,
							unit.places,
							this.tolerance / 3,
							(at) => !unit.isSeen[at + unit.from],
						)
					: lead.move === unit.move)
			) {
				run.push(unit);
			} else {
				runs.push([unit]);
			}
		}

		return runs;
	}

	protected *allBuilt(units: IUnit[]): TWork<INode[]> {
		const all: INode[] = [];

		for (const unit of units) {
			all.push(...(yield* unit.build()));
		}

		return all;
	}

	protected *allMoved(runs: IUnit[][]): TWork<INode[]> {
		const all: INode[] = [];

		for (const run of runs) {
			all.push(...(yield* this.movedTogether(run)));
		}

		return all;
	}

	protected *movedTogether(run: IUnit[]): TWork<INode[]> {
		const [{ move, from }] = run;
		const inside = saidOnce(yield* this.allBuilt(run));

		if (!move) {
			return inside;
		}

		const isUnseen = (at: number) => run.every((unit) => !unit.isSeen[at + from]);

		return yield* this.moved(
			move,
			from,
			run.flatMap((unit) => unit.places),
			isUnseen,
			inside,
		);
	}

	protected *moved(
		move: Rows,
		from: number,
		places: TVec[],
		isUnseen: (at: number) => boolean,
		inside: INode[],
	): TWork<INode[]> {
		const decimals = decimalsFor(this.tolerance);
		const turn = takenApart(move, isUnseen, decimals);
		const { pivot } = turn;
		const [px, py] = pivot;
		let most = 0;

		for (let at = 0; at < turn.sizes.stored; at++) {
			if (!isUnseen(at) || turn.sizes.isStill) {
				most = Math.max(most, ...turn.sizes.row(at).map(Math.abs));
			}
		}

		const reach = Math.max(...places.map(([x, y]) => Math.hypot(x - px, y - py)), 1);
		const times = { times: this.times, isUnseen };
		const grows = !isStillAt(turn.sizes, 1, {
			...times,
			tolerance: (this.tolerance * 0.2) / reach,
		});
		const angleTolerance =
			((this.tolerance * (grows ? 0.35 : 0.45)) / (reach * most)) * (180 / Math.PI);
		const turns = !isStillAt(turn.angles, 0, { ...times, tolerance: angleTolerance });
		const leans =
			turn.leans && !isStillAt(turn.leans, 0, { ...times, tolerance: angleTolerance })
				? turn.leans
				: null;
		const isFromPivot = grows || leans !== null;
		const pairText = (pair: ArrayLike<number>, digits: number) =>
			`${numberOf(pair[0], digits)} ${numberOf(pair[1], digits)}`;
		const angleDecimals = decimalsFor(angleTolerance);
		const center = isFromPivot || (px === 0 && py === 0) ? "" : ` ${pairText(pivot, decimals)}`;
		const ways: {
			type: string;
			usual: string;
			rows: Rows;
			tolerance: number;
			textOf: (row: ArrayLike<number>) => string;
		}[] = [];
		ways.push({
			type: "translate",
			usual: "0 0",
			rows: isFromPivot ? shifted(turn.places, pivot) : turn.places,
			tolerance: this.tolerance * (turns || grows || leans ? 0.45 : 0.7),
			textOf: (row) => pairText(row, decimals),
		});

		if (turns) {
			ways.push({
				type: "rotate",
				usual: `0${center}`,
				rows: turn.angles,
				tolerance: angleTolerance,
				textOf: (row) => `${numberOf(row[0], angleDecimals)}${center}`,
			});
		}

		if (leans) {
			ways.push({
				type: "skewX",
				usual: "0",
				rows: leans,
				tolerance: angleTolerance,
				textOf: (row) => numberOf(row[0], angleDecimals),
			});
		}

		if (grows) {
			const allowed = (this.tolerance * 0.35) / reach;
			const digits = decimalsFor(allowed);
			const isEven = everyRow(turn.sizes, (row) => Math.abs(row[0] - row[1]) < allowed / 4);
			ways.push({
				type: "scale",
				usual: "1",
				rows: turn.sizes,
				tolerance: allowed,
				textOf: (row) => (isEven ? numberOf(row[0], digits) : pairText(row, digits)),
			});
		}

		const steps: { type: string; usual: string; first: string; motion: string }[] = [];

		for (const { type, usual, rows, tolerance, textOf } of ways) {
			const what = `animateTransform attributeName="transform" type="${type}"`;
			const said = this.fitted(what, rows, from, tolerance, isUnseen, (all) => all.map(textOf));
			steps.push({ type, usual, ...said });
			yield;
		}

		let drawn = inside;

		if (isFromPivot && (px !== 0 || py !== 0)) {
			drawn = [node("g", [["transform", `translate(${pairText([-px, -py], decimals)})`]], inside)];
		}

		return steps
			.filter(({ motion, first, usual }) => motion || first !== usual)
			.reduceRight(
				(within, { type, usual, first, motion }) => [
					node(
						"g",
						first === usual ? [] : [["transform", `${type}(${first})`]],
						within,
						motion ? [motion] : [],
					),
				],
				drawn,
			);
	}
}
