import { openPatternPage } from "#/editor/keeping/persistence";
import { FIRST_SIZE, startBlank } from "#/editor/keeping/startingDocs";
import { useEditor } from "#/editor/store/store";
import { APP_NAME } from "#/lib/app";

import type { useKeptDocs } from "../dialogs/useKeptDocs";
import { Button, IconButton } from "../kit";
import { PageMenu } from "../shell/PageMenu";
import { SupportLink } from "../shell/SupportLink";
import { TopBar } from "../shell/TopBar";
import { useMediaQuery, useNarrowLayout, useTinyLayout } from "../shell/useMediaQuery";

import { HomeFileMenu } from "./HomeFileMenu";

/** Too narrow for the File menu too: the row under the bar has the ways in it holds. */
const NO_ROOM_FOR_MENU = "(max-width: 345px)";

interface IHomeBarProps {
	kept: ReturnType<typeof useKeptDocs>["kept"];
}

/** The start page's bar: the switch to the patterns page, what opens or starts something, and what's about the app. */
export const HomeBar = ({ kept }: IHomeBarProps) => {
	const setDialog = useEditor((s) => s.setDialog);
	const isNarrow = useNarrowLayout();
	const isTiny = useTinyLayout();
	const hasNoRoom = useMediaQuery(NO_ROOM_FOR_MENU);

	return (
		<TopBar
			keepsName={!isTiny}
			narrow="ends"
			lead={
				<>
					<PageMenu
						at="/"
						onGoToPatterns={(to) => void openPatternPage({ to })}
						onStartDrawing={() => startBlank(FIRST_SIZE)}
					/>

					{!hasNoRoom && <HomeFileMenu kept={kept} />}
				</>
			}
			trail={
				isNarrow ? (
					<>
						<SupportLink isCompact />

						<IconButton
							icon="info"
							label={`About ${APP_NAME}`}
							onClick={() => setDialog("about")}
						/>

						<IconButton icon="book" label="Guide" onClick={() => setDialog("guide")} />

						<IconButton
							icon="settings"
							label="Preferences"
							onClick={() => setDialog("preferences")}
						/>
					</>
				) : (
					<>
						<Button variant="ghost" onClick={() => setDialog("about")}>
							About
						</Button>

						<Button variant="ghost" onClick={() => setDialog("guide")}>
							Guide
						</Button>

						<Button variant="ghost" onClick={() => setDialog("preferences")}>
							Preferences
						</Button>

						<SupportLink />
					</>
				)
			}
		/>
	);
};
