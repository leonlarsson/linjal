import { createNameMaker, type INameReply, type INameRequest } from "./maker";
import { buffersOf } from "./pack";

/**
 * Makes the frames of a word's picture away from the page (`createNameFrames()`), so typing never
 * waits for a picture and a moving one never waits for the page.
 */
const scope = self as unknown as {
	onmessage: ((event: MessageEvent<INameRequest>) => void) | null;
	postMessage: (reply: INameReply, transfer: ArrayBufferLike[]) => void;
};

const make = createNameMaker();

scope.onmessage = ({ data }) => {
	const reply = make(data);
	scope.postMessage(reply, reply.list ? buffersOf(reply.list) : []);
};
