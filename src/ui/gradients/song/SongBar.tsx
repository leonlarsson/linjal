import type { TGradient } from "#/doc/gradients/gradientSchema";

import { IconButton } from "../../kit";
import { OverTools } from "../stage/OverTools";

import { FollowFields } from "./FollowFields";
import { SongLine } from "./SongLine";
import type { TSoundInHand } from "./useSound";

interface ISongBarProps {
	sound: TSoundInHand;
	gradient: TGradient;
	isPlaying: boolean;
	onGoTo: () => void;
}

/** The song a gradient moves to: where it is, and how it's followed. */
export const SongBar = ({ sound, gradient, isPlaying, onGoTo }: ISongBarProps) => {
	const { song, followed, onFollow } = sound;
	const { inHand, remove } = song;

	return (
		inHand && (
			<OverTools label={inHand.song.name}>
				<SongLine
					sound={inHand.song.sound}
					player={inHand.player}
					gradient={gradient}
					isPlaying={isPlaying}
					onGoTo={onGoTo}
				/>

				<FollowFields followed={followed} onFollow={onFollow} />

				<IconButton icon="close" label={`Remove ${inHand.song.name}`} onClick={remove} />
			</OverTools>
		)
	);
};
