import { Collapsible } from "@base-ui/react/collapsible";
import {
	createContext,
	type ReactElement,
	type ReactNode,
	useContext,
	useEffect,
	useId,
	useMemo,
	useState,
} from "react";

import { APP_NAME } from "#/lib/app";
import { matchesFilter } from "#/lib/matchesFilter";

import { Button } from "./Button";
import { Switch } from "./fields/Switch";
import { Icon, type TIconName } from "./Icon";
import { PanelFilter, usePanelFilter } from "./PanelFilter";
import { Tooltip } from "./Tooltip";

import styles from "./Section.module.css";

/** Where a section's fold is remembered in this browser. */
const storageKeyOf = (id: string) => `${APP_NAME.toLowerCase()}:section:${id}`;

/** Whether the section was left open, or null when nothing is remembered (or storage is off). */
const readIsOpen = (id: string | undefined) => {
	if (!id) {
		return null;
	}

	try {
		const stored = localStorage.getItem(storageKeyOf(id));

		return stored === null ? null : stored === "1";
	} catch {
		return null;
	}
};

const rememberIsOpen = (id: string, isOpen: boolean) => {
	try {
		localStorage.setItem(storageKeyOf(id), isOpen ? "1" : "0");
	} catch {
		// No storage (private mode, full): it just starts as `defaultOpen` says next time.
	}
};

/** The sections of a panel that fold together: what was last asked of all of them, and who's there. */
interface ISectionFolds {
	/** Counts up each time, so asking for the same again is still heard. */
	asked: { count: number; isOpen: boolean };
	/** A section says it's there and whether it's open; what it gets back takes that away again. */
	tell: (id: string, isOpen: boolean) => () => void;
}

const SectionFoldsContext = createContext<ISectionFolds | null>(null);
const AreMostOpenContext = createContext<{
	areMostOpen: boolean;
	foldAll: (isOpen: boolean) => void;
} | null>(null);

/** Lets every section inside it be folded or opened at once (`FoldAllButton`). */
export const SectionFolds = ({ children }: { children: ReactNode }) => {
	const [asked, setAsked] = useState({ count: 0, isOpen: false });
	const [open, setOpen] = useState<ReadonlyMap<string, boolean>>(() => new Map());
	const folds = useMemo(
		() => ({
			asked,
			tell: (id: string, isOpen: boolean) => {
				setOpen((all) => new Map(all).set(id, isOpen));

				return () =>
					setOpen((all) => {
						const rest = new Map(all);
						rest.delete(id);

						return rest;
					});
			},
		}),
		[asked],
	);
	const openCount = [...open.values()].filter(Boolean).length;
	const areMostOpen = openCount > open.size / 2;
	const all = useMemo(
		() => ({
			areMostOpen,
			foldAll: (isOpen: boolean) => setAsked(({ count }) => ({ count: count + 1, isOpen })),
		}),
		[areMostOpen],
	);

	return (
		<SectionFoldsContext value={folds}>
			<AreMostOpenContext value={all}>{children}</AreMostOpenContext>
		</SectionFoldsContext>
	);
};

/** Folds every section round it, or opens them all when most are folded. */
export const FoldAllButton = () => {
	const all = useContext(AreMostOpenContext);

	return (
		all && (
			<Button size="sm" variant="ghost" onClick={() => all.foldAll(!all.areMostOpen)}>
				{all.areMostOpen ? "Fold all" : "Unfold all"}
			</Button>
		)
	);
};

interface ISectionProps {
	title: string;
	/** Not drawn: a section is named by its title alone. Kept so callers needn't change. */
	icon?: TIconName;
	/** The section's fields. */
	children: ReactNode;
	/**
	 * A control at the right of the header, e.g. the feature's on/off Switch or an IconButton.
	 * Using it doesn't fold the section.
	 */
	action?: ReactNode;
	/** Open until it's folded for the first time. */
	defaultOpen?: boolean;
	/** Remembers in this browser whether it's open. Unique and stable, e.g. "inspector.stroke". */
	id?: string;
	/**
	 * Shows the header alone: a list with nothing in it yet. Its fields are still found by the
	 * panel's search.
	 */
	isHeaderOnly?: boolean;
	/**
	 * For a feature that's on or off as a whole (a stroke, a glow): its switch, at the start of
	 * the header where another section has its arrow. On, the section is open; off, it's the
	 * header alone, and a click anywhere on it switches it on.
	 */
	/**
	 * The feature's own switch. With `disabledReason` it can't be switched on yet: the switch
	 * is greyed and the reason is its tooltip; a `hint` says what it does, in a tooltip too.
	 */
	toggle?: {
		checked: boolean;
		onChange: (checked: boolean) => void;
		disabledReason?: string;
		hint?: string;
		/**
		 * The section folds by its arrow like any other, on or off, with the switch at the right
		 * end of its header. Switching it on opens it, and off folds it.
		 */
		keepsArrow?: boolean;
	};
	/** A few quiet words after the title saying what's inside, shown while it's folded. */
	summary?: ReactNode;
	/**
	 * Other words its panel's search finds it by, as it does by its title (whole, every field in
	 * it): what someone might look for it as ("animate" for Motion, "colour" for Colors).
	 */
	keywords?: string;
	/**
	 * All there is in its tab, whose name the panel's header already says: no header of its own
	 * and nothing to fold, until a search finds it among others.
	 */
	isWholeTab?: boolean;
}

/** What's hovered to read a hint, or as it is without one. */
const withHint = (hint: string | undefined, children: ReactElement) =>
	hint ? (
		<Tooltip label={hint} side="left">
			{children}
		</Tooltip>
	) : (
		children
	);

/**
 * A panel section that folds: a header (chevron, title, action) over its fields, with a
 * hairline to the next section. Clicking the header folds it; Enter and Space do too.
 */
export const Section = ({
	title,
	children,
	action,
	defaultOpen = true,
	id,
	isHeaderOnly: isEmpty = false,
	toggle,
	summary,
	keywords,
	isWholeTab = false,
}: ISectionProps) => {
	const isToggleFirst = !!toggle && !toggle.keepsArrow;
	const isHeaderOnly = isToggleFirst ? !toggle.checked : isEmpty;
	const switchId = useId();
	const folds = useContext(SectionFoldsContext);
	const askedCount = folds?.asked.count ?? 0;
	// Kept with the id it belongs to: the same spot in a panel may show another section next.
	const [fold, setFold] = useState(() => ({
		id,
		isOpen: readIsOpen(id) ?? defaultOpen,
		wasHeaderOnly: isHeaderOnly,
		askedCount,
	}));
	let isOpen = fold.isOpen;

	if (fold.id !== id) {
		isOpen = readIsOpen(id) ?? defaultOpen;
		setFold({ id, isOpen, wasHeaderOnly: isHeaderOnly, askedCount });
	} else if (folds && fold.askedCount !== askedCount) {
		isOpen = folds.asked.isOpen;
		setFold({ id, isOpen, wasHeaderOnly: isHeaderOnly, askedCount });

		if (id) {
			rememberIsOpen(id, isOpen);
		}
	} else if (fold.wasHeaderOnly !== isHeaderOnly) {
		// Just switched on, or given its first item: it opens, whatever its fold was.
		isOpen = fold.wasHeaderOnly ? true : isOpen;
		setFold({ id, isOpen, wasHeaderOnly: isHeaderOnly, askedCount });

		if (id && fold.wasHeaderOnly) {
			rememberIsOpen(id, true);
		}
	}

	const tell = folds?.tell;
	useEffect(() => tell?.(switchId, isOpen), [tell, switchId, isOpen]);
	const foldTo = (next: boolean) => {
		setFold({ id, isOpen: next, wasHeaderOnly: isHeaderOnly, askedCount });

		if (id) {
			rememberIsOpen(id, next);
		}
	};
	// While its panel is searched, a section is open whatever its fold, and the fold is left alone.
	const query = usePanelFilter();

	if (isWholeTab && query === "") {
		return (
			<section className={styles.section} aria-label={title}>
				<div className={styles.wholeTab}>{children}</div>
			</section>
		);
	}

	const isTitleFound = query !== "" && matchesFilter(`${title} ${keywords ?? ""}`, query);

	return (
		<Collapsible.Root
			render={<section />}
			className={styles.section}
			open={query !== "" || (isToggleFirst ? toggle.checked : isOpen && !isHeaderOnly)}
			data-header-only={isHeaderOnly || undefined}
			data-filtering={(query !== "" && !isTitleFound) || undefined}
			data-filter-match={isTitleFound || undefined}
			onOpenChange={(next) => {
				if (query !== "" || isHeaderOnly) {
					return;
				}

				foldTo(next);
			}}
		>
			<header className={styles.header}>
				{toggle?.disabledReason ? (
					<Tooltip label={toggle.disabledReason}>
						<span className={styles.toggle} data-disabled="">
							<Switch
								label={title}
								description={toggle.disabledReason}
								checked={false}
								onChange={() => {}}
								disabled
							/>

							<h3 className={styles.title}>{title}</h3>
						</span>
					</Tooltip>
				) : isToggleFirst ? (
					withHint(
						toggle.hint,
						<label className={styles.toggle} htmlFor={switchId}>
							<Switch
								id={switchId}
								label={title}
								description={toggle.hint}
								checked={toggle.checked}
								onChange={toggle.onChange}
							/>

							<h3 className={styles.title}>{title}</h3>
						</label>,
					)
				) : (
					<Collapsible.Trigger className={styles.trigger}>
						<span className={styles.chevron}>
							<Icon name="chevronRight" size={12} />
						</span>

						<h3 className={styles.title}>{title}</h3>

						{summary && <span className={styles.summary}>{summary}</span>}
					</Collapsible.Trigger>
				)}

				{toggle?.keepsArrow &&
					!toggle.disabledReason &&
					withHint(
						toggle.hint,
						<span className={styles.action}>
							<Switch
								label={title}
								description={toggle.hint}
								checked={toggle.checked}
								onChange={(checked) => {
									toggle.onChange(checked);
									foldTo(checked);
								}}
							/>
						</span>,
					)}

				{action && <div className={styles.action}>{action}</div>}
			</header>

			<Collapsible.Panel className={styles.body} data-section-body="">
				{isTitleFound ? <PanelFilter query="">{children}</PanelFilter> : children}
			</Collapsible.Panel>
		</Collapsible.Root>
	);
};

interface IMoreProps {
	/** Remembers in this browser whether it's open. Unique and stable, e.g. "stroke-more". */
	id: string;
	/** The fields used less often. */
	children: ReactNode;
}

/**
 * The rarely used fields of a section, behind one row that says "More". Open while the panel
 * is searched, so they're found.
 */
export const More = ({ id, children }: IMoreProps) => {
	const [fold, setFold] = useState(() => ({ id, isOpen: readIsOpen(id) ?? false }));
	let isOpen = fold.isOpen;

	if (fold.id !== id) {
		isOpen = readIsOpen(id) ?? false;
		setFold({ id, isOpen });
	}

	const query = usePanelFilter();

	return (
		<Collapsible.Root
			className={styles.more}
			data-searching={query !== "" || undefined}
			open={isOpen || query !== ""}
			onOpenChange={(next) => {
				if (query !== "") {
					return;
				}

				setFold({ id, isOpen: next });
				rememberIsOpen(id, next);
			}}
		>
			<Collapsible.Trigger className={styles.moreTrigger}>
				<span>{isOpen ? "Less" : "More"}</span>

				<span className={styles.moreChevron}>
					<Icon name="chevronDown" size={12} />
				</span>
			</Collapsible.Trigger>

			<Collapsible.Panel className={styles.moreBody}>{children}</Collapsible.Panel>
		</Collapsible.Root>
	);
};
