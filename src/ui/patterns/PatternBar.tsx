import { type ComponentProps, type ReactNode, useRef } from "react";

import { APP_NAME } from "#/lib/app";

import {
	Button,
	Icon,
	IconButton,
	Menu,
	MenuItem,
	MenuPopup,
	MenuSeparator,
	MenuTrigger,
	type TIconName,
	Tooltip,
} from "../kit";
import { PageMenu } from "../shell/PageMenu";
import { SupportLink, SupportMenuItem } from "../shell/SupportLink";
import { TopBar } from "../shell/TopBar";
import { type IUndoButtonsProps, UndoButtons } from "../shell/UndoButtons";
import { useFoldsToFit } from "../shell/useFoldsToFit";
import { useStackedLayout } from "../shell/useMediaQuery";

import styles from "./PatternBar.module.css";

interface IPatternBarProps extends Pick<ComponentProps<typeof PageMenu>, "at" | "onPlay"> {
	/** Undo and Redo, unless the page has them nearer the hand. */
	undo?: IUndoButtonsProps;
	copyLink: { isDone: boolean; onClick: () => void };
	/** The picture as the link the page was opened by had it, for a page opened by one. */
	back?: { about: string; isThere: boolean; onBack: () => void } | null;
	/** Where it can be carried on with: the editor, or the generator. */
	openIn: { label: string; icon: TIconName; onClick: () => void };
	/** The page's Export, given how it's shown here. */
	exportMenu: (look: { variant: "soft"; isCompact: boolean }) => ReactNode;
	/** What else the page can do, as items of the menu at the end. */
	more?: ReactNode;
	onAbout: () => void;
	/** As the server sends it, before there's a picture its buttons could do anything with. */
	isEarly?: boolean;
	className?: string;
}

/**
 * The top bar of every page patterns are made and worked on, the same on each: the pages menu, and
 * at the right what's done with a picture one likes, with everything else in a menu at the end. It's
 * one row in any window: on a phone its buttons are their icons, and what still doesn't fit moves
 * into that menu.
 */
export const PatternBar = ({
	at,
	onPlay,
	undo,
	copyLink,
	back,
	openIn,
	exportMenu,
	more,
	onAbout,
	isEarly = false,
	className,
}: IPatternBarProps) => {
	const isNarrow = useStackedLayout();
	const bar = useRef<HTMLElement>(null);
	// Words first, then the app's name, then Copy link and Open in go into the menu.
	const folds = useFoldsToFit(bar, 4, isNarrow ? "narrow" : "wide");
	const isCompact = isNarrow || folds >= 1;

	return (
		<TopBar
			ref={bar}
			isRoomy
			keepsName={folds < 2}
			linksHome
			narrow="ends"
			className={className}
			lead={<PageMenu at={at} onPlay={onPlay} />}
			trail={
				<div className={styles.actions} data-is-early={isEarly || undefined} inert={isEarly}>
					{undo && <UndoButtons {...undo} />}

					{back && !isCompact && (
						<Tooltip label={back.about}>
							<Button variant="ghost" icon="undo" disabled={back.isThere} onClick={back.onBack}>
								Back to link
							</Button>
						</Tooltip>
					)}

					{folds < 3 && (
						<span className={styles.toured} data-tour="share">
							<Button
								variant="ghost"
								icon="link"
								isDone={copyLink.isDone}
								isCompact={isCompact}
								onClick={copyLink.onClick}
							>
								Copy link
							</Button>
						</span>
					)}

					{folds < 4 && (
						<IconButton icon={openIn.icon} label={openIn.label} onClick={openIn.onClick} />
					)}

					<SupportLink isCompact={isCompact} />

					<span className={styles.toured} data-tour="save">
						{exportMenu({ variant: "soft", isCompact: isNarrow })}
					</span>

					<Menu>
						<MenuTrigger iconOnly label="More" tooltip="More">
							<Icon name="more" size={18} />
						</MenuTrigger>

						<MenuPopup align="end">
							{back && isCompact && (
								<>
									<MenuItem
										label="Back to link"
										icon="undo"
										description={back.about}
										disabled={back.isThere}
										onClick={back.onBack}
									/>

									<MenuSeparator />
								</>
							)}

							{folds >= 3 && <MenuItem label="Copy link" icon="link" onClick={copyLink.onClick} />}

							{folds >= 4 && (
								<MenuItem label={openIn.label} icon={openIn.icon} onClick={openIn.onClick} />
							)}

							{folds >= 3 && <MenuSeparator />}

							{more && (
								<>
									{more}

									<MenuSeparator />
								</>
							)}

							<MenuItem label={`About ${APP_NAME}`} icon="info" onClick={onAbout} />

							<SupportMenuItem />
						</MenuPopup>
					</Menu>
				</div>
			}
		/>
	);
};
