/** How long an export works before the page gets a turn, in ms: less than a frame of the screen. */
const TURN = 10;

let lastTurn = 0;

/**
 * Lets the page breathe between frames, so the progress bar moves.
 * Small frames share a turn.
 * It waits for a message and not a timer.
 */
export const breathe = async (signal?: AbortSignal) => {
	if (performance.now() - lastTurn > TURN) {
		await new Promise<void>((resolve) => {
			const { port1, port2 } = new MessageChannel();
			port1.onmessage = () => {
				port1.close();
				resolve();
			};
			port2.postMessage(null);
		});
		lastTurn = performance.now();
	}

	signal?.throwIfAborted();
};
