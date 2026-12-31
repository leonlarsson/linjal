import type { ReactNode } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";

import { RoomLine } from "./RoomLine";
import type { TRoomInHand } from "./useRoom";

import styles from "./SongBar.module.css";

interface IRoomHeardProps {
	room: TRoomInHand;
	gradient: TGradient;
	/** How it's followed, once it's heard. */
	children: ReactNode;
}

/** Whether a room is being listened to, and what's heard; while the browser asks, what becomes of that. */
export const RoomHeard = ({ room, gradient, children }: IRoomHeardProps) => {
	const isAsking = room.state === "asking";
	const isListening = room.state === "listening";

	return (
		<>
			<span className={styles.state} role="status" data-on={isListening || undefined}>
				{isAsking
					? "Sound from the microphone is never recorded or sent."
					: isListening
						? "Listening"
						: "Paused"}
			</span>

			{!isAsking && <RoomLine room={room} gradient={gradient} />}

			{!isAsking && children}
		</>
	);
};
