import { drawLook, type IBlockImage, type TBlockLook } from "#/doc/pixels/block/blockKit";

import type { IPoolReply, IPoolRequest } from "../workers/workerPool";

/** Makes the blocks that are built away from the page (`builtBlocks.ts`). */

const scope = self as unknown as {
	onmessage: ((event: MessageEvent<IPoolRequest<TBlockLook>>) => void) | null;
	postMessage: (reply: IPoolReply<IBlockImage>, handedOver: Transferable[]) => void;
};

scope.onmessage = ({ data: { id, work } }) => {
	const made = drawLook(work);
	scope.postMessage(
		{ id, made },
		Object.values(made ?? {}).flatMap((part) => (ArrayBuffer.isView(part) ? [part.buffer] : [])),
	);
};
