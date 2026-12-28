import { openKeptDoc } from "#/editor/keeping/keptDocs";
import { openPatternPage } from "#/editor/keeping/patternsPlace";
import { openDocFromFile } from "#/editor/keeping/savingToFile";
import {
	ARTBOARD_SIZES,
	FIRST_SIZE,
	startBlank,
	startFromImport,
	startPattern,
} from "#/editor/keeping/startingDocs";
import { editor } from "#/editor/store/store";
import { sizeWords } from "#/lib/size";
import { timeSince } from "#/lib/timeSince";

import { useKeptDocs } from "../dialogs/useKeptDocs";
import { MenuBar, MenuBarMenu, MenuGroupLabel, MenuItem, MenuSeparator, SubMenu } from "../kit";

const MOST_RECENT = 8;

interface IHomeFileMenuProps {
	kept: ReturnType<typeof useKeptDocs>["kept"];
}

/** The editor's File menu as far as it goes with nothing open: what makes or opens something. */
export const HomeFileMenu = ({ kept }: IHomeFileMenuProps) => (
	<MenuBar>
		<MenuBarMenu label="File">
			<SubMenu label="New">
				<MenuGroupLabel>Blank artboard</MenuGroupLabel>

				{ARTBOARD_SIZES.map((size) => (
					<MenuItem
						key={size.id}
						label={size.name}
						shortcut={sizeWords(size)}
						onClick={() => startBlank(size)}
					/>
				))}

				<MenuSeparator />

				<MenuItem label="Pattern…" onClick={() => startPattern(FIRST_SIZE)} />
			</SubMenu>

			<MenuItem label="Open…" onClick={() => void openDocFromFile()} />

			<SubMenu label="Open recent" disabled={!kept?.length}>
				{(kept ?? []).slice(0, MOST_RECENT).map(({ id, name, changedAt }) => (
					<MenuItem
						key={id}
						label={name}
						shortcut={timeSince(changedAt)}
						onClick={() => void openKeptDoc(id)}
					/>
				))}
			</SubMenu>

			<MenuSeparator />

			<MenuItem label="Import…" onClick={startFromImport} />

			<MenuItem label="Paste SVG code…" onClick={() => editor().setDialog("pasteSvg")} />

			<MenuSeparator />

			<MenuItem label="Patterns page" onClick={() => void openPatternPage()} />
		</MenuBarMenu>
	</MenuBar>
);
