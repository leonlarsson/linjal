import { ButtonsBlock } from "./gallery/ButtonsBlock";
import { IconsBlock } from "./gallery/IconsBlock";
import { InspectorBlock } from "./gallery/InspectorBlock";
import { MenusBlock } from "./gallery/MenusBlock";
import { OverlaysBlock } from "./gallery/OverlaysBlock";
import { RailTabsBlock } from "./gallery/RailTabsBlock";
import { Toaster } from "./Toaster";
import { TooltipProvider } from "./Tooltip";

import styles from "./KitGallery.module.css";

export type TAlign = "left" | "center" | "right";

export const KitGallery = () => {
	return (
		<TooltipProvider>
			<main className={styles.page}>
				<h1 className={styles.pageTitle}>UI kit</h1>

				<ButtonsBlock />

				<MenusBlock />

				<OverlaysBlock />

				<RailTabsBlock />

				<InspectorBlock />

				<IconsBlock />
			</main>

			<Toaster />
		</TooltipProvider>
	);
};
