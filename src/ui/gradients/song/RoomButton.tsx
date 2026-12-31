import { canListen } from "#/render/gradients/room";

import { IconButton } from "../../kit";

import type { TRoomInHand } from "./useRoom";

/** Has a gradient move to the sound in the room, or no longer. */
export const RoomButton = ({ room }: { room: TRoomInHand }) => {
	const canHear = canListen();

	return (
		<IconButton
			icon="microphone"
			label="Listen to the room"
			isActive={room.isInHand}
			disabled={!canHear}
			about={canHear ? undefined : "This browser can't listen"}
			onClick={room.isInHand ? room.leave : room.listen}
		/>
	);
};
