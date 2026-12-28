import { type ReactNode, useContext, useEffect, useRef, useState } from "react";

import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { TOwnSetting } from "#/doc/patterns/settings/kinds";
import { matchesFilter } from "#/lib/matchesFilter";
import {
	Field,
	FieldRow,
	FoldedFieldsContext,
	Icon,
	IconButton,
	OwnedFields,
	PanelFilter,
	useKeepsFocus,
	usePanelFilter,
} from "#/ui/kit";

import { OwnField } from "./OwnField";
import { PickFoldContext } from "./RowGrip";

import styles from "./PatternSettings.module.css";

interface IPickRowProps {
	name: string;
	/** A small drawing of it. */
	sample: ReactNode;
	text: string;
	isPicked: boolean;
	/** Tall enough for a sample that's a picture. */
	isTall?: boolean;
	/** The handle that reorders it, where the order means something, or a button of its own. */
	grip?: ReactNode;
	onPick: () => void;
	/** Its settings are shown elsewhere, so there's nothing to unfold under it. */
	opensElsewhere?: boolean;
	/** The pointer is on it, or its button has the keyboard; or no more. */
	onPoint?: (isPointed: boolean) => void;
	/** Whether it's in the picture, for what can be left out for a while without losing its settings. */
	isShown?: boolean;
	onShow?: (isShown: boolean) => void;
	/** Not there for the last of a list that needs one. */
	onRemove?: () => void;
}

/**
 * One of several (a border, a placed hotspot) in a list: a click shows its settings under it, and
 * another folds them away.
 */
export const PickRow = ({
	name,
	sample,
	text,
	isPicked,
	isTall,
	grip,
	onPick,
	opensElsewhere = false,
	onPoint,
	isShown = true,
	onShow,
	onRemove,
}: IPickRowProps) => {
	const fold = useContext(PickFoldContext);
	const setIsFolded = fold?.setIsFolded;
	// One picked elsewhere (on the picture, or just added) opens too.
	useEffect(() => {
		if (isPicked) {
			setIsFolded?.(false);
		}
	}, [isPicked, setIsFolded]);

	return (
		<div
			className={styles.pickRow}
			data-pick-row=""
			data-picked={isPicked || undefined}
			data-tall={isTall || undefined}
			data-off={!isShown || undefined}
			onPointerEnter={() => onPoint?.(true)}
			onPointerLeave={() => onPoint?.(false)}
		>
			<button
				type="button"
				className={styles.pickButton}
				aria-pressed={isPicked}
				aria-expanded={opensElsewhere ? undefined : isPicked && !fold?.isFolded}
				aria-label={name}
				onClick={() => (isPicked && !opensElsewhere ? setIsFolded?.(!fold?.isFolded) : onPick())}
			>
				<span className={styles.pickChevron} data-empty={opensElsewhere || undefined}>
					<Icon name="chevronRight" size={12} />
				</span>

				{sample}

				<span className={styles.pickText}>{text}</span>
			</button>

			{grip}

			{onShow && (
				<IconButton
					icon={isShown ? "eye" : "eyeOff"}
					label={`${isShown ? "Turn off" : "Turn on"} ${name.toLowerCase()}`}
					size="sm"
					onClick={() => onShow(!isShown)}
				/>
			)}

			{onRemove && (
				<IconButton
					icon="trash"
					label={`Remove ${name.toLowerCase()}`}
					size="sm"
					onClick={onRemove}
				/>
			)}
		</div>
	);
};

interface IPickListProps {
	/** What the list is of, where its section holds more than the list. */
	label?: string;
	hint?: string;
	/** Other words a search finds it by: its items' settings, while it has no items to find. */
	keywords?: string;
	/** The button that adds one: at the right of the label, or a row above a list without one. */
	add: ReactNode;
	/** The panel stays where it's scrolled to while another is picked elsewhere, on the picture. */
	holdsStill?: boolean;
	/** A row each, with the settings of the one picked under it: `OwnedFields` owned by a `PickRow`. */
	children: ReactNode;
}

/** Several of a thing as a list as wide as the column: its name and Add, then a row each. */
export const PickList = ({
	label = "",
	hint,
	keywords = "",
	add,
	holdsStill,
	children,
}: IPickListProps) => {
	const query = usePanelFilter();
	const isFound = query !== "" && matchesFilter(`${label} ${keywords}`, query);
	const [isFolded, setIsFolded] = useState(false);
	const [isDragging, setIsDragging] = useState(false);
	const section = useRef<HTMLDivElement>(null);
	useKeepsFocus(section, "[data-pick-row]", { fallback: "button" });

	return (
		<div
			ref={section}
			className={styles.pickSection}
			data-filtering={query !== "" || undefined}
			data-holds-still={holdsStill || undefined}
		>
			{/* Found by its name, it's shown whole; by one of its fields, with that field. */}
			<PanelFilter query={isFound ? "" : query}>
				<div data-filter-match={isFound || undefined}>
					<PanelFilter query="">
						{label === "" ? (
							<FieldRow>{add}</FieldRow>
						) : (
							<Field label={label} hint={hint}>
								<div className={styles.pickAdd}>{add}</div>
							</Field>
						)}
					</PanelFilter>
				</div>

				<PickFoldContext.Provider value={{ isFolded, setIsFolded, setIsDragging }}>
					<FoldedFieldsContext.Provider value={isFolded || isDragging}>
						{children}
					</FoldedFieldsContext.Provider>
				</PickFoldContext.Provider>
			</PanelFilter>
		</div>
	);
};

/** What a choice offers here, the one in use among it even where it would be left out; all of it by itself. */
export const optionsFor = <T,>(one: TOwnSetting<T>, owner: T, current: unknown) =>
	one.type === "choice" && one.isOptionLeftOut
		? one.options.filter(({ value }) => value === current || !one.isOptionLeftOut?.(owner, value))
		: undefined;

interface IItemFieldsProps<T extends { id: string }> {
	/** What's called Hotspot 2 in its fields' tooltips. */
	name: string;
	/** Where its list is in the settings: `heat.points`. */
	path: string;
	item: T;
	settings: TOwnSetting<T>[];
	/** Why one of them changes nothing because of the rest of the pattern, by its path. */
	whyOff?: (path: string) => string | null;
	/** The pattern it's in, which its settings' own reasons may go by. */
	whole?: TPatternSettings;
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (item: T) => void;
}

/** The fields of the one picked in a list, from the list of its settings. */
export const ItemFields = <T extends { id: string }>({
	name,
	path,
	item,
	settings: all,
	whyOff,
	whole,
	keyOf,
	onChange,
}: IItemFieldsProps<T>) => {
	const settings = all.filter((one) => !one.isLeftOut?.(item));
	const fieldOf = (one: TOwnSetting<T>) => {
		// A setting in a group of its own: `finish.gloss`; or of all in a list of its own, worked as
		// one: `leaves.*.width`.
		const [first, second, third] = one.path.split(".");
		const held = item[first as keyof T];

		if (second === "*" && third) {
			const all = held as { id: string }[];
			const [own] = all;

			return own ? (
				<OwnField
					key={one.path}
					setting={one}
					value={own[third as "id"]}
					off={one.whyOff?.(item, whole) ?? whyOff?.(one.path) ?? null}
					// A keyframe is of one setting, so there's none for several at once.
					action={
						all.length === 1 &&
						keyOf(
							`${path}.${item.id}.${first}.${own.id}.${third}`,
							`${name} ${one.name.toLowerCase()}`,
						)
					}
					onChange={(value) =>
						onChange({ ...item, [first]: all.map((each) => ({ ...each, [third]: value })) })
					}
				/>
			) : null;
		}

		const value = second ? (held as Record<string, unknown>)[second] : held;

		return (
			<OwnField
				key={one.path}
				setting={one}
				value={value}
				options={optionsFor(one, item, value)}
				off={one.whyOff?.(item, whole) ?? whyOff?.(one.path) ?? null}
				action={keyOf(`${path}.${item.id}.${one.path}`, `${name} ${one.name.toLowerCase()}`)}
				onChange={(next) =>
					onChange({ ...item, [first]: second ? { ...held, [second]: next } : next })
				}
			/>
		);
	};

	return settings
		.filter((one) => !one.ownerPath)
		.map((one) => {
			const owned = settings.filter(({ ownerPath }) => ownerPath === one.path);

			return owned.length === 0 ? (
				fieldOf(one)
			) : (
				<OwnedFields key={one.path} name={one.name} owner={fieldOf(one)}>
					{owned.map(fieldOf)}
				</OwnedFields>
			);
		});
};

/** An item of a list with another in its place. */
export const withItem = <T extends { id: string }>(items: T[], item: T) =>
	items.map((one) => (one.id === item.id ? item : one));
