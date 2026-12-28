import { type IDisplayList } from "../display/drawList";

import { Follower } from "./follow";
import type { IMoment } from "./moments";
import { type IMotionSvgOptions, MotionWriter } from "./write";

/**
 * An animation as one SVG that plays by itself, in a browser or an `<img>`. It's handed what's
 * drawn at each of its moments (`momentsOf()` says which are worth a look), follows every shape
 * from one to the next and writes each down once with the keyframes that take it there, so it
 * moves as smoothly as the screen does and grows with what's in it, not with how long it is.
 */
export const startMotionSvg = (duration: number, options: IMotionSvgOptions = {}) => {
	const follower = new Follower();

	return {
		add: (list: IDisplayList, moment: Pick<IMoment, "share" | "isFrame">) =>
			follower.add(list, moment.share, moment.isFrame),
		/** Writes the file, saying how far along it is; what it gives back at the end is the file. */
		write: () => new MotionWriter(follower, duration, options).write(),
	};
};

export { momentsOf } from "./moments";

export type { IMoment, IMotionSvgOptions };
