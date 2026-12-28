import { type ITrail, wallKeyOf } from "#/editor/explore/explore";
import type { TExploreStudio } from "#/render/pictures/exploreStudio";

import { Button, Tooltip } from "../kit";
import { ImageCanvas } from "../patterns/ImageCanvas";

import { nameOfStep } from "./ExploreTile";
import { SHOWN_BEHIND } from "./exploreView";
import { wallPictureOf } from "./readyMade";

import styles from "./ExploreTrail.module.css";

interface IExploreTrailProps {
	trail: ITrail;
	studio: TExploreStudio;
	/** Back out: to the wall from a closer look, or to the wall before. */
	onBack: (() => void) | null;
	onTravel: (at: number) => void;
}

/** The last few walls, small, each the way back to it, and Back out. */
export const ExploreTrail = ({ trail, studio, onBack, onTravel }: IExploreTrailProps) => {
	const { steps, at } = trail;
	const first = Math.max(at - SHOWN_BEHIND, 0);

	return (
		<nav className={styles.trail} aria-label="Where you've been">
			<ol className={styles.steps}>
				{steps.slice(first, at).map((step, index) => {
					const ready = wallPictureOf(step);

					return (
						<li key={wallKeyOf(step)} className={styles.step}>
							<Tooltip label={`Back to ${nameOfStep(step)}`}>
								<button
									type="button"
									className={styles.picture}
									aria-label={`Back to ${nameOfStep(step)}`}
									onClick={() => onTravel(first + index)}
								>
									{ready ? (
										<img className={styles.image} src={ready.small} alt="" draggable={false} />
									) : (
										<ImageCanvas className={styles.image} image={studio.pictureOf(step, "small")} />
									)}
								</button>
							</Tooltip>
						</li>
					);
				})}
			</ol>

			<Tooltip label="Back out" shortcut="Esc">
				<Button size="sm" icon="chevronLeft" disabled={!onBack} onClick={() => onBack?.()}>
					Back
				</Button>
			</Tooltip>
		</nav>
	);
};
