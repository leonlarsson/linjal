import { EditorAboutDialog } from "../dialogs/EditorAboutDialog";
import { PasteSvgDialog } from "../dialogs/PasteSvgDialog";
import { PreferencesDialog } from "../dialogs/PreferencesDialog";
import { GuideDialog } from "../guide/GuideDialog";
import { HomeScreen } from "../home/HomeScreen";
import { Toaster, TooltipProvider } from "../kit";

import { Question } from "./Question";

import styles from "./AppShell.module.css";

/** The start page under a bar of its own: no document is open, so no tools and only a File menu. */
export const HomeShell = () => (
	<TooltipProvider>
		<div className={styles.homeShell}>
			<HomeScreen />
		</div>

		<PasteSvgDialog />

		<PreferencesDialog />

		<GuideDialog />

		<EditorAboutDialog />

		<Question />

		<Toaster />
	</TooltipProvider>
);
