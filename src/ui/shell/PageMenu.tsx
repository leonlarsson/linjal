import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { editorAddress } from "#/editor/keeping/docInHand";
import { rememberPatternsPlace, type TPatternsAddress } from "#/editor/patterns/patternsPlace";
import { GRADIENTS_ARE_LISTED } from "#/lib/app";

import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "../kit";
import { MAKING_PAGES, PLAY_PAGES, type TPlayAddress } from "../patterns/playPages";

import styles from "./PageMenu.module.css";

const WORK_PAGES = [...MAKING_PAGES, ...PLAY_PAGES];

type TWorkAddress = (typeof WORK_PAGES)[number]["address"];

type TGradientsAddress = "/gradients" | "/gradients/editor";

interface IPageMenuProps {
	at: "/" | "document" | "/patterns" | "kind" | TWorkAddress | TGradientsAddress;
	/** With `at="kind"`: the kind's name. */
	kindName?: string;
	/**
	 * What going to the patterns takes, for the editor, which keeps what's open first.
	 * It's handed in, so a page without the editor doesn't load it for this menu.
	 */
	onGoToPatterns?: (address: TPatternsAddress) => void;
	/** On the start page with nothing open: what Editor does there, since it would lead nowhere. */
	onStartDrawing?: () => void;
	onPlay?: (address: TPlayAddress) => void;
}

interface IPatternPageItemsProps {
	at?: IPageMenuProps["at"];
	onGoTo: (address: TPatternsAddress) => void;
}

/** The patterns pages as a menu's items: where one is made, what else to do with one, their start page. */
export const PatternPageItems = ({ at, onGoTo }: IPatternPageItemsProps) => {
	const itemOf = ({ id, name, icon, line, address }: (typeof WORK_PAGES)[number]) => (
		<MenuItem
			key={id}
			label={name}
			icon={address === at ? "check" : icon}
			description={line}
			onClick={() => address !== at && onGoTo(address)}
		/>
	);

	return (
		<>
			{MAKING_PAGES.map(itemOf)}

			<MenuSeparator />

			{PLAY_PAGES.map(itemOf)}

			<MenuSeparator />

			<MenuItem
				label="Patterns start page"
				icon={at === "/patterns" ? "check" : "grid"}
				onClick={() => at !== "/patterns" && onGoTo("/patterns")}
			/>
		</>
	);
};

/**
 * Where in the app this is, after its name in each top bar, and a menu from there to every other page.
 * Leaving the editor keeps what's open first.
 */
export const PageMenu = ({
	at,
	kindName,
	onGoToPatterns,
	onStartDrawing,
	onPlay,
}: IPageMenuProps) => {
	const navigate = useNavigate();
	const work = WORK_PAGES.find(({ address }) => address === at);
	useEffect(() => {
		if (work || at === "/patterns") {
			rememberPatternsPlace(work?.address ?? "/patterns");
		}
	}, [work, at]);
	const goTo = (address: TPatternsAddress) => {
		const play = PLAY_PAGES.find((page) => page.address === address);

		if (onPlay && play) {
			onPlay(play.address);
		} else if (onGoToPatterns) {
			onGoToPatterns(address);
		} else {
			void navigate({ to: address });
		}
	};
	const goToGradients = (address: TGradientsAddress) => {
		if (at !== address) {
			void navigate({ to: address });
		}
	};
	const goToEditor = () => {
		const address = editorAddress();

		if (at === "/" && address === "/") {
			onStartDrawing?.();
		} else if (at !== "document") {
			void navigate({ to: address });
		}
	};
	const names = {
		"/": "Start page",
		document: "Editor",
		"/patterns": "Patterns",
		"/gradients": "Gradients",
		"/gradients/editor": "Gradient editor",
		kind: kindName,
	};

	return (
		<nav className={styles.menu} aria-label="Pages" data-gives-way={at === "kind" || undefined}>
			<Menu>
				<MenuTrigger>
					{work ? (
						<h1 className={styles.name}>{work.name}</h1>
					) : (
						<span className={styles.name}>{names[at as keyof typeof names]}</span>
					)}
				</MenuTrigger>

				<MenuPopup>
					<MenuItem
						label="Editor"
						icon={at === "document" ? "check" : "edit"}
						description="Draw your own"
						onClick={goToEditor}
					/>

					<MenuSeparator />

					<PatternPageItems at={at} onGoTo={goTo} />

					{(GRADIENTS_ARE_LISTED || at === "/gradients" || at === "/gradients/editor") && (
						<>
							<MenuSeparator />

							<MenuItem
								label="Gradient editor"
								icon={at === "/gradients/editor" ? "check" : "waves"}
								description="Make your own"
								onClick={() => goToGradients("/gradients/editor")}
							/>

							<MenuItem
								label="Gradients start page"
								icon={at === "/gradients" ? "check" : "grid"}
								onClick={() => goToGradients("/gradients")}
							/>
						</>
					)}
				</MenuPopup>
			</Menu>
		</nav>
	);
};
