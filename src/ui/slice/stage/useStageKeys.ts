import { useHotkeys } from "@tanstack/react-hotkeys";
import type { RefObject } from "react";

import type { IPlacedSlice } from "#/doc/slice/placedSlice";
import { withoutCut } from "#/doc/slice/planningCut";
import { bulgeOf, type TCutShape, type TSlice } from "#/doc/slice/sliceSchema";
import { hotkeyWhen } from "#/editor/asking/typing";
import { add, degToRad, distance, lerpVec, scale, sub, type TVec } from "#/lib/math";
import { useArrows } from "#/ui/kit";

import type { IKeyLine, TLine, TSliceNote, TSlicePicked } from "./inHand";
import { withSized, withSlid } from "./laidPieces";
import type { TCutting } from "./useCutting";
import type { TInHand } from "./useInHand";

/** What an arrow key moves a line by, as a share of the picture's shorter side, and turns it by. */
const NUDGE = 0.02;
const NUDGE_TURN = 3;
/** How wide a window the keys make is at the least, as a share of the picture's shorter side. */
const LEAST_WIDE = 0.12;
/** What B makes of a line in hand, one after the other. */
const BENDS: TCutShape[] = [
	{ kind: "straight" },
	{ kind: "bent", bulge: 0.2 },
	{ kind: "bent", bulge: -0.2 },
	{ kind: "round" },
];

interface IStageKeys {
	stage: RefObject<HTMLDivElement | null>;
	slice: TSlice;
	placed: IPlacedSlice;
	picked: TSlicePicked;
	keyLine: IKeyLine | null;
	setKeyLine: (line: IKeyLine | null) => void;
	held: TInHand;
	cutting: TCutting;
	isFull: boolean;
	/** Shows the picture as the keys have made it, a step to undo once they rest. */
	hold: (slice: TSlice) => void;
	drop: () => void;
	onPick: (picked: TSlicePicked) => void;
	onChange: (slice: TSlice) => void;
	onSay: (note: TSliceNote) => void;
}

const noteOf = (shape?: TCutShape) => (shape?.kind === "round" ? "window" : "keyboard");

/** The line a cut by the keys starts as: across the longer way, a little askew. */
const firstLine = ({ width, height }: TSlice): TLine =>
	height > width
		? [
				[0, height * 0.45],
				[width, height * 0.55],
			]
		: [
				[width * 0.58, 0],
				[width * 0.42, height],
			];

const turned = ([from, to]: TLine, degrees: number): TLine => {
	const middle = lerpVec(from, to, 0.5);
	const [across, down] = sub(to, middle);
	const turn = degToRad(degrees);
	const half: TVec = [
		across * Math.cos(turn) - down * Math.sin(turn),
		across * Math.sin(turn) + down * Math.cos(turn),
	];

	return [sub(middle, half), add(middle, half)];
};

/** Everything the mouse can do on the picture, from the keyboard. */
export const useStageKeys = ({
	stage,
	slice,
	placed,
	picked,
	keyLine,
	setKeyLine,
	held: { gesture, hand, moveCut, pickedPiece },
	cutting: { begin, cutBy },
	isFull,
	hold,
	drop,
	onPick,
	onChange,
	onSay,
}: IStageKeys) => {
	const short = Math.min(slice.width, slice.height);

	const takeLine = (cutId: string | null) => {
		const known = placed.cuts.find(({ cut }) => cut.id === cutId);
		begin(null);
		setKeyLine({
			cutId,
			line: known?.ends ?? firstLine(slice),
			shape: known?.shape ?? { kind: "straight" },
		});
		onSay(isFull && !cutId ? "full" : noteOf(known?.shape));
	};
	const letGo = () => {
		setKeyLine(null);
		drop();
	};

	const pickNext = (by: number) => {
		const all: NonNullable<TSlicePicked>[] = [
			...slice.pieces.map(({ id }) => ({ kind: "piece" as const, id })),
			...slice.cuts.map(({ id }) => ({ kind: "cut" as const, id })),
		];
		const at = all.findIndex(({ id }) => id === picked?.id);
		const to = at < 0 ? (by > 0 ? 0 : all.length - 1) : at + Math.sign(by);
		onPick(all[(to + all.length) % all.length]);
	};
	const moveLine = (line: IKeyLine, [dx, dy]: TVec, isTurned: boolean) => {
		if (isTurned && line.shape.kind === "round") {
			// A window has no angle.
			return;
		}

		const [from, to] = line.line;
		const by: TVec = [dx * NUDGE * short, dy * NUDGE * short];
		const moved: TLine = isTurned
			? turned(line.line, Math.sign(dx + dy) * NUDGE_TURN)
			: [add(from, by), add(to, by)];
		const isOver = [moved[0], moved[1], lerpVec(moved[0], moved[1], 0.5)].some(
			([x, y]) => x >= 0 && y >= 0 && x <= slice.width && y <= slice.height,
		);

		if (line.cutId ? moveCut(line.cutId, moved, line.shape) : isOver) {
			setKeyLine({ ...line, line: moved });
		}
	};
	useArrows(stage, {
		name: "Move cut",
		onMove: (dx, dy, event) => {
			const pickedOne = pickedPiece();

			if (keyLine) {
				moveLine(keyLine, [dx, dy], event.shiftKey);
			} else if (event.shiftKey && pickedOne) {
				hold(withSlid(slice, pickedOne, [dx * NUDGE * short, dy * NUDGE * short]));
			} else {
				pickNext(dx + dy);
			}
		},
	});

	const sizeWindow = ({ cutId, line, shape }: IKeyLine, by: number) => {
		const middle = lerpVec(line[0], line[1], 0.5);
		const sized = line.map((end) => add(middle, scale(sub(end, middle), by))) as TLine;
		const wide = distance(...sized) / short;

		if (cutId ? moveCut(cutId, sized, shape) : wide > LEAST_WIDE && wide < 1) {
			setKeyLine({ cutId, shape, line: sized });
		}
	};
	const sizeBy = (by: number) => {
		if (keyLine?.shape.kind === "round") {
			sizeWindow(keyLine, by);

			return;
		}

		const now = pickedPiece();

		if (now && !keyLine) {
			const { outline } = now;
			const middle = outline.reduce((sum, spot) => add(sum, scale(spot, 1 / outline.length)), [
				0, 0,
			] as TVec);
			hold(withSized(slice, now, by, middle));
		}
	};
	const bend = () => {
		if (!keyLine) {
			return;
		}

		const { cutId, shape, line } = keyLine;

		if (cutId && shape.kind === "round") {
			return;
		}

		// One that's there already stays a line or a window.
		const bends = BENDS.filter(({ kind }) => !cutId || kind !== "round");
		const at = bends.findIndex(
			(one) => one.kind === shape.kind && Math.sign(bulgeOf(one)) === Math.sign(bulgeOf(shape)),
		);
		const to = bends[(at + 1) % bends.length];

		if (!cutId || moveCut(cutId, line, to)) {
			setKeyLine({ cutId, line, shape: to });
			onSay(noteOf(to));
		}
	};
	const cut = () => {
		if (!keyLine) {
			takeLine(picked?.kind === "cut" ? picked.id : null);

			return;
		}

		if (!keyLine.cutId) {
			cutBy(keyLine, false);
		} else if (hand.current.slice) {
			onChange(hand.current.slice);
		}

		letGo();
	};
	const goBack = () => {
		if (gesture.current) {
			drop();
		} else if (keyLine) {
			letGo();
		} else {
			onPick(null);
		}
	};
	const remove = () => {
		if (picked?.kind === "cut") {
			letGo();
			onChange(withoutCut(slice, picked.id));
			onPick(null);
		}
	};

	const keys = [
		{ hotkey: "B" as const, name: "Bend cut", run: bend },
		{ hotkey: "=" as const, name: "Pattern or window larger", run: () => sizeBy(1.1) },
		{ hotkey: "-" as const, name: "Pattern or window smaller", run: () => sizeBy(1 / 1.1) },
		{ hotkey: "Enter" as const, name: "Cut with the keyboard", run: cut },
		{ hotkey: "Escape" as const, name: "Let go of a cut", run: goBack },
		{ hotkey: "Delete" as const, name: "Remove cut", run: remove },
		{ hotkey: "Backspace" as const, name: "Remove cut", run: remove },
	];
	const onStage = (target: EventTarget | null) => target === stage.current;
	useHotkeys(
		keys.map(({ hotkey, name, run }) => {
			const { callback, options } = hotkeyWhen(onStage, run);

			return { hotkey, callback, options: { ...options, meta: { name } } };
		}),
		{ target: stage },
	);
};
