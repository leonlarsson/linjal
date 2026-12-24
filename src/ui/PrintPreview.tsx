import { useEffect, useRef, useState } from "react";

import type { IPdfPage } from "#/doc/pdfWriter";
import type { TPrintSettings } from "#/doc/printLayout";
import type { TDoc } from "#/doc/schema";
import { drawPrintPage, type IPrintable, printableOf } from "#/render/printExport";

import styles from "./PrintPreview.module.css";

interface IPrintPreviewProps {
	/** Null for the moment it takes to work out. */
	printable: IPrintable | null;
	/** What it shows, for someone who can't see it. */
	name: string;
}

/** Room round the paper, in px, so its edges show against what's behind it. */
const MARGIN = 14;

/** How far in from each side of the page the paper is cut, as shares of it. */
const insetOf = ({ trim, width, height }: IPdfPage) =>
	[trim.minY / height, 1 - trim.maxX / width, 1 - trim.maxY / height, trim.minX / width]
		.map((share) => `${share * 100}%`)
		.join(" ");

/** The pages as they'll come out of the printer: the paper, the picture on it and the marks. */
export const PrintPreview = ({ printable, name }: IPrintPreviewProps) => {
	const list = printable?.list;
	const page = printable?.layout.pages[0];
	const room = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const [size, setSize] = useState({ width: 0, height: 0 });
	useEffect(() => {
		const element = room.current;
		if (!element) {
			return;
		}
		const observer = new ResizeObserver(([entry]) => {
			const { width, height } = entry.contentRect;
			setSize({ width, height });
		});
		observer.observe(element);
		return () => observer.disconnect();
	}, []);
	const scale = page
		? Math.max(
				Math.min((size.width - MARGIN * 2) / page.width, (size.height - MARGIN * 2) / page.height),
				0,
			)
		: 0;
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");
		if (!ctx || !list || !page || scale === 0) {
			return;
		}
		const ratio = window.devicePixelRatio || 1;
		ctx.canvas.width = Math.max(Math.round(page.width * scale * ratio), 1);
		ctx.canvas.height = Math.max(Math.round(page.height * scale * ratio), 1);
		drawPrintPage(ctx, list, page, scale * ratio);
	}, [list, page, scale]);
	return (
		<div ref={room} className={styles.room}>
			{page && (
				<div
					className={styles.page}
					style={{ width: page.width * scale, height: page.height * scale }}
				>
					<canvas ref={canvas} role="img" aria-label={name} />

					{/* Where it's cut, once there's something outside that. */}
					{page.trim.minX > 0 && <div className={styles.trim} style={{ inset: insetOf(page) }} />}
				</div>
			)}
		</div>
	);
};

/**
 * The document laid on its paper, worked out after the page has had a turn: finding out whether
 * the drawing goes on past its edge takes a while for a heavy one, and a field being dragged
 * mustn't wait for it.
 */
export const usePrintable = (doc: TDoc, time: number, settings: TPrintSettings | null) => {
	const [printable, setPrintable] = useState<IPrintable | null>(null);
	useEffect(() => {
		if (!settings) {
			return;
		}
		const request = requestAnimationFrame(() => setPrintable(printableOf(doc, time, settings)));
		return () => cancelAnimationFrame(request);
	}, [doc, time, settings]);
	return settings ? printable : null;
};
