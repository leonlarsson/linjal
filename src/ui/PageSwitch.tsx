import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useSyncExternalStore } from "react";

import { editorAddress } from "#/editor/docInHand";
import {
	patternsAddress,
	rememberPatternsPlace,
	type TPatternsAddress,
} from "#/editor/patternsPlace";

import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger, Tooltip } from "./kit";
import { isPlainClick } from "./plainClick";
import { GENERATOR_PAGE, PLAY_PAGES, type TPlayAddress } from "./playPages";

import styles from "./PageSwitch.module.css";

/** The pages patterns are worked on, which the menu by the name of the one that's open lists. */
const WORK_PAGES = [GENERATOR_PAGE, ...PLAY_PAGES];

type TWorkAddress = (typeof WORK_PAGES)[number]["address"];

interface IPageSwitchProps {
	/**
	 * The page this is: the app's start page (in neither half), the open document, the patterns'
	 * start page, one of the pages patterns are worked on, or one kind's own page.
	 */
	at: "/" | "document" | "/patterns" | "kind" | TWorkAddress;
	/** With `at="kind"`: the kind's name, said after Patterns. */
	kindName?: string;
	/**
	 * What going to the patterns takes, for the editor, which keeps what's open first. It's handed
	 * in, so a page without the editor doesn't load it for this switch.
	 */
	onGoToPatterns?: () => void;
	/** On the start page with nothing open: what Editor does there, since it would lead nowhere. */
	onStartDrawing?: () => void;
	/** Goes to one of the pages to play on, for the generator, which hands it the pattern in hand. */
	onPlay?: (address: TPlayAddress) => void;
	/**
	 * As one button with the page's name, whose menu has the editor too: for a bar on a page
	 * patterns are worked on that has no room for the halves.
	 */
	isCompact?: boolean;
}

const nothingToHear = () => () => {};

/** Where Patterns leads: back to where they were left (`patternsAddress()`). */
const usePatternsAddress = () =>
	useSyncExternalStore(nothingToHear, patternsAddress, () => "/patterns" as const);

/** Where Editor leads: on with the open document, or to the start page for who has none. */
const useEditorsAddress = () =>
	useSyncExternalStore(nothingToHear, editorAddress, () => "/" as const);

interface IPatternPageItemsProps {
	/** The one that's open, ticked. */
	at?: TWorkAddress;
	onGoTo: (address: TPatternsAddress) => void;
}

/** The patterns pages as a menu's items: where patterns are worked on, then their start page. */
export const PatternPageItems = ({ at, onGoTo }: IPatternPageItemsProps) => (
	<>
		{WORK_PAGES.map(({ id, name, icon, line, address }) => (
			<MenuItem
				key={id}
				label={name}
				icon={address === at ? "check" : icon}
				description={line}
				onClick={() => address !== at && onGoTo(address)}
			/>
		))}

		<MenuSeparator />

		<MenuItem label="Patterns start page" icon="grid" onClick={() => onGoTo("/patterns")} />
	</>
);

/** The name of the page patterns are worked on, and from there the way to the ones like it. */
const WorkPageMenu = ({
	at,
	onPlay,
	isAlone,
}: Pick<IPageSwitchProps, "onPlay"> & {
	at: TWorkAddress;
	/** With the way to the editor in it, for a bar with nothing else that leads there. */
	isAlone: boolean;
}) => {
	const navigate = useNavigate();
	const goTo = (address: TPatternsAddress) => {
		const play = PLAY_PAGES.find((page) => page.address === address);
		if (onPlay && play) {
			onPlay(play.address);
		} else {
			void navigate({ to: address });
		}
	};
	return (
		<Menu>
			<MenuTrigger size={isAlone ? "md" : "sm"}>
				<h1 className={styles.name}>{WORK_PAGES.find(({ address }) => address === at)?.name}</h1>
			</MenuTrigger>

			<MenuPopup>
				{isAlone && (
					<>
						<MenuItem
							label="Editor"
							icon="edit"
							description="Draw your own"
							onClick={() => void navigate({ to: editorAddress() })}
						/>

						<MenuSeparator />
					</>
				)}

				<PatternPageItems at={at} onGoTo={goTo} />
			</MenuPopup>
		</Menu>
	);
};

/**
 * The editor and the patterns as two halves of one switch, after the app's name in each top bar.
 * The half this page is in is filled and says which page it is, with the ones like it in a menu
 * there; on the start page, which is in neither, none is. The other half goes back to where that one
 * was left, and the filled one up to its start page. Both are real links (a new tab, back and forward
 * work); leaving the editor keeps what's open first (`openPatternPage()`).
 */
export const PageSwitch = ({
	at,
	kindName,
	onGoToPatterns,
	onStartDrawing,
	onPlay,
	isCompact = false,
}: IPageSwitchProps) => {
	const patterns = usePatternsAddress();
	const editor = useEditorsAddress();
	const work = WORK_PAGES.find(({ address }) => address === at)?.address;
	useEffect(() => {
		if (work || at === "/patterns") {
			rememberPatternsPlace(work ?? "/patterns");
		}
	}, [work, at]);
	if (work && isCompact) {
		return (
			<nav className={styles.compact} aria-label="Pages">
				<WorkPageMenu at={work} onPlay={onPlay} isAlone />
			</nav>
		);
	}
	const isInPatterns = work !== undefined || at === "/patterns" || at === "kind";
	return (
		<nav className={styles.switch} aria-label="Pages" data-gives-way={at === "kind" || undefined}>
			{at === "document" ? (
				<Tooltip label="Go to the start page" side="bottom">
					<Link to="/" activeOptions={{ exact: true }} className={styles.page} aria-current="true">
						Editor
					</Link>
				</Tooltip>
			) : at === "/" && editor === "/" ? (
				<Tooltip label="Start a new drawing" side="bottom">
					<Link
						to="/editor"
						className={styles.page}
						onClick={(event) => {
							if (onStartDrawing && isPlainClick(event)) {
								event.preventDefault();
								onStartDrawing();
							}
						}}
					>
						Editor
					</Link>
				</Tooltip>
			) : (
				<Link to={editor} className={styles.page}>
					Editor
				</Link>
			)}

			{isInPatterns ? (
				<span className={styles.lit}>
					{at === "/patterns" ? (
						<span className={styles.page} aria-current="page">
							Patterns
						</span>
					) : (
						<Tooltip label="Go to the patterns start page" side="bottom">
							<Link
								to="/patterns"
								activeOptions={{ exact: true }}
								className={styles.page}
								aria-current="true"
							>
								Patterns
							</Link>
						</Tooltip>
					)}

					{work && <WorkPageMenu at={work} onPlay={onPlay} isAlone={false} />}

					{at === "kind" && (
						<span className={`${styles.page} ${styles.kind}`} aria-current="page">
							<span className={styles.kindName}>{kindName}</span>
						</span>
					)}
				</span>
			) : (
				<a
					href={patterns}
					className={styles.page}
					onClick={(event) => {
						if (onGoToPatterns && isPlainClick(event)) {
							event.preventDefault();
							onGoToPatterns();
						}
					}}
				>
					Patterns
				</a>
			)}
		</nav>
	);
};
