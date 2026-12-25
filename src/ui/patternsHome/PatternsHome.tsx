import { useState } from "react";

import type { IListedExample } from "#/editor/shownExamples";
import { APP_NAME } from "#/lib/app";

import { AboutDialog } from "../AboutDialog";
import { ByWidth } from "../ByWidth";
import { Button, IconButton, TooltipProvider } from "../kit";
import { PageSwitch } from "../PageSwitch";
import { SupportLink } from "../SupportLink";
import { TopBar } from "../TopBar";
import { usePatternInAddress } from "../usePatternInAddress";

import { ExampleTiles } from "./ExampleTiles";
import { Hero } from "./Hero";
import { KindTiles } from "./KindTiles";
import { PlayTiles } from "./PlayTiles";

import styles from "./PatternsHome.module.css";

/**
 * The patterns' start page (`/patterns`): the generator at work on one, then its kinds, a few
 * examples and the other pages there are to play with patterns on. The server sends all of it, so it reads the same without scripts. Every picture that
 * isn't the visitor's own is ready-made, and nothing moves.
 */
export const PatternsHome = ({ examples }: { examples: IListedExample[] }) => {
	const [isAboutOpen, setAboutOpen] = useState(false);
	usePatternInAddress();
	return (
		<TooltipProvider>
			<div className={styles.bar}>
				<TopBar
					keepsName="unlessTiny"
					linksToEditor
					narrow="ends"
					lead={<PageSwitch current="patterns" />}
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

			<main className={styles.page}>
				<Hero />

				<div className={styles.below}>
					<KindTiles />

					<ExampleTiles examples={examples} />

					<PlayTiles />
				</div>
			</main>

			<AboutDialog open={isAboutOpen} onOpenChange={setAboutOpen} />
		</TooltipProvider>
	);
};
