import { useHydrated, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { changedBetweenGradients } from "#/editor/gradients/gradientInHand";
import { gradientToLink } from "#/editor/gradients/gradientLink";
import { anotherGradient } from "#/editor/gradients/gradientThrows";
import { heroOf, loopOfHeroes } from "#/editor/gradients/heroGradients";
import { readyAsItCame } from "#/editor/gradients/readyGradients";
import { sizeOfWindow } from "#/editor/gradients/windowSize";
import { startHistory } from "#/editor/patterns/pictureHistory";

import { Button, useDialogInFront } from "../../kit";
import { useHistoryOf } from "../../patterns/usePictureHistory";
import { ComeToExamples } from "../../shell/ComeToExamples";
import { useUndoKeys } from "../../shell/useUndoKeys";
import { FromPicture } from "../FromPicture";
import { heroPictureOf } from "../readyPicture";
import { RoamScreen } from "../roam/RoamScreen";
import { ROAM_ABOUT, useRoam } from "../roam/useRoam";
import { useRoom } from "../song/useRoom";
import { takePicture, usePictureDrop } from "../usePictureDrop";

import { GradientsShell } from "./GradientsShell";
import { Hero } from "./Hero";
import { LoopWall, ReadyWall, SavedWall } from "./ReadyWall";
import type { IGradientsSearch } from "./useGradientsWall";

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
	const [isSent] = useState(!useHydrated());
	const [comesToExamples] = useState(lookedFor !== undefined);
	useUndoKeys(undo, redo, useDialogInFront() === null);
	const taken = (made: TGradient) => setPicture({ ...made, others: [], place: 0 });
	const drop = usePictureDrop(gradient, taken);
	const navigate = useNavigate();
	const roam = useRoam();
	const room = useRoom(roam);
	const openShown = (shown: TGradient) => {
		const { innerWidth, innerHeight } = window;
		const whole = { ...shown, ...sizeOfWindow(innerWidth, innerHeight) };
		void navigate({
			to: "/gradients/editor",
			hash: readyAsItCame(shown)?.id ?? gradientToLink(whole),
		});
	};
	const { shape, seed } = heroOf(hero).gradient;
	// Another one that was thrown since, or made from a picture, plays by itself.
	const isHero = gradient.shape === shape && gradient.seed === seed;

	return (
		<GradientsShell gradient={gradient}>
			<Hero
				title="Gradients"
				still={heroPictureOf(hero)}
				gradient={gradient}
				onChange={setPicture}
				canUndo={undoneTo !== undefined}
				onUndo={undo}
				loopOf={isHero ? (one) => loopOfHeroes(one, hero) : null}
				drop={drop}
				beside={(_, disabledReason) => (
					<Button
						size="xl"
						variant="soft"
						icon="wand"
						disabled={Boolean(disabledReason)}
						disabledReason={disabledReason}
						onClick={() => setPicture(anotherGradient(gradient))}
					>
						Randomize
					</Button>
				)}
				more={(disabledReason) => (
					<>
						<Button
							size="xl"
							variant="soft"
							icon="endless"
							hint={ROAM_ABOUT}
							disabled={Boolean(disabledReason)}
							disabledReason={disabledReason}
							onClick={() => roam.start({ gradient })}
						>
							Roam
						</Button>

						<FromPicture
							size="xl"
							variant="soft"
							disabledReason={disabledReason}
							onPicture={(picture) => void takePicture(picture, gradient, taken)}
						/>
					</>
				)}
			/>

			<SavedWall />

			<LoopWall />

			<ReadyWall search={lookedFor} />

			<RoamScreen roam={roam} room={room} onOpen={openShown} />

			{comesToExamples && <ComeToExamples isSent={isSent} />}
		</GradientsShell>
	);
};
