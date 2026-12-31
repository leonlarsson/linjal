import { useRef } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";

import { ScreenDialog } from "../../kit";
import type { TRoomInHand } from "../song/useRoom";

import { Roam } from "./Roam";
import type { TRoamInHand } from "./useRoam";

interface IRoamScreenProps {
	roam: TRoamInHand;
	/** The sound it can move to. */
	room: TRoomInHand;
	onOpen: (gradient: TGradient) => void;
}

/** What roams, over all of the window while it does. */
export const RoamScreen = ({ roam, room, onOpen }: IRoamScreenProps) => {
	const content = useRef<HTMLDivElement>(null);
	const { from, isRoaming, leave } = roam;

	return (
		<ScreenDialog open={isRoaming} onClose={leave} label="Roam" content={content}>
			{isRoaming && from && (
				<Roam
					content={content}
					from={from}
					roam={roam}
					room={room}
					onOpen={(gradient) => {
						leave();
						onOpen(gradient);
					}}
				/>
			)}
		</ScreenDialog>
	);
};
