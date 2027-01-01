import { useHotkeys } from "@tanstack/react-hotkeys";
import { useHydrated, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { type MouseEvent, useMemo, useState } from "react";

import { bentAlike } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { changedBetweenGradients } from "#/editor/gradients/gradientInHand";
import { HERO_GRADIENTS, WALL_GRADIENTS } from "#/editor/gradients/heroes";
import { foundBy, wordsOfReady } from "#/editor/gradients/readyFound";
import { readyAsItCame, SMOOTH_GRADIENTS } from "#/editor/gradients/readyGradients";
import {
	gradientsIn,
	readyBeside,
	readyLike,
	readyOf,
	type TReady,
} from "#/editor/gradients/readyPages";
import { startHistory } from "#/editor/patterns/pictureHistory";

import { IconPageButton, PageButton, useDialogInFront } from "../../kit";
import { useHistoryOf } from "../../patterns/usePictureHistory";
import { useUndoKeys } from "../../shell/useUndoKeys";
import { GradientExport } from "../export/GradientExport";
import { heroPictureOf, pictureOfReady, wallPictureOf } from "../readyPicture";

import { ExampleColors } from "./ExampleColors";
import { GradientsShell } from "./GradientsShell";
import { Hero } from "./Hero";
import { ReadyTile } from "./ReadyTile";
import { lookedForIn } from "./useGradientsWall";

import styles from "./ExamplePage.module.css";
import wall from "./ReadyWall.module.css";

/** How many others are under it, which fill whole rows. */
const OTHERS = 8;

const stillOf = (id: string) => {
	if (HERO_GRADIENTS.includes(id)) {
		return heroPictureOf(id);
	}

	return WALL_GRADIENTS.includes(id) ? wallPictureOf(id) : pictureOfReady(id);
};

const isPlainClick = (event: MouseEvent) =>
	!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;

/** The id of one nothing was done to. */
const idAsItCame = (ready: TReady, gradient: TGradient) => {
	if (ready.through) {
		return JSON.stringify(gradient) === JSON.stringify(ready.gradient) ? ready.id : undefined;
	}

	return readyAsItCame(gradient)?.id;
};

const ExampleInHand = ({ ready }: { ready: TReady }) => {
	const isLoop = ready.through !== undefined;
	const navigate = useNavigate();
	const router = useRouter();
	const [opening] = useState(() => startHistory(ready.gradient));
	const { picture, setPicture, undoneTo, undo, redo, goOnFrom } = useHistoryOf(
		opening,
		changedBetweenGradients,
	);
	const [shown, setShown] = useState(ready);

	// The page stays from one to the next, so the first goes over into it.
	if (shown !== ready) {
		setShown(ready);
		goOnFrom(startHistory(ready.gradient));
	}

	// What the browser remembers of how it was come to, the page as it was sent can't know.
	const state = useLocation({ select: (location) => location.state });
	const from = useHydrated() ? state.gradientsFrom : undefined;
	const { previous, next } = useMemo(() => {
		const { look, query } = lookedForIn(from ?? {});

		return readyBeside(ready, foundBy(SMOOTH_GRADIENTS.filter(look.has), wordsOfReady, query));
	}, [ready, from]);
	const others = useMemo(
		() => (isLoop ? gradientsIn(ready) : readyLike(ready, OTHERS)),
		[ready, isLoop],
	);
	const linkTo = ({ id }: TReady) =>
		({
			to: "/gradients/$id",
			params: { id },
			state: { gradientsFrom: from },
			replace: true,
		}) as const;
	const stepByKey = (one: TReady) => () => {
		// On the picture itself the arrows move what's under the hand.
		if (!document.activeElement?.closest("[role=application]")) {
			void navigate(linkTo(one));
		}
	};
	const isFree = useDialogInFront() === null;
	useHotkeys(
		[
			{
				hotkey: "ArrowLeft",
				callback: stepByKey(previous),
				options: { meta: { name: isLoop ? "Previous loop" : "Previous gradient" } },
			},
			{
				hotkey: "ArrowRight",
				callback: stepByKey(next),
				options: { meta: { name: isLoop ? "Next loop" : "Next gradient" } },
			},
		],
		{ enabled: isFree, conflictBehavior: "allow" },
	);
	useUndoKeys(undo, redo, isFree);

	return (
		<GradientsShell gradient={picture}>
			<Hero
				title={ready.name}
				still={stillOf(ready.through?.[0] ?? ready.id)}
				gradient={picture}
				// What's done to a loop is done to all of it, so it plays on meanwhile.
				onChange={(next) => setPicture(bentAlike(next))}
				loopOf={isLoop ? bentAlike : null}
				canUndo={undoneTo !== undefined}
				onUndo={undo}
				addressOf={(one) => idAsItCame(ready, one)}
				beside={(seenNow, disabledReason) => (
					<GradientExport
						size="xl"
						variant="soft"
						gradient={picture}
						seenNow={seenNow}
						disabledReason={disabledReason}
					/>
				)}
			>
				<div className={`${styles.onPicture} ${styles.back}`}>
					<PageButton
						variant="ghost"
						icon="chevronLeft"
						to={isLoop ? "/gradients" : "/gradients/examples"}
						hash={isLoop ? "loops" : undefined}
						onClick={(event) => {
							if (from && isPlainClick(event) && router.history.canGoBack()) {
								event.preventDefault();
								router.history.back();
							}
						}}
					>
						{isLoop ? "All loops" : "All examples"}
					</PageButton>
				</div>

				<nav aria-label={isLoop ? "Other loops" : "Other gradients"}>
					<span className={`${styles.onPicture} ${styles.previous}`}>
						<IconPageButton
							size="xl"
							icon="chevronLeft"
							label={`Previous: ${previous.name}`}
							shortcut="ArrowLeft"
							{...linkTo(previous)}
						/>
					</span>

					<span className={`${styles.onPicture} ${styles.next}`}>
						<IconPageButton
							size="xl"
							icon="chevronRight"
							label={`Next: ${next.name}`}
							shortcut="ArrowRight"
							{...linkTo(next)}
						/>
					</span>
				</nav>
			</Hero>

			{!isLoop && <ExampleColors gradient={picture} />}

			<section className={wall.wall} aria-labelledby="others">
				<div className={wall.head}>
					<h2 id="others" className={wall.title}>
						{isLoop ? "In this loop" : "More like it"}
					</h2>
				</div>

				<ul className={wall.tiles} data-apart="">
					{others.map((one) => (
						<ReadyTile key={one.id} ready={one} from={from} />
					))}
				</ul>
			</section>
		</GradientsShell>
	);
};

/** The page of one ready-made gradient or loop (`/gradients/<id>`). */
export const ExamplePage = ({ id }: { id: string }) => {
	const ready = readyOf(id);

	return ready && <ExampleInHand ready={ready} />;
};
