import type { IDisplayList } from "../display/drawList";

import { Follower } from "./follow";
import type { IMoment } from "./moments";
import { MotionWriter } from "./write";
import { type IMotionSvgOptions } from "./write/written";

/** An animation as one SVG that plays by itself, in a browser or an `<img>`. */
export const startMotionSvg = (duration: number, options: IMotionSvgOptions = {}) => {
	const follower = new Follower();

	return {
		add: (list: IDisplayList, moment: Pick<IMoment, "share" | "isFrame">) =>
			follower.add(list, moment.share, moment.isFrame),
		write: () => new MotionWriter(follower, duration, options).write(),
	};
};

export { momentsOf } from "./moments";

export type { IMoment, IMotionSvgOptions };
