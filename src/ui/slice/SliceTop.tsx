import { useRef } from "react";

import type { TDoc } from "#/doc/schema";
import type { TSliceSize } from "#/doc/slice";
import { APP_NAME } from "#/lib/app";

import { DocExportMenu } from "../DocExportMenu";
import { Button, IconButton, Tooltip } from "../kit";
import { PageSwitch } from "../PageSwitch";
import { PlayPageName } from "../PlayPageName";
import { SupportLink } from "../SupportLink";
import { TopBar } from "../TopBar";
import { type IUndoButtonsProps, UndoButtons } from "../UndoButtons";
import { useCopiedAddress } from "../useCopiedAddress";
import { useFoldsToFit } from "../useFoldsToFit";
import { useStackedLayout } from "../useMediaQuery";

import pageStyles from "../PatternPage.module.css";
import styles from "./SlicePage.module.css";

const BACK_TO_LINK_ABOUT = "Puts the picture back as the link you opened had it.";

interface ISliceTopProps {
	size: TSliceSize;
	docNow: () => TDoc;
	/** The picture as a link, which is what follows a `#`. */
	linkNow: () => string;
	steps: IUndoButtonsProps;
	/** The way back to the picture as a link had it, and whether it's that now. */
	back: { isThere: boolean; onBack: () => void } | null;
	onOpen: () => void;
	onAbout: () => void;
	/** As the server sends it, before there's a picture its buttons could do anything with. */
	isEarly?: boolean;
}

/** The slice page's top bar. */
export const SliceTop = ({
	size,
	docNow,
	linkNow,
	steps,
	back,
	onOpen,
	onAbout,
	isEarly = false,
}: ISliceTopProps) => {
	const isNarrow = useStackedLayout();
	const topBar = useRef<HTMLElement>(null);
	const folds = useFoldsToFit(topBar, 4, isNarrow ? "stacked" : "row");
	const about = <IconButton icon="info" label={`About ${APP_NAME}`} onClick={onAbout} />;
	const { copyAddress, isCopied } = useCopiedAddress();
	return (
		<TopBar
			ref={topBar}
			keepsName={folds < 4}
			linksToEditor
			narrow="stacked"
			lead={
				<>
					<PageSwitch current={null} />

					<PlayPageName current="/patterns/slice" />

					{isNarrow && (
						<span className={pageStyles.cup}>
							{about}

							<SupportLink isCompact />
						</span>
					)}
				</>
			}
			trail={
				<div className={`${pageStyles.actions} ${isEarly ? styles.early : ""}`} inert={isEarly}>
					{!isNarrow && about}

					<span className={styles.undo}>
						<UndoButtons {...steps} />
					</span>

					<Button
						icon="link"
						isDone={isCopied}
						isCompact={folds >= 2}
						onClick={() =>
							void copyAddress(
								`/patterns/slice#${linkNow()}`,
								"Anyone who opens it sees this picture.",
							)
						}
					>
						Copy link
					</Button>

					{back && (
						<Tooltip label={BACK_TO_LINK_ABOUT}>
							<Button
								icon="undo"
								isCompact={isNarrow || folds >= 1}
								disabled={back.isThere}
								onClick={back.onBack}
							>
								Back to link
							</Button>
						</Tooltip>
					)}

					{!isNarrow && <SupportLink isCompact={folds >= 1} />}

					<DocExportMenu docNow={docNow} size={size} isCompact={folds >= 3} />

					<Button variant="primary" icon="edit" isCompact={folds >= 4} onClick={onOpen}>
						Open in editor
					</Button>
				</div>
			}
		/>
	);
};
