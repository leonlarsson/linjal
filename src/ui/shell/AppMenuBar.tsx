import { openPatternPage } from "#/editor/keeping/patternsPlace";

import { MenuBar, MenuBarMenu, MenuSeparator } from "../kit";

import { AnimationMenu } from "./menus/AnimationMenu";
import { EditMenu } from "./menus/EditMenu";
import { FileMenu } from "./menus/FileMenu";
import { HelpMenu } from "./menus/HelpMenu";
import { ObjectMenu } from "./menus/ObjectMenu";
import { PointsMenu } from "./menus/PointsMenu";
import { SelectMenu } from "./menus/SelectMenu";
import { ViewMenu } from "./menus/ViewMenu";
import { PatternPageItems } from "./PageMenu";

interface IAppMenuBarProps {
	/** As one button whose menu holds the others: the bar has no room for a row of them. */
	isFolded: boolean;
}

export const AppMenuBar = ({ isFolded }: IAppMenuBarProps) => {
	return (
		<MenuBar isFolded={isFolded}>
			{/* The switch is the first the bar has no room for: its pages are here then. */}
			{isFolded && (
				<>
					<MenuBarMenu label="Patterns">
						<PatternPageItems onGoTo={(to) => void openPatternPage({ to })} />
					</MenuBarMenu>

					<MenuSeparator />
				</>
			)}

			<FileMenu />

			<EditMenu />

			<SelectMenu />

			<ObjectMenu />

			<PointsMenu />

			<ViewMenu />

			<AnimationMenu />

			<HelpMenu />
		</MenuBar>
	);
};
