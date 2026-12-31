import { useHydrated } from "@tanstack/react-router";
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
import { ComeToExamples } from "../../shell/ComeToExamples";
import { PageMenu } from "../../shell/PageMenu";
import { SupportLink } from "../../shell/SupportLink";
import { TopBar } from "../../shell/TopBar";
import { useUndoKeys } from "../../shell/useUndoKeys";

import { Hero } from "./Hero";
import { LoopWall, ReadyWall, SavedWall } from "./ReadyWall";
import type { IGradientsSearch } from "./useGradientsWall";

import styles from "./GradientsHome.module.css";

interface IGradientsHomeProps {
	/** The one the page opens on, by its id. */
	hero: string;
	/** What the address looks for among all the ready-made ones, or nothing while only a few are out. */
	lookedFor?: IGradientsSearch;
}

/** The gradients' start page (`/gradients`): one to take hold of, and under it every ready-made one. */
export const GradientsHome = ({ hero, lookedFor }: IGradientsHomeProps) => {
	const [opening] = useState(() => startHistory(heroOf(hero).gradient));
	const {
		picture: gradient,
		setPicture,
		undoneTo,
		undo,
		redo,
	} = useHistoryOf(opening, changedBetweenGradients);
	const [isAboutOpen, setAboutOpen] = useState(false);
	const [isSent] = useState(!useHydrated());
	const [comesToExamples] = useState(lookedFor !== undefined);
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

					<ReadyWall search={lookedFor} />
				</main>

				{comesToExamples && <ComeToExamples isSent={isSent} />}
			</div>

			<AboutDialog open={isAboutOpen} onOpenChange={setAboutOpen} />

			<Toaster />
		</TooltipProvider>
	);
};
