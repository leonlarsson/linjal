import { useRef, useState } from "react";

import { notify } from "#/editor/toasts";

import { ConfirmDialog } from "./kit";

/** A picture sent on from a phone is called the same whatever's in it. */
const SHARED_FILE_NAME = "picture.png";

const fileOf = (blob: Blob) => new File([blob], SHARED_FILE_NAME, { type: "image/png" });

/** Whether this browser hands a picture to other apps, as phones do; a computer saves a file. */
const canShareFiles = () =>
	window.matchMedia("(pointer: coarse)").matches &&
	!!navigator.canShare?.({ files: [fileOf(new Blob())] });

/**
 * A picture handed to the phone's share sheet. It's begun as its menu opens (`prepare`), since a
 * browser only lets a fresh click share; one that takes longer than a click lasts is offered with
 * a click of its own (`dialog`).
 */
export const usePictureSharing = (make: () => Promise<Blob>, onShared: () => void) => {
	const [isPossible] = useState(canShareFiles);
	const [isMaking, setIsMaking] = useState(false);
	const [ready, setReady] = useState<File | null>(null);
	const prepared = useRef<Promise<File> | null>(null);
	/** Closed without picking an app, a file isn't shared and hasn't failed. */
	const handOver = async (file: File) => {
		try {
			await navigator.share({ files: [file] });
			onShared();
			return true;
		} catch (error) {
			const isRefused = error instanceof DOMException && error.name === "NotAllowedError";
			setReady(isRefused && file.type === "image/png" ? file : null);
			return false;
		}
	};
	const share = async () => {
		setIsMaking(true);
		try {
			const file = await prepared.current;
			if (file) {
				await handOver(file);
			}
		} catch {
			notify("Couldn't make the picture", "Try a smaller size.", "error");
		}
		setIsMaking(false);
	};
	const prepare = () => {
		if (isPossible) {
			const file = make().then(fileOf);
			file.catch(() => {});
			prepared.current = file;
		}
	};
	const dialog = (
		<ConfirmDialog
			open={ready !== null}
			title="The picture is ready"
			description="Pick where to send it, or save it to your photos."
			confirmLabel="Share"
			onConfirm={() => ready && void handOver(ready)}
			onOpenChange={(open) => !open && setReady(null)}
		/>
	);
	return { isPossible, isMaking, prepare, share, handOver, dialog };
};
