import { formatForDisplay } from "@tanstack/react-hotkeys";
import { useEffect, useMemo, useRef, useState } from "react";

import { randomPattern } from "#/doc/patterns/random";
import { INKS_OFFERED, type TOverprint, type TOverprintInk } from "#/doc/print/overprint";
import {
	INK_SETS,
	inColorsOf,
	inkOf,
	inkSetIn,
	inkToAdd,
	nameOfPattern,
	namesOfInks,
	newInk,
	PAPERS,
	PLATE_PATTERNS,
	patternForPlate,
	platePatternIn,
} from "#/editor/overprint/overprints";
import { DEFAULT_GRID } from "#/editor/patterns/patternLink";

import { BigButton, Button, Hint, Icon, IconButton, PictureTile, Unseen } from "../kit";
import { useIsNear } from "../shell/useIsNear";
import { useStackedLayout } from "../shell/useMediaQuery";

import { AnotherTooltip } from "./AnotherTooltip";
import { InkCircles } from "./InkCircles";
import { InkSettings } from "./InkSettings";
import { ownPatternFor } from "./ownPattern";
import { PrintPicture } from "./PrintPicture";
import { PrintSettings } from "./PrintSettings";

import styles from "./PrintPanel.module.css";

interface IPrintPanelProps {
	print: TOverprint;
	/** The print the page was opened on by a link, to go back to. */
	linked: TOverprint | null;
	onChange: (print: TOverprint) => void;
	/** The ink whose plate and patterns are shown; none on bare paper. */
	picked: TOverprintInk | null;
	onPick: (id: string) => void;
	/** Takes the picked ink off the print. */
	onRemove: () => void;
	/** The inks Another leaves as they are. */
	heldIds: string[];
	onHold: (ids: string[]) => void;
	onAnother: () => void;
	onPrint: () => void;
	/** The print is on its way out of the press: there's nothing to choose. */
	isInert: boolean;
	/** The print itself is drawn, so the small pictures can be. */
	isReady: boolean;
}

/**
 * What a print is made of, loose beside it on the table: the inks, the paper, what each ink prints
 * and every pattern for the one that's picked, all in view and a click each. The rest is behind the
 * picked plate's button, or More.
 */
export const PrintPanel = ({
	print,
	linked,
	onChange,
	picked,
	onPick,
	onRemove,
	heldIds,
	onHold,
	onAnother,
	onPrint,
	isInert,
	isReady,
}: IPrintPanelProps) => {
	const { inks, paper } = print;
	const main = useRef<HTMLButtonElement>(null);
	const wasInert = useRef(isInert);
	// Back from the wall, the button the keyboard was on is gone: it goes on from Print.
	useEffect(() => {
		const { activeElement } = document;
		const isLost = activeElement === document.body || activeElement?.closest("[inert]");

		if (wasInert.current && !isInert && isLost) {
			main.current?.focus({ preventScroll: true });
		}

		wasInert.current = isInert;
	}, [isInert]);
	const list = useRef<HTMLDivElement>(null);
	const countBefore = useRef(inks.length);
	// So is the ink that was just removed: it goes on from the one that's picked instead.
	useEffect(() => {
		if (inks.length < countBefore.current && document.activeElement === document.body) {
			list.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.focus();
		}

		countBefore.current = inks.length;
	}, [inks.length]);
	const names = namesOfInks(print);
	const pickedName = picked ? names[inks.indexOf(picked)] : "";
	const isStacked = useStackedLayout();
	const isAllHeld = heldIds.length > 0 && heldIds.length === inks.length;
	const set = inkSetIn(print);
	const change = (ink: TOverprintInk) =>
		onChange({ ...print, inks: inks.map((one) => (one.id === ink.id ? ink : one)) });
	const isFull = inks.length >= INKS_OFFERED;
	const add = () => {
		const added = inkToAdd(print);
		onChange({ ...print, inks: [...inks, added] });
		onPick(added.id);
	};
	const toggleHeld = (id: string) =>
		onHold(heldIds.includes(id) ? heldIds.filter((one) => one !== id) : [...heldIds, id]);
	const another = {
		icon: "dice",
		size: isStacked ? "lg" : "md",
		block: true,
		onClick: onAnother,
	} as const;
	const tools = (
		<span className={styles.tools}>
			<IconButton
				size="sm"
				icon="plus"
				label={isFull ? `${INKS_OFFERED} inks at most` : "Add an ink"}
				disabled={isFull}
				onClick={add}
			/>

			<IconButton
				size="sm"
				icon="trash"
				label="Remove ink"
				shortcut={formatForDisplay("Delete")}
				disabled={!picked}
				onClick={onRemove}
			/>

			{picked && (
				<InkSettings
					ink={picked}
					name={pickedName}
					isHeld={heldIds.includes(picked.id)}
					hasMargin={print.margin > 0}
					onHold={() => toggleHeld(picked.id)}
					onChange={change}
				/>
			)}
		</span>
	);

	return (
		<div className={styles.panel} inert={isInert}>
			<div className={styles.choices}>
				<div className={styles.row}>
					<fieldset className={styles.inks}>
						<legend>Inks</legend>

						{INK_SETS.map((one) => (
							<PictureTile
								key={one.id}
								name={one.name}
								label={`${one.name} inks`}
								hidesName
								isPicked={one === set}
								onPick={() => onChange(inColorsOf(print, one))}
							>
								<InkCircles print={inkCirclesOf(print, one)} />
							</PictureTile>
						))}
					</fieldset>

					<fieldset className={styles.papers}>
						<legend>Paper</legend>

						{PAPERS.map(({ name, color }) => (
							<PictureTile
								key={color}
								name={`${name} paper`}
								hidesName
								isPicked={color === paper.color}
								onPick={() => onChange({ ...print, paper: { ...paper, color } })}
							>
								<span className={styles.paper} style={{ background: color }} />
							</PictureTile>
						))}
					</fieldset>
				</div>

				<fieldset className={styles.plates}>
					<legend>What each ink prints</legend>

					<div ref={list} className={styles.inOrder}>
						{inks.map((ink, at) => (
							<Plate
								key={ink.id}
								ink={ink}
								print={print}
								name={names[at]}
								isPicked={ink === picked}
								isHeld={heldIds.includes(ink.id)}
								isBar={isStacked}
								onPick={() => onPick(ink.id)}
							/>
						))}

						{inks.length === 0 && <Hint>Bare paper. Add an ink to print on it.</Hint>}

						{tools}
					</div>
				</fieldset>

				{picked && (
					<PatternShelf
						ink={picked}
						name={pickedName}
						print={print}
						isReady={isReady}
						onTake={(taken) => change({ ...picked, ...taken })}
					/>
				)}
			</div>

			<div className={styles.end}>
				<div className={styles.another}>
					{isAllHeld ? (
						<Button {...another} disabled disabledReason="Every ink is held">
							Another
						</Button>
					) : (
						<AnotherTooltip isAnyHeld={heldIds.length > 0}>
							<Button {...another}>Another</Button>
						</AnotherTooltip>
					)}

					<PrintSettings print={print} linked={linked} onChange={onChange} isCompact={isStacked} />
				</div>

				<BigButton
					ref={main}
					color={paper.color}
					size="xl"
					disabled={inks.length === 0}
					disabledReason={
						inks.length === 0 ? "No ink on the paper yet. Add one to print." : undefined
					}
					onClick={onPrint}
				>
					Print
				</BigButton>
			</div>
		</div>
	);
};

/** As many of a set's inks as the print has, on the set's paper. */
const inkCirclesOf = (print: TOverprint, set: (typeof INK_SETS)[number]) => {
	const { paper, inks } = inColorsOf(print, set);

	// Bare paper has no inks to count: three show best what they make together.
	return inks.length > 0
		? { paper, inks }
		: {
				paper,
				inks: set.inkColors
					.slice(0, 3)
					.map((color) => ({ ...inkOf("disc", color, { id: color.slice(1) }) })),
			};
};

interface IPlateProps {
	ink: TOverprintInk;
	print: TOverprint;
	name: string;
	isPicked: boolean;
	isHeld: boolean;
	/** A bar of its color, on a phone, where the sheet takes the room its picture would. */
	isBar: boolean;
	onPick: () => void;
}

/** What one ink prints, by itself on the paper as it lies on the sheet. */
const Plate = ({ ink, print, name, isPicked, isHeld, isBar, onPick }: IPlateProps) => {
	const alone = useMemo(() => ({ ...print, inks: [ink] }), [print, ink]);
	const pattern = nameOfPattern(ink.pattern);
	const label = `${name} ink: ${pattern.toLowerCase()}${isHeld ? ", held" : ""}`;
	const said = (
		<span className={styles.said} data-bar={isBar || undefined}>
			{name}

			{isHeld && (
				<span className={styles.held}>
					<Icon name="lock" size={11} />
				</span>
			)}

			<span className={styles.prints}>{pattern}</span>
		</span>
	);

	return isBar ? (
		<BigButton color={ink.color} size="md" isActive={isPicked} label={label} onClick={onPick}>
			{said}
		</BigButton>
	) : (
		<PictureTile name={said} label={label} isPicked={isPicked} onPick={onPick}>
			<PrintPicture print={alone} />
		</PictureTile>
	);
};

type TTaken = Pick<TOverprintInk, "pattern" | "prints">;

interface IPatternShelfProps {
	ink: TOverprintInk;
	name: string;
	print: TOverprint;
	isReady: boolean;
	onTake: (taken: TTaken) => void;
}

/** Every pattern there is to print, in the picked ink's color: the generator's own first. */
const PatternShelf = ({ ink, name, print, isReady, onTake }: IPatternShelfProps) => {
	const [own] = useState(() => ownPatternFor(print));
	// One id for them all, so a pattern's picture is the same whichever ink it's looked at for.
	const asInk = (made: TOverprintInk) => ({ ...made, id: "shelf" });
	const takeAny = () => {
		const settings = randomPattern(Math.floor(Math.random() * 1e9));
		const picture = { settings, grid: DEFAULT_GRID, width: 900, height: 1200 };
		onTake({ prints: "auto", pattern: patternForPlate(picture, print) });
	};

	return (
		<fieldset className={styles.shelf}>
			<legend>
				<Unseen>{`Patterns for the ${name.toLowerCase()} ink`}</Unseen>
			</legend>

			<div className={styles.patterns}>
				{own && (
					<ShelfTile
						name="Yours"
						print={print}
						ink={asInk(newInk(own, ink.color))}
						isPicked={JSON.stringify(own) === JSON.stringify(ink.pattern)}
						isReady={isReady}
						onTake={onTake}
					/>
				)}

				{PLATE_PATTERNS.map((one) => (
					<ShelfTile
						key={one.id}
						name={one.name}
						print={print}
						ink={asInk(inkOf(one.id, ink.color))}
						isPicked={platePatternIn(ink.pattern) === one}
						isReady={isReady}
						onTake={onTake}
					/>
				))}

				<PictureTile name="Any pattern at all" hidesName isPicked={false} onPick={takeAny}>
					<span className={styles.any} style={{ aspectRatio: `${print.width} / ${print.height}` }}>
						<Icon name="dice" size={14} />
					</span>
				</PictureTile>
			</div>
		</fieldset>
	);
};

interface IShelfTileProps {
	name: string;
	print: TOverprint;
	ink: TOverprintInk;
	isPicked: boolean;
	isReady: boolean;
	onTake: (taken: TTaken) => void;
}

const ShelfTile = ({ name, print, ink, isPicked, isReady, onTake }: IShelfTileProps) => {
	const element = useRef<HTMLButtonElement>(null);
	const isNear = useIsNear(element);
	const alone = useMemo(
		() => ({ ...print, margin: 0, inks: [ink] }),
		[print.paper, print.width, print.height, print.texture, ink.pattern, ink.color],
	);

	return (
		<PictureTile
			ref={element}
			name={name}
			hidesName
			isPicked={isPicked}
			onPick={() => onTake({ pattern: ink.pattern, prints: ink.prints })}
		>
			<PrintPicture print={alone} isNear={isNear && isReady} />
		</PictureTile>
	);
};
