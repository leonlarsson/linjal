import { useMemo, useState } from "react";

import {
	SLICE_GAPS,
	type TSlice,
	type TSlicePiece,
	type TSliceSize,
	withoutCut,
} from "#/doc/slice";
import {
	colorChoicesOf,
	colorSetIn,
	colorsOfPiece,
	inColorSet,
	inColors,
	lookIn,
	nameOfColors,
	SLICE_COLORS,
	SLICE_LOOKS,
	withLook,
	withPiece,
} from "#/editor/slices";

import {
	Button,
	IconButton,
	Menu,
	MenuPopup,
	MenuRadioGroup,
	MenuRadioItem,
	MenuTrigger,
	PictureTile,
	Popover,
	Segmented,
	Tooltip,
} from "../kit";

import { SlicePicture } from "./SlicePicture";
import type { TSlicePicked } from "./SliceStage";

import styles from "./SliceTools.module.css";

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

interface ISliceToolsProps {
	slice: TSlice;
	/** The size that fills the window. */
	windowSize: TSliceSize;
	picked: TSlicePicked;
	onPick: (picked: TSlicePicked) => void;
	onChange: (slice: TSlice) => void;
	onRandomize: () => void;
	onAnother: (piece: TSlicePiece) => void;
	onOpen: (piece: TSlicePiece) => void;
	/** Its buttons' icons alone, where there's no room for the words. */
	isCompact: boolean;
}

/** What there is to do with the picture, or with the piece or cut that's picked, in the line under it. */
export const SliceTools = (props: ISliceToolsProps) => {
	const { slice, picked } = props;
	const piece = picked?.kind === "piece" && slice.pieces.find(({ id }) => id === picked.id);
	if (piece) {
		return <PieceTools key={piece.id} {...props} piece={piece} />;
	}
	return picked?.kind === "cut" ? (
		<CutTools {...props} cutId={picked.id} />
	) : (
		<WholeTools {...props} />
	);
};

const WholeTools = ({ slice, windowSize, onChange, onRandomize, isCompact }: ISliceToolsProps) => {
	const shape = isShapedAs(slice, windowSize)
		? "window"
		: (SHAPES.find((one) => isShapedAs(slice, one))?.value ?? "");
	return (
		<>
			<Tooltip label="A whole new picture, cut for you">
				<Button icon="wand" onClick={onRandomize}>
					Randomize
				</Button>
			</Tooltip>

			<ColorsPopover slice={slice} onChange={onChange} isCompact={isCompact} />

			<Menu>
				<MenuTrigger button={{ icon: "crop", isCompact }}>Shape</MenuTrigger>

				<MenuPopup side="top">
					<MenuRadioGroup
						value={shape}
						onValueChange={(value) => {
							const to = SHAPES.find((one) => one.value === value) ?? windowSize;
							onChange({ ...slice, width: to.width, height: to.height });
						}}
					>
						<MenuRadioItem value="window" label="As the window" />

						{SHAPES.map(({ value, label }) => (
							<MenuRadioItem key={value} value={value} label={label} />
						))}
					</MenuRadioGroup>
				</MenuPopup>
			</Menu>

			<span className={styles.gap}>
				<span className={styles.label} id="slice-gap">
					Gap
				</span>

				<Segmented
					labelledBy="slice-gap"
					size="bar"
					value={gapIn(slice)}
					options={[...GAPS]}
					onChange={(value) => onChange({ ...slice, gap: SLICE_GAPS[value] })}
				/>
			</span>
		</>
	);
};

type TColorsPopoverProps = Pick<ISliceToolsProps, "slice" | "onChange" | "isCompact">;

const ColorsPopover = ({ slice, onChange, isCompact }: TColorsPopoverProps) => (
	<Popover
		side="top"
		label="Colors"
		trigger={
			<Button icon="palette" isCompact={isCompact}>
				Colors
			</Button>
		}
	>
		<ColorSetTiles slice={slice} onChange={onChange} />
	</Popover>
);

/** The picture in each set of colors. */
const ColorSetTiles = ({ slice, onChange }: Pick<ISliceToolsProps, "slice" | "onChange">) => {
	const inSets = useMemo(
		() => SLICE_COLORS.map((set) => ({ set, picture: inColorSet(slice, set) })),
		[slice],
	);
	return (
		<div className={styles.tiles}>
			{inSets.map(({ set, picture }) => (
				<PictureTile
					key={set.id}
					name={set.name}
					isPicked={colorSetIn(slice) === set}
					onPick={() => onChange(picture)}
				>
					<SlicePicture slice={picture} />
				</PictureTile>
			))}
		</div>
	);
};

const CutTools = ({ slice, onPick, onChange, cutId }: ISliceToolsProps & { cutId: string }) => (
	<>
		<Button
			icon="trash"
			onClick={() => {
				onChange(withoutCut(slice, cutId));
				onPick(null);
			}}
		>
			Remove cut
		</Button>

		<IconButton icon="close" label="Let go of the cut" onClick={() => onPick(null)} />
	</>
);

const PieceTools = ({
	slice,
	onPick,
	onChange,
	onAnother,
	onOpen,
	isCompact,
	piece,
}: ISliceToolsProps & { piece: TSlicePiece }) => {
	const [open, setOpen] = useState<"pattern" | "colors" | null>(null);
	return (
		<>
			<Tooltip label="Another pattern and other colors that go with the rest">
				<Button icon="dice" onClick={() => onAnother(piece)}>
					Another
				</Button>
			</Tooltip>

			<Popover
				side="top"
				label="Pattern"
				open={open === "pattern"}
				onOpenChange={(isOpen) => setOpen(isOpen ? "pattern" : null)}
				trigger={
					<Button icon="grid" isCompact={isCompact}>
						Pattern
					</Button>
				}
			>
				<PatternTiles slice={slice} piece={piece} onChange={onChange} />
			</Popover>

			<Popover
				side="top"
				label="Colors"
				open={open === "colors"}
				onOpenChange={(isOpen) => setOpen(isOpen ? "colors" : null)}
				trigger={
					<Button icon="palette" isCompact={isCompact}>
						Colors
					</Button>
				}
			>
				<ColorTiles slice={slice} piece={piece} onChange={onChange} />
			</Popover>

			<Button
				icon="edit"
				isCompact={isCompact}
				disabled={!piece.pattern}
				disabledReason={piece.pattern ? undefined : "It's a plain color, with no pattern to change"}
				onClick={() => onOpen(piece)}
			>
				Open in generator
			</Button>

			<IconButton icon="close" label="Let go of the piece" onClick={() => onPick(null)} />
		</>
	);
};

interface ITilesProps {
	slice: TSlice;
	piece: TSlicePiece;
	onChange: (slice: TSlice) => void;
}

/** A piece by itself, across a small picture. */
const alone = (slice: TSlice, piece: TSlicePiece): TSlice => ({
	...slice,
	width: 1400,
	height: 1000,
	cuts: [],
	pieces: [piece],
});

/** The patterns put forward, each in the colors the piece has. */
const PatternTiles = ({ slice, piece, onChange }: ITilesProps) => {
	const now = piece.pattern && lookIn(piece.pattern);
	const tiles = useMemo(
		() =>
			[...SLICE_LOOKS, null].map((shown) => {
				const next = withLook(slice, piece, shown);
				return { shown, next, picture: alone(slice, next) };
			}),
		[slice, piece],
	);
	return (
		<div className={`${styles.tiles} ${styles.many}`}>
			{tiles.map(({ shown, next, picture }) => (
				<PictureTile
					key={shown?.id ?? "plain"}
					name={shown?.name ?? "Plain color"}
					isPicked={shown ? shown === now : !piece.pattern}
					onPick={() => onChange(withPiece(slice, next))}
				>
					<SlicePicture slice={picture} />
				</PictureTile>
			))}
		</div>
	);
};

const MOST_CHOICES = 24;

/** The piece in the picture's other colors. */
const ColorTiles = ({ slice, piece, onChange }: ITilesProps) => {
	const now = colorsOfPiece(piece).join();
	const tiles = useMemo(
		() =>
			colorChoicesOf(slice, piece)
				.slice(0, MOST_CHOICES)
				.map((colors) => {
					const next = inColors(piece, colors);
					return { colors, next, picture: alone(slice, next) };
				}),
		[slice, piece],
	);
	return (
		<div className={`${styles.tiles} ${styles.many}`}>
			{tiles.map(({ colors, next, picture }) => (
				<PictureTile
					key={colors.join()}
					label={nameOfColors(colors)}
					isPicked={colors.join() === now}
					onPick={() => onChange(withPiece(slice, next))}
				>
					<SlicePicture slice={picture} />
				</PictureTile>
			))}
		</div>
	);
};
