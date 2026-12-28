import type { IReady } from "../workers/offPage";

import { makeStageWork, type TStageAsk, type TStageReply } from "./patternStageWork";

/** Draws the patterns lines turn into away from the page (`patternStage.ts`). */
const scope = self as unknown as {
	onmessage: ((event: MessageEvent<TStageAsk>) => void) | null;
	postMessage: (reply: TStageReply | IReady, transfer?: Transferable[]) => void;
};

const work = makeStageWork((reply, transfer = []) => scope.postMessage(reply, transfer));

scope.onmessage = ({ data }) => work(data);
scope.postMessage({ kind: "ready" });
