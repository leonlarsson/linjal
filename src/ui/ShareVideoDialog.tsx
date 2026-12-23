import { useEffect, useRef, useState } from "react";

import type { TDoc } from "#/doc/schema";
import { exportDoc } from "#/render/exports";

import { Dialog, Hint } from "./kit";

/** As large and as smooth as chats and stories show a video; more is only a larger file to send. */
const SHORT_SIDE = 1080;
const FRAMES_A_SECOND = 30;

interface IShareVideoDialogProps {
	doc: TDoc;
	/** Hands the video to the phone's share sheet; whether it could. */
	onShare: (video: File) => Promise<boolean>;
	onClose: () => void;
}

/**
 * Makes the moving picture as a video a chat takes, then offers it to share. It's made first and
 * shared by a press of its own: a browser only lets a press share, and forgets one by the time a
 * video is done. Closing it stops the making.
 */
export const ShareVideoDialog = ({ doc, onShare, onClose }: IShareVideoDialogProps) => {
	const [progress, setProgress] = useState(0);
	const [video, setVideo] = useState<File | null>(null);
	const [hasFailed, setHasFailed] = useState(false);
	const close = useRef(onClose);
	close.current = onClose;
	useEffect(() => {
		const stopper = new AbortController();
		exportDoc(doc, {
			format: "video",
			scale: Math.min(SHORT_SIDE / Math.min(doc.width, doc.height), 1),
			time: 0,
			framesPerSecond: FRAMES_A_SECOND,
			quality: "high",
			onProgress: setProgress,
			signal: stopper.signal,
		})
			.then((blob) => {
				if (!stopper.signal.aborted) {
					const extension = blob.type === "video/webm" ? "webm" : "mp4";
					setVideo(new File([blob], `video.${extension}`, { type: blob.type }));
				}
			})
			.catch(() => !stopper.signal.aborted && setHasFailed(true));
		return () => stopper.abort();
	}, [doc]);
	return (
		<Dialog
			open
			title="Share video"
			onOpenChange={(open) => !open && close.current()}
			confirm={{
				label: video || hasFailed ? "Share" : `Making… ${Math.floor(progress * 100)}%`,
				onConfirm: () => {
					if (video) {
						void onShare(video).then((isShared) => isShared && close.current());
					}
				},
				disabled: !video,
				keepOpen: true,
			}}
		>
			{hasFailed ? (
				<Hint tone="warning">
					This browser couldn't make the video. Export has pictures, and a GIF under Export
					animation.
				</Hint>
			) : (
				<Hint>
					{video
						? "The video is ready. Pick where to send it, or save it to your photos."
						: `The whole loop, ${doc.animation.duration} seconds. Keep this page open while it's made.`}
				</Hint>
			)}
		</Dialog>
	);
};
