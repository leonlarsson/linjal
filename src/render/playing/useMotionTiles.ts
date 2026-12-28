import { useEffect, useRef, useState } from "react";

import {
	createTilePlayer,
	type ITilesJob,
	type TTilesReply,
	type TTilesRequest,
} from "./motionTiles";

interface IPlayer {
	send: (request: TTilesRequest) => void;
	close: () => void;
}

/** A worker that plays the tiles, or the page itself where it can't have one. */
const openPlayer = (onReply: (reply: TTilesReply) => void): IPlayer => {
	try {
		const worker = new Worker(new URL("./motionTilesWorker.ts", import.meta.url), {
			type: "module",
		});
		worker.onmessage = ({ data }: MessageEvent<TTilesReply>) => onReply(data);

		return {
			send: (request) => worker.postMessage(request),
			close: () => worker.terminate(),
		};
	} catch {
		const player = createTilePlayer(onReply);

		return { send: player.handle, close: player.stop };
	}
};

/**
 * Plays a drawing's motions in the canvases given to it.
 * `whyOff` says of each looked at so far why it can't be put on this drawing, or null when it can.
 */
export const useMotionTiles = (job: ITilesJob | null, shownIds: string[]) => {
	const canvases = useRef(new Map<string, HTMLCanvasElement>());
	const player = useRef<IPlayer>(null);
	const [whyOff, setWhyOff] = useState<Record<string, string | null>>({});
	useEffect(() => {
		const opened = openPlayer((reply) => {
			if (reply.kind === "known") {
				setWhyOff((known) =>
					known[reply.motionId] === reply.whyOff
						? known
						: { ...known, [reply.motionId]: reply.whyOff },
				);

				return;
			}

			for (const { motionId, image } of reply.frames) {
				const canvas = canvases.current.get(motionId);

				if (canvas) {
					if (canvas.width !== image.width || canvas.height !== image.height) {
						canvas.width = image.width;
						canvas.height = image.height;
					}

					const ctx = canvas.getContext("2d");
					ctx?.clearRect(0, 0, canvas.width, canvas.height);
					ctx?.drawImage(image, 0, 0);
				}

				image.close();
			}

			requestAnimationFrame(() => opened.send({ kind: "shown" }));
		});
		player.current = opened;

		return () => {
			player.current = null;
			opened.close();
		};
	}, []);
	useEffect(() => {
		if (job) {
			player.current?.send({ kind: "job", job });
		}
	}, [job]);
	const shown = shownIds.join();
	useEffect(() => {
		player.current?.send({ kind: "show", motionIds: shownIds });
	}, [shown]);
	const canvasOf = (motionId: string) => (canvas: HTMLCanvasElement | null) => {
		if (canvas) {
			canvases.current.set(motionId, canvas);
		} else {
			canvases.current.delete(motionId);
		}
	};

	return { canvasOf, whyOff };
};
