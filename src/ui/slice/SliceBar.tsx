import { useHotkey } from "@tanstack/react-hotkeys";
import { type RefObject, useDeferredValue, useLayoutEffect, useRef, useState } from "react";

import {
	PIECES_OFFERED,
	SLICE_GAPS,
	type TSlice,
	type TSlicePiece,
	type TSliceSize,
	withoutCut,
} from "#/doc/slice/slice";
import { hotkeyWhen } from "#/editor/asking/typing";
import {
	colorChoicesOf,
	colorSetIn,
	colorsOfPiece,
	colorsOfSlice,
	inColorSet,
	inColors,
	inSize,
	nameOfColors,
	nameOfPiece,
	SLICE_COLORS,
	withPiece,
} from "#/editor/slice/slices";
import type { ISliceWorld } from "#/editor/slice/sliceWorlds";

import {
	Button,
	IconButton,
	Menu,
	MenuPopup,
	MenuRadioGroup,
	MenuRadioItem,
	MenuSeparator,
	MenuTrigger,
	Popover,
	Segmented,
	Tooltip,
	useDialogInFront,
} from "../kit";
import { ColorSets } from "../patterns/settings/ColorSets";
import { ColorsInRow } from "../patterns/settings/ColorsInRow";

import { PieceTile, SliceShelf } from "./SliceShelf";
import type { TSliceNote, TSlicePicked } from "./SliceStage";

import styles from "./SliceBar.module.css";

const GAPS = [
	{ value: "none", label: "None" },
	{ value: "thin", label: "Thin" },
	{ value: "wide", label: "Wide" },
] as const;

const gapIn = ({ gap }: TSlice) =>
	gap === 0 ? "none" : gap <= (SLICE_GAPS.thin + SLICE_GAPS.wide) / 2 ? "thin" : "wide";

/** The shapes a picture comes in beside the window's own. */
const SHAPES = [
	{ value: "square", label: "Square", width: 1000, height: 1000 },
	{ value: "portrait", label: "Portrait", width: 1000, height: 1400 },
	{ value: "landscape", label: "Landscape", width: 1400, height: 1000 },
	{ value: "wide", label: "Wide", width: 1778, height: 1000 },
	{ value: "tall", label: "Tall", width: 1000, height: 1778 },
] as const;

/** Whether two sizes are the same shape, or so near that nobody would tell. */
export const isShapedAs = (one: TSliceSize, other: TSliceSize) =>
	Math.abs(Math.log((one.width / one.height) * (other.height / other.width))) < 0.05;

interface ISliceBarProps {
	slice: TSlice;
	/** The size that fills the window. */
	windowSize: TSliceSize;
	stage: RefObject<HTMLElement | null>;
	picked: TSlicePicked;
	/** What the next cut opens, where someone chose it. */
	chosen: ISliceWorld | null;
	note: TSliceNote;
	isTouch: boolean;
	/** How many of its buttons are their icons alone, where there's no room for the words. */
	compact: "none" | "some" | "all";
	/** Whether the gap is chosen in Shape's menu, which leaves the shelf room in a low and narrow window. */
	foldsGap: boolean;
	/** For a picture that's been zoomed or moved: puts it back. */
	onFit: (() => void) | null;
	onPick: (picked: TSlicePicked) => void;
	onChoose: (world: ISliceWorld | null) => void;
	onChange: (slice: TSlice) => void;
	onRandomize: () => void;
	onAnother: (piece: TSlicePiece) => void;
	onOpen: (piece: TSlicePiece) => void;
}

/** Under the picture: what's in hand in large words, every pattern on a shelf, and what there is to do. */
export const SliceBar = (props: ISliceBarProps) => {
	const { slice, picked, chosen, onChoose, onChange, onPick, stage } = props;
	const piece =
		(picked?.kind === "piece" && slice.pieces.find(({ id }) => id === picked.id)) || null;
	const [small, large] = wordsOf(props, piece);
	/** Lets go of what's picked, with the keyboard back on the picture: the button that did it is gone. */
	const letGo = () => {
		onPick(null);
		stage.current?.focus({ preventScroll: true });
	};
	const bar = useRef<HTMLDivElement>(null);
	// From here too, and after a click on a button, which gives the keyboard back to the page. The
	// picture hears it by itself, and a menu that's open closes first.
	const lettingGo = hotkeyWhen(
		(target) =>
			(picked !== null || chosen !== null) &&
			(target === document.body || !!bar.current?.contains(target as Node)),
		() => {
			onChoose(null);
			letGo();
		},
	);
	useHotkey("Escape", lettingGo.callback, {
		...lettingGo.options,
		enabled: useDialogInFront() === null,
		meta: { name: "Let go of what's picked" },
	});
	// The shelf's many tiles come after the picture that was cut, so the finger isn't kept waiting.
	const now = useRef({ slice, onChange });
	useLayoutEffect(() => {
		now.current = { slice, onChange };
	});
	const [changeNow] = useState(() => (change: (one: TSlice) => TSlice) => {
		now.current.onChange(change(now.current.slice));
	});
	const shelved = { slice: useDeferredValue(slice), piece: useDeferredValue(piece) };

	return (
		<div ref={bar} className={styles.bar}>
			<div className={styles.words} role="status">
				<p>{small}</p>

				<p className={styles.large}>{large}</p>
			</div>

			<div className={styles.shelf}>
				<SliceShelf {...shelved} chosen={chosen} onChoose={onChoose} onChange={changeNow} />
			</div>

			<div className={styles.actions}>
				{piece ? (
					<PieceActions key={piece.id} {...props} piece={piece} onLetGo={letGo} />
				) : picked ? (
					<>
						<Button
							icon="trash"
							onClick={() => {
								onChange(withoutCut(slice, picked.id));
								letGo();
							}}
						>
							Remove cut
						</Button>

						<IconButton icon="close" label="Let go of the cut" onClick={letGo} />
					</>
				) : (
					<WholeActions {...props} />
				)}
			</div>
		</div>
	);
};

const NOTHING = () => {};

/** The bar as the server sends it, before its buttons and its shelf can do anything. */
export const SliceBarAtFirst = ({ slice }: { slice: TSlice }) => (
	<div className={styles.bar}>
		<div className={styles.words}>
			<p>{AT_REST[0]}</p>

			<p className={styles.large}>{AT_REST[1]}</p>
		</div>

		<div className={styles.shelf} />

		<div className={`${styles.actions} ${styles.early}`} inert>
			<WholeActions
				slice={slice}
				windowSize={slice}
				compact="none"
				foldsGap={false}
				onFit={null}
				onChange={NOTHING}
				onRandomize={NOTHING}
			/>
		</div>
	</div>
);

/** What it says with nothing in hand. */
const AT_REST: [small: string, large: string] = [
	"Or a ring, for a round window",
	"Draw a line to cut",
];

/** The line above and the large words: what's in hand, and what to do with it. */
const wordsOf = (
	{ slice, picked, chosen, note, isTouch }: ISliceBarProps,
	piece: TSlicePiece | null,
): [small: string, large: string] => {
	if (note === "full") {
		return ["Remove a cut to make another", `${PIECES_OFFERED} pieces, no more`];
	}

	if (note === "keyboard") {
		return ["Shift turns it, B bends it, Enter cuts", "Arrows move it"];
	}

	if (note === "window") {
		return ["Plus and minus size it, Enter cuts", "Arrows move it"];
	}

	if (note === "drawing") {
		return [chosen ? chosen.name : "Something else shows", "Let go to cut"];
	}

	if (note === "moving") {
		return ["This cut", "Let go to keep it"];
	}

	if (piece) {
		const how = isTouch
			? "Drag to slide it, pinch to size it"
			: "Drag to slide it, scroll to size it";

		return [piece.pattern ? how : "This piece", nameOfPiece(piece)];
	}

	if (picked) {
		const isWindow = slice.cuts.find(({ id }) => id === picked.id)?.shape.kind === "round";

		return isWindow
			? ["Drag a dot to size it", "This window"]
			: ["Drag an end to turn it, its middle to bend it", "This cut"];
	}

	if (chosen) {
		return ["The next cut opens", chosen.name];
	}

	return AT_REST;
};

const WholeActions = ({
	slice,
	windowSize,
	compact,
	foldsGap,
	onFit,
	onChange,
	onRandomize,
}: Pick<
	ISliceBarProps,
	"slice" | "windowSize" | "compact" | "foldsGap" | "onFit" | "onChange" | "onRandomize"
>) => {
	const shape = isShapedAs(slice, windowSize)
		? "window"
		: (SHAPES.find((one) => isShapedAs(slice, one))?.value ?? "");
	const set = colorSetIn(slice);

	return (
		<>
			{onFit && <IconButton icon="fit" label="Fit picture" onClick={onFit} />}

			<Popover
				side="top"
				label="Colors"
				trigger={
					<Button aria-label="Colors">
						<span className={styles.swatches}>
							<ColorsInRow colors={set?.colors ?? colorsOfSlice(slice).slice(0, 4)} />
						</span>
					</Button>
				}
			>
				<div className={styles.sets}>
					<ColorSets
						sets={SLICE_COLORS}
						colors={set?.colors ?? []}
						label="Colors"
						onPick={(_, to) => {
							const taken = SLICE_COLORS.find(({ name }) => name === to?.name);

							if (taken) {
								onChange(inColorSet(slice, taken));
							}
						}}
					/>
				</div>
			</Popover>

			{!foldsGap && (
				<Tooltip label="Gap between the pieces">
					<span className={styles.gap}>
						<Segmented
							label="Gap"
							size="bar"
							value={gapIn(slice)}
							options={[...GAPS]}
							onChange={(value) => onChange({ ...slice, gap: SLICE_GAPS[value] })}
						/>
					</span>
				</Tooltip>
			)}

			<Menu>
				<MenuTrigger button={{ icon: "crop", isCompact: compact !== "none" }}>
					{foldsGap ? "Shape and gap" : "Shape"}
				</MenuTrigger>

				<MenuPopup side="top">
					<MenuRadioGroup
						value={shape}
						onValueChange={(value) =>
							onChange(inSize(slice, SHAPES.find((one) => one.value === value) ?? windowSize))
						}
					>
						<MenuRadioItem value="window" label="As the window" />

						{SHAPES.map(({ value, label }) => (
							<MenuRadioItem key={value} value={value} label={label} />
						))}
					</MenuRadioGroup>

					{foldsGap && (
						<>
							<MenuSeparator />

							<MenuRadioGroup
								value={gapIn(slice)}
								onValueChange={(value) => {
									const taken = GAPS.find((one) => one.value === value);

									if (taken) {
										onChange({ ...slice, gap: SLICE_GAPS[taken.value] });
									}
								}}
							>
								{GAPS.map(({ value, label }) => (
									<MenuRadioItem
										key={value}
										value={value}
										label={value === "none" ? "No gap" : `${label} gap`}
									/>
								))}
							</MenuRadioGroup>
						</>
					)}
				</MenuPopup>
			</Menu>

			<Button icon="wand" isCompact={compact === "all"} onClick={onRandomize}>
				Randomize
			</Button>
		</>
	);
};

const PieceActions = ({
	slice,
	piece,
	compact,
	onChange,
	onAnother,
	onOpen,
	onLetGo,
}: ISliceBarProps & { piece: TSlicePiece; onLetGo: () => void }) => {
	const now = colorsOfPiece(piece).join();

	return (
		<>
			<Tooltip label="Another pattern that goes with the rest">
				<Button icon="dice" isCompact={compact === "all"} onClick={() => onAnother(piece)}>
					Another
				</Button>
			</Tooltip>

			<Popover
				side="top"
				label="Colors of this piece"
				trigger={
					<Button aria-label="Colors of this piece">
						<span className={styles.swatches}>
							<ColorsInRow colors={colorsOfPiece(piece)} />
						</span>
					</Button>
				}
			>
				<div className={styles.choices}>
					{colorChoicesOf(slice, piece).map((colors) => {
						const next = inColors(piece, colors);

						return (
							<PieceTile
								key={colors.join()}
								name={nameOfColors(colors)}
								piece={next}
								isPicked={colors.join() === now}
								onPick={() => onChange(withPiece(slice, next))}
							/>
						);
					})}
				</div>
			</Popover>

			<IconButton
				icon="edit"
				label="Open in pattern generator"
				about={piece.pattern ? undefined : "It's a plain color, with no pattern to change."}
				disabled={!piece.pattern}
				onClick={() => onOpen(piece)}
			/>

			<IconButton icon="close" label="Let go of the piece" onClick={onLetGo} />
		</>
	);
};
