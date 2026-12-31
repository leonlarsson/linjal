import { type ISound, soundOf } from "#/doc/gradients/gradientSound";

import type { IPoolReply, IPoolRequest } from "./workerPool";

/** A song as one channel of samples, to be heard through. */
export interface ISoundWork {
	samples: Float32Array;
	sampleRate: number;
}

const scope = self as unknown as {
	onmessage: ((event: MessageEvent<IPoolRequest<ISoundWork>>) => void) | null;
	postMessage: (reply: IPoolReply<ISound>) => void;
};

scope.onmessage = ({ data: { id, work } }) => {
	scope.postMessage({ id, made: soundOf(work.samples, work.sampleRate) });
};
