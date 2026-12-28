import { CatchBoundary } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";

import type { IPatternPicture } from "#/editor/patterns/patternLink";

import { Button } from "../kit";
import { BottomBar } from "../shell/BottomBar";
import { ReportProblem } from "../shell/ErrorScreen";
import { MessageInPlace } from "../shell/ScreenMessage";

import styles from "./PictureBoundary.module.css";

interface IPictureBoundaryProps {
	/** What's drawn inside: another one is tried afresh. */
	picture: IPatternPicture;
	/** What the line under the picture holds, which stays there. */
	controls: ReactNode;
	player?: ReactNode;
	/** Lets go of the pattern for a new one; left out where it isn't this browser's own. */
	onStartAnew?: () => void;
	children: ReactNode;
}

const Nothing = () => null;

/**
 * Round a pattern's large picture: one that can't be drawn says so in its place, and the rest of
 * the page (its settings, undo, the line under it) goes on working, so it can be changed into one
 * that can.
 */
export const PictureBoundary = ({
	picture,
	controls,
	player,
	onStartAnew,
	children,
}: IPictureBoundaryProps) => {
	const [broken, setBroken] = useState<{ picture: IPatternPicture; error: unknown } | null>(null);

	if (broken?.picture !== picture) {
		return (
			<CatchBoundary
				getResetKey={() => picture}
				errorComponent={Nothing}
				onCatch={(error) => setBroken({ picture, error })}
			>
				{children}
			</CatchBoundary>
		);
	}

	return (
		<div className={styles.broken}>
			<MessageInPlace
				isAlert
				title="This pattern can't be drawn"
				actions={
					<>
						{onStartAnew && (
							<Button variant="primary" onClick={onStartAnew}>
								Start with a new pattern
							</Button>
						)}

						<ReportProblem error={broken.error} />
					</>
				}
			>
				{onStartAnew
					? "Undo or change a setting, or start with a new pattern. To keep this one, copy its link first."
					: "Something in it can't be worked out here. If you report it, its link helps."}
			</MessageInPlace>

			<BottomBar start={controls} middle={player} />
		</div>
	);
};
