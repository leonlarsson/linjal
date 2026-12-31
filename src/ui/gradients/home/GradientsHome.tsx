import { type CSSProperties, useState } from "react";

import { changedBetweenGradients } from "#/editor/gradients/gradientInHand";
import { tintOf } from "#/editor/gradients/gradientTint";
import { heroOf } from "#/editor/gradients/heroGradients";
import { startHistory } from "#/editor/patterns/pictureHistory";
import { APP_NAME } from "#/lib/app";

import { AboutDialog } from "../../dialogs/AboutDialog";
import { Button, IconButton, Toaster, TooltipProvider } from "../../kit";
import { useHistoryOf } from "../../patterns/usePictureHistory";
import { ByWidth } from "../../shell/ByWidth";
import { PageMenu } from "../../shell/PageMenu";
import { SupportLink } from "../../shell/SupportLink";
import { TopBar } from "../../shell/TopBar";
import { useUndoKeys } from "../../shell/useUndoKeys";

import { Hero } from "./Hero";
import { LoopWall, ReadyWall, SavedWall } from "./ReadyWall";

import styles from "./GradientsHome.module.css";

interface IGradientsHomeProps {
	/** The one the page opens on, by its id. */
	hero: string;
}

/** The gradients' start page (`/gradients`): one to take hold of, and under it every ready-made one. */
export const GradientsHome = ({ hero }: IGradientsHomeProps) => {
	const [opening] = useState(() => startHistory(heroOf(hero).gradient));
	const {
		picture: gradient,
		setPicture,
		undoneTo,
		undo,
		redo,
	} = useHistoryOf(opening, changedBetweenGradients);
	const [isAboutOpen, setAboutOpen] = useState(false);
	useUndoKeys(undo, redo, !isAboutOpen);

	return (
		<TooltipProvider>
			<div className={styles.page} style={tintOf(gradient) as CSSProperties}>
				<div className={styles.top}>
					<TopBar
						isRoomy
						keepsName="unlessTiny"
						linksHome
						narrow="ends"
						lead={<PageMenu at="/gradients" />}
						trail={
							<ByWidth
								phone={
									<>
										<SupportLink isCompact />

										<IconButton
											icon="info"
											label={`About ${APP_NAME}`}
											onClick={() => setAboutOpen(true)}
										/>
									</>
								}
								wide={
									<>
										<Button variant="ghost" onClick={() => setAboutOpen(true)}>
											About
										</Button>

										<SupportLink />
									</>
								}
							/>
						}
					/>
				</div>

				<main>
					<Hero
						sent={hero}
						gradient={gradient}
						onChange={setPicture}
						canUndo={undoneTo !== undefined}
						onUndo={undo}
					/>

					<SavedWall />

					<LoopWall />

					<ReadyWall />
				</main>
			</div>

			<AboutDialog open={isAboutOpen} onOpenChange={setAboutOpen} />

			<Toaster />
		</TooltipProvider>
	);
};
