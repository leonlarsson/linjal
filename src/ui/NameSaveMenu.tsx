import { useEffect, useRef, useState } from "react";

import type { TDoc } from "#/doc/schema";
import { NAME_SHAPES, nameShapeOf, type TNameShapeId } from "#/editor/names/view";
import { notify } from "#/editor/toasts";
import { downloadBlob, fileNameOf } from "#/lib/download";
import { copyAsPng } from "#/render/copyPng";
import { canExportVideo, exportDoc } from "#/render/exports";

import { ExportDocDialog } from "./ExportDialog";
import {
	ConfirmDialog,
	Menu,
	MenuItem,
	MenuPopup,
	MenuSeparator,
	MenuTrigger,
	useDone,
} from "./kit";
import { NameVideoDialog } from "./NameVideoDialog";
import { SupportMenuItem } from "./SupportLink";

/** A picture sent on from a phone is called the same whatever's in it. */
const SHARED_FILE_NAME = "picture.png";

const fileOf = (blob: Blob) => new File([blob], SHARED_FILE_NAME, { type: "image/png" });

/** Whether this browser hands a picture to other apps, as phones do; a computer saves a file. */
const canShareFiles = () =>
	window.matchMedia("(pointer: coarse)").matches &&
	!!navigator.canShare?.({ files: [fileOf(new Blob())] });

interface INameSaveMenuProps {
	/** The word's picture as a document, composed for a shape. */
	docFor: (shape: TNameShapeId) => Promise<TDoc>;
	/** The shape that's shown, which everything but the PNGs by name is of. */
	shape: TNameShapeId;
	/** Where the picture is in its loop, which a still is of. */
	timeNow: () => number;
	/** Holds the picture as it is while someone picks what to make of it, and until that's made. */
	onHold: (isHeld: boolean) => void;
}

/** Save, a menu of what a word's picture can be saved as: by what it's for first. */
export const NameSaveMenu = ({ docFor, shape, timeNow, onHold }: INameSaveMenuProps) => {
	const { isDone, markDone } = useDone();
	const [isMaking, setIsMaking] = useState(false);
	const [isOpen, setIsOpen] = useState(false);
	const [exported, setExported] = useState<TDoc | null>(null);
	const [ready, setReady] = useState<File | null>(null);
	const [filmed, setFilmed] = useState<TDoc | null>(null);
	const isHeld = isOpen || isMaking || exported !== null || filmed !== null;
	useEffect(() => onHold(isHeld), [isHeld, onHold]);
	/** The picture as it was when the menu opened: what was seen is what's saved. */
	const time = useRef(0);
	/** The one to share, begun as the menu opens: a browser only lets a fresh click share. */
	const shared = useRef<Promise<File> | null>(null);
	const { width, height } = nameShapeOf(shape);
	const pngOf = async (of: TNameShapeId) =>
		exportDoc(await docFor(of), { format: "png", scale: 1, time: time.current });
	const tellFailed = (what: string) =>
		notify(`Couldn't make the ${what}`, "Try again in a moment.", "error");
	const work = async (what: string, make: () => Promise<boolean>) => {
		setIsMaking(true);
		try {
			if (await make()) {
				markDone("save");
			}
		} catch {
			tellFailed(what);
		}
		setIsMaking(false);
	};
	const save = (format: "png" | "svg", of: TNameShapeId) =>
		work(format.toUpperCase(), async () => {
			// A frame's wait first, so the button shows it's working before the page is busy.
			await new Promise((resolve) => setTimeout(resolve, 0));
			const doc = await docFor(of);
			const blob = await exportDoc(doc, { format, scale: 1, time: time.current });
			downloadBlob(blob, `${fileNameOf(doc.name.toLowerCase())}-${of}.${format}`);
			return true;
		});
	/** Hands a file to the phone's share sheet. Closed without picking an app, it isn't shared and hasn't failed. */
	const handOver = async (file: File) => {
		try {
			await navigator.share({ files: [file] });
			markDone("save");
			return true;
		} catch (error) {
			// Refused: the picture took longer to make than the click lasts, so it's offered with a
			// click of its own.
			const isRefused = error instanceof DOMException && error.name === "NotAllowedError";
			setReady(isRefused && file.type === "image/png" ? file : null);
			return false;
		}
	};
	const share = async () => {
		setIsMaking(true);
		try {
			const file = await shared.current;
			if (file) {
				await handOver(file);
			}
		} catch {
			tellFailed("picture");
		}
		setIsMaking(false);
	};
	const [sharesFiles] = useState(canShareFiles);
	return (
		<>
			<Menu
				open={isOpen}
				onOpenChange={(next) => {
					setIsOpen(next);
					if (next) {
						time.current = timeNow();
					}
					if (next && sharesFiles) {
						const file = pngOf(shape).then(fileOf);
						file.catch(() => {});
						shared.current = file;
					}
				}}
			>
				<MenuTrigger
					button={{
						icon: "download",
						isDone: isDone("save"),
						isBusy: isMaking,
						isPrimary: true,
					}}
				>
					Save
				</MenuTrigger>

				<MenuPopup align="end">
					{NAME_SHAPES.map((one) => (
						<MenuItem
							key={one.id}
							label={one.name}
							description={`PNG, ${one.width} × ${one.height} px`}
							onClick={() => void save("png", one.id)}
						/>
					))}

					<MenuSeparator />

					{sharesFiles && (
						<MenuItem
							label="Share picture…"
							description="To a chat, or into your photos"
							onClick={() => void share()}
						/>
					)}

					{sharesFiles && canExportVideo() && (
						<MenuItem
							label="Share video…"
							description="The moving picture, for a chat or a story"
							onClick={() => void docFor(shape).then(setFilmed)}
						/>
					)}

					<MenuItem
						label="Copy as PNG"
						description="To paste into a chat or another app"
						onClick={() =>
							void work("picture", async () =>
								copyAsPng(await docFor(shape), { time: time.current }),
							)
						}
					/>

					<MenuItem
						label="SVG"
						description="Lines and shapes, sharp at any size"
						onClick={() => void save("svg", shape)}
					/>

					<MenuItem
						label="Export animation…"
						description={`Video, GIF or animated SVG, ${width} × ${height}`}
						onClick={() => void docFor(shape).then(setExported)}
					/>

					<MenuSeparator />

					<SupportMenuItem />
				</MenuPopup>
			</Menu>

			<ConfirmDialog
				open={ready !== null}
				title="The picture is ready"
				description="Pick where to send it, or save it to your photos."
				confirmLabel="Share"
				onConfirm={() => ready && void handOver(ready)}
				onOpenChange={(open) => !open && setReady(null)}
			/>

			{filmed && (
				<NameVideoDialog doc={filmed} onShare={handOver} onClose={() => setFilmed(null)} />
			)}

			{exported && (
				<ExportDocDialog
					doc={exported}
					time={time.current}
					wantsAnimation
					onClose={() => setExported(null)}
				/>
			)}
		</>
	);
};
