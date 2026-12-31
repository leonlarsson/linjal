import type { TGradient } from "#/doc/gradients/gradientSchema";

import { IconButton } from "../../kit";
import { OverTools } from "../stage/OverTools";

import { FollowFields } from "./FollowFields";
import { RoomHeard } from "./RoomHeard";
import type { TRoomInHand } from "./useRoom";

interface IRoomBarProps {
	room: TRoomInHand;
	gradient: TGradient;
}

/** The room a gradient moves to: whether it's being listened to, what's heard, and how it's followed. */
export const RoomBar = ({ room, gradient }: IRoomBarProps) => (
	<OverTools label="The room">
		<RoomHeard room={room} gradient={gradient}>
			<FollowFields followed={room.followed} onFollow={room.onFollow} />
		</RoomHeard>

		<IconButton icon="close" label="Stop listening" onClick={room.leave} />
	</OverTools>
);
