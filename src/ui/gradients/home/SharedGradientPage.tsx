import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { changedBetweenGradients } from "#/editor/gradients/gradientInHand";
import { gradientToLink } from "#/editor/gradients/gradientLink";
import { nameOfGradient } from "#/editor/gradients/readyGradients";
import { startHistory } from "#/editor/patterns/pictureHistory";
import { fetchSharedGradient, ShareError } from "#/editor/sharing/shares";

import { useDialogInFront } from "../../kit";
import { useHistoryOf } from "../../patterns/usePictureHistory";
import { LinkScreen } from "../../shell/LinkScreen";
import { useUndoKeys } from "../../shell/useUndoKeys";
import { sharedByLinkWords, ViewNote } from "../../shell/ViewNote";
import { GradientExport } from "../export/GradientExport";
import { useGradientNow } from "../useGradientNow";

import { ExampleColors } from "./ExampleColors";
import { GradientsShell } from "./GradientsShell";
import { Hero } from "./Hero";

interface IArrived {
	gradient: TGradient;
	expiresAt: string | null;
}

const SharedGradient = ({ gradient, expiresAt }: IArrived) => {
	const [opening] = useState(() => startHistory(gradient));
	const { picture, setPicture, undoneTo, undo, redo } = useHistoryOf(
		opening,
		changedBetweenGradients,
	);
	const now = useGradientNow(picture);
	useUndoKeys(undo, redo, useDialogInFront() === null);

	return (
		<GradientsShell gradient={now}>
			<ViewNote>{sharedByLinkWords(expiresAt)}</ViewNote>

			<Hero
				title={nameOfGradient(gradient)}
				gradient={now}
				onChange={setPicture}
				canUndo={undoneTo !== undefined}
				onUndo={undo}
				addressOf={gradientToLink}
				beside={(seenNow, disabledReason) => (
					<GradientExport
						size="xl"
						variant="soft"
						gradient={now}
						seenNow={seenNow}
						disabledReason={disabledReason}
					/>
				)}
			/>

			<ExampleColors gradient={now} />
		</GradientsShell>
	);
};

/**
 * A gradient shared by short link (`/g/<id>`), once it's read.
 * Nothing is kept in this browser until it's opened in the editor.
 */
export const SharedGradientPage = ({ id }: { id: string }) => {
	const navigate = useNavigate();
	const [arrived, setArrived] = useState<IArrived | null>(null);
	const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
	const [failure, setFailure] = useState<string | null>(null);
	useEffect(() => {
		let isCurrent = true;
		const now =
			<T,>(set: (value: T) => void) =>
			(value: T) => {
				if (isCurrent) {
					set(value);
				}
			};
		fetchSharedGradient(id, now(setSecondsLeft))
			.then(now(setArrived))
			.catch((error) =>
				now(setFailure)(error instanceof ShareError ? error.message : "Try again in a moment."),
			);

		return () => {
			isCurrent = false;
		};
	}, [id]);

	return arrived ? (
		<SharedGradient {...arrived} />
	) : (
		<LinkScreen
			noun="gradient"
			secondsLeft={secondsLeft}
			failure={failure}
			goOnLabel="Go to gradients"
			onGoOn={() => void navigate({ to: "/gradients" })}
		/>
	);
};
