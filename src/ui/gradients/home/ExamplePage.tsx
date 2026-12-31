import { useHotkeys } from "@tanstack/react-hotkeys";
import { useHydrated, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { type MouseEvent, useMemo, useState } from "react";

import { changedBetweenGradients } from "#/editor/gradients/gradientInHand";
import { HERO_GRADIENTS, WALL_GRADIENTS } from "#/editor/gradients/heroes";
import { foundBy, wordsOfReady } from "#/editor/gradients/readyFound";
import {
	type IReadyGradient,
	readyAsItCame,
	SMOOTH_GRADIENTS,
} from "#/editor/gradients/readyGradients";
import { readyBeside, readyLike, readyOf } from "#/editor/gradients/readyPages";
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

const ExampleInHand = ({ ready }: { ready: IReadyGradient }) => {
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
	const others = useMemo(() => readyLike(ready, OTHERS), [ready]);
	const linkTo = ({ id }: IReadyGradient) =>
		({
			to: "/gradients/examples/$id",
			params: { id },
			state: { gradientsFrom: from },
			replace: true,
		}) as const;
	const stepByKey = (one: IReadyGradient) => () => {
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
				options: { meta: { name: "Previous gradient" } },
			},
			{
				hotkey: "ArrowRight",
				callback: stepByKey(next),
				options: { meta: { name: "Next gradient" } },
			},
		],
		{ enabled: isFree, conflictBehavior: "allow" },
	);
	useUndoKeys(undo, redo, isFree);

	return (
		<GradientsShell gradient={picture}>
			<Hero
				title={ready.name}
				still={stillOf(ready.id)}
				gradient={picture}
				onChange={setPicture}
				canUndo={undoneTo !== undefined}
				onUndo={undo}
				addressOf={(one) => readyAsItCame(one)?.id}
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
						to="/gradients/examples"
						onClick={(event) => {
							if (from && isPlainClick(event) && router.history.canGoBack()) {
								event.preventDefault();
								router.history.back();
							}
						}}
					>
						All examples
					</PageButton>
				</div>

				<nav aria-label="Other gradients">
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

			<ExampleColors gradient={picture} />

			<section className={wall.wall} aria-labelledby="others">
				<div className={wall.head}>
					<h2 id="others" className={wall.title}>
						More like it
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

/** The page of one ready-made gradient (`/gradients/examples/<id>`). */
export const ExamplePage = ({ id }: { id: string }) => {
	const ready = readyOf(id);

	return ready && <ExampleInHand ready={ready} />;
};
