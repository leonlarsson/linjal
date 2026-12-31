import type { TGradient } from "#/doc/gradients/gradientSchema";

import { IconButton } from "../../kit";
import { OverTools } from "../stage/OverTools";

import { FollowFields } from "./FollowFields";
import { RoomLine } from "./RoomLine";
import type { TSoundInHand } from "./useSound";

import styles from "./SongBar.module.css";

interface IRoomBarProps {
	sound: TSoundInHand;
	gradient: TGradient;
}

/** The room a gradient moves to: whether it's being listened to, what's heard, and how it's followed. */
export const RoomBar = ({ sound, gradient }: IRoomBarProps) => {
	const { room, followed, onFollow } = sound;
	const isAsking = room.state === "asking";

	return (
		<OverTools label="The room">
			<span
				className={styles.state}
				role="status"
				data-on={room.state === "listening" || undefined}
			>
				{isAsking
					? "Sound from the microphone is never recorded or sent."
					: room.state === "listening"
						? "Listening"
						: "Paused"}
			</span>

			{!isAsking && <RoomLine room={room} gradient={gradient} />}

			{!isAsking && <FollowFields followed={followed} onFollow={onFollow} />}

			<IconButton icon="close" label="Stop listening" onClick={room.leave} />
		</OverTools>
	);
};
