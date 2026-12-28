import { createTilePlayer, type TTilesReply, type TTilesRequest } from "./motionTiles";

/** Plays a drawing's motions in small pictures, away from the page (`motionTiles.ts`). */

const scope = self as unknown as {
	onmessage: ((event: MessageEvent<TTilesRequest>) => void) | null;
	postMessage: (reply: TTilesReply, transfer?: Transferable[]) => void;
};

const player = createTilePlayer((reply, transfer) => scope.postMessage(reply, transfer));

scope.onmessage = ({ data }) => player.handle(data);
