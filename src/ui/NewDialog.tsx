import { type ReactNode, useEffect, useRef, useState } from "react";

import { buildDisplayList } from "#/doc/displayList";
import { newDoc } from "#/doc/makers";
import type { TDoc } from "#/doc/schema";
import { type IStarter, STARTERS } from "#/doc/starters";
import { pickFilesToImport } from "#/editor/importing";
import { addRandomPattern, openPatternDialog } from "#/editor/patterns";
import {
	deleteKeptDoc,
	duplicateKeptDoc,
	type IKeptDoc,
	keptDocs,
	openDocFromFile,
	openKeptDoc,
	startDoc,
} from "#/editor/persistence";
import { useEditor } from "#/editor/store";
import { keepOnHotReload } from "#/lib/hot";
import { renderToCanvas } from "#/render/drawCanvas";

import { Dialog, Icon, IconButton, InlineNumber, Tooltip } from "./kit";

import styles from "./NewDialog.module.css";

/** How many times larger than it shows a thumbnail is drawn before it's brought down. */
const OVERSAMPLING = 4;

/** Artboards to start a blank document on. */
const SIZES: { name: string; width: number; height: number }[] = [
	{ name: "Square", width: 512, height: 512 },
	{ name: "Wide", width: 1280, height: 720 },
	{ name: "Tall", width: 1080, height: 1920 },
	{ name: "Icon", width: 64, height: 64 },
];

/** An artboard's proportions at icon size: its longer side fills the icon. */
const glyphSize = (width: number, height: number) => {
	const longest = Math.max(width, height);
	// A small artboard is drawn small, so an icon's square doesn't pass for the large one.
	const side = longest < 256 ? SMALL_GLYPH : GLYPH;
	return { width: (width / longest) * side, height: (height / longest) * side };
};

const GLYPH = 16;
const SMALL_GLYPH = 9;

/** The largest artboard side offered: beyond it a canvas gets too big to draw. */
const MAX_SIDE = 8192;

/** The starters that are drawings to take apart; the empty ones are offered as sizes instead. */
const DRAWINGS = STARTERS.filter((starter) => starter.id !== "blank" && starter.id !== "sprite");

/** Thumbnails already drawn this visit, by what they show and the size they're drawn at. */
const drawnThumbnails = keepOnHotReload(
	"newDialogThumbnails",
	() => new Map<string, HTMLCanvasElement>(),
);

/**
 * Thumbnails waiting to be drawn, one at a time, each in a task of its own: the screen shows
 * first and stays answerable while a busy drawing (a template built from thousands of points)
 * takes its moment.
 */
const thumbnailQueue: (() => void)[] = [];
let isDrawingThumbnails = false;

const drawNextThumbnail = () => {
	const next = thumbnailQueue.shift();
	if (!next) {
		isDrawingThumbnails = false;
		return;
	}
	next();
	setTimeout(drawNextThumbnail, 0);
};

const queueThumbnail = (job: () => void) => {
	thumbnailQueue.push(job);
	if (!isDrawingThumbnails) {
		isDrawingThumbnails = true;
		setTimeout(drawNextThumbnail, 0);
	}
	return () => {
		const at = thumbnailQueue.indexOf(job);
		if (at >= 0) {
			thumbnailQueue.splice(at, 1);
		}
	};
};

/** A document's whole artboard, centred in a picture of this size, drawn large and brought down. */
const pictureOf = (doc: TDoc, width: number, height: number) => {
	const cover = Math.min(width / doc.width, height / doc.height);
	const large = renderToCanvas(
		buildDisplayList(doc, doc.animation.duration * 0.3),
		cover * OVERSAMPLING,
	);
	const picture = document.createElement("canvas");
	picture.width = width;
	picture.height = height;
	const ctx = picture.getContext("2d");
	if (ctx) {
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = "high";
		const shownWidth = large.width / OVERSAMPLING;
		const shownHeight = large.height / OVERSAMPLING;
		ctx.drawImage(
			large,
			(width - shownWidth) / 2,
			(height - shownHeight) / 2,
			shownWidth,
			shownHeight,
		);
	}
	return picture;
};

interface IThumbnailProps {
	/** What it shows, as it stays the same: a template's id, a kept document's id and when it changed. */
	showing: string;
	/** The document, made only once its turn comes (a template is built then). */
	docOf: () => TDoc;
}

/**
 * A small picture of a document: its whole artboard, centred in the card. It's drawn several times as large as it
 * shows and brought down smoothly, since fine lines and glows drawn straight at thumbnail size come out as blocks.
 */
const Thumbnail = ({ showing, docOf }: IThumbnailProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		const element = canvas.current;
		const ctx = element?.getContext("2d");
		if (!element || !ctx) {
			return;
		}
		const ratio = window.devicePixelRatio || 1;
		const width = Math.round(element.clientWidth * ratio);
		const height = Math.round(element.clientHeight * ratio);
		if (width === 0 || height === 0) {
			return;
		}
		const key = `${showing}@${width}x${height}`;
		const show = (picture: HTMLCanvasElement) => {
			element.width = width;
			element.height = height;
			ctx.drawImage(picture, 0, 0);
		};
		const known = drawnThumbnails.get(key);
		if (known) {
			show(known);
			return;
		}
		return queueThumbnail(() => {
			const picture = pictureOf(docOf(), width, height);
			drawnThumbnails.set(key, picture);
			show(picture);
		});
	}, [showing]);
	return <canvas ref={canvas} className={styles.thumb} />;
};

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
	["day", 86_400_000],
	["hour", 3_600_000],
	["minute", 60_000],
];

/** "3 hours ago", "just now". */
const timeSince = (then: number) => {
	const passed = Date.now() - then;
	for (const [unit, length] of UNITS) {
		if (passed >= length) {
			return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(
				-Math.floor(passed / length),
				unit,
			);
		}
	}
	return "just now";
};

interface IKeptCardProps {
	kept: IKeptDoc;
	onOpen: () => void;
	/** Called after the list changed, to read it again. */
	onChange: () => void;
}

/** A saved document, as a row: open it, duplicate it, delete it. */
const KeptRow = ({ kept, onOpen, onChange }: IKeptCardProps) => {
	const { doc } = kept;
	return (
		<li className={styles.row} data-open={kept.isOpen || undefined}>
			<button type="button" className={styles.rowOpen} onClick={onOpen}>
				<span className={styles.rowThumb}>
					<Thumbnail showing={`kept:${doc.id}:${kept.changedAt}`} docOf={() => doc} />
				</span>

				<span className={styles.rowName}>{doc.name}</span>

				{kept.isOpen && <span className={styles.rowMeta}>Current</span>}

				<span className={`${styles.rowMeta} ${styles.rowSize}`}>
					{doc.width} × {doc.height}
				</span>

				<span className={`${styles.rowMeta} ${styles.rowTime}`}>{timeSince(kept.changedAt)}</span>
			</button>

			<span className={styles.rowActions}>
				<IconButton
					size="sm"
					icon="duplicate"
					label={`Duplicate ${doc.name}`}
					onClick={() => void duplicateKeptDoc(doc).then(onChange)}
				/>

				<IconButton
					size="sm"
					icon="trash"
					label={`Delete ${doc.name}`}
					onClick={() => deleteKeptDoc(doc, onChange)}
				/>
			</span>
		</li>
	);
};

const StarterCard = ({ starter, onPick }: { starter: IStarter; onPick: () => void }) => {
	return (
		<Tooltip label={starter.description}>
			<button type="button" className={styles.card} onClick={onPick}>
				<span className={styles.cardThumb}>
					<Thumbnail showing={`template:${starter.id}`} docOf={starter.create} />
				</span>

				<span className={styles.cardName}>{starter.name}</span>
			</button>
		</Tooltip>
	);
};

interface ISize {
	width: number;
	height: number;
}

interface IStartOptionsProps {
	/** The blank artboard's size, held by whoever shows the Create button. */
	size: ISize;
	onSizeChange: (size: ISize) => void;
	/** Read the kept documents again whenever this turns true. */
	isShown: boolean;
	/** Something was picked: a dialog closes itself. */
	onPick: () => void;
	/** Shown under the size fields: the Create button, where no dialog's footer has it. */
	create?: ReactNode;
	/** On a page each column is as tall as what's in it; in the dialog the blocks share rows. */
	isPage?: boolean;
}

/** The first size offered for a blank artboard. */
export const FIRST_SIZE: ISize = { width: SIZES[0].width, height: SIZES[0].height };

/** Starts a blank document on an artboard of a size. */
export const startBlank = (size: ISize) => {
	void startDoc(newDoc({ name: "Untitled", width: size.width, height: size.height }), {
		isFresh: true,
	});
};

/**
 * The ways a document starts, shared by the start page and File → New: a blank artboard, a
 * pattern, a file, the templates and the documents kept in this browser.
 */
export const StartOptions = ({
	size,
	onSizeChange,
	isShown,
	onPick,
	create,
	isPage,
}: IStartOptionsProps) => {
	const [kept, setKept] = useState<IKeptDoc[]>([]);
	const readKept = () => void keptDocs().then(setKept);
	// Read whenever it shows: the list is whatever the browser holds now.
	useEffect(() => {
		if (isShown) {
			void keptDocs().then(setKept);
		}
	}, [isShown]);
	const setSize = onSizeChange;
	const close = onPick;
	return (
		<div className={styles.screen} data-page={isPage || undefined}>
			<div className={styles.side}>
				<section className={`${styles.block} ${styles.blank}`}>
					<h3 className={styles.heading}>Blank</h3>

					<div className={styles.sizes}>
						{SIZES.map((preset) => (
							<button
								key={preset.name}
								type="button"
								className={styles.size}
								aria-pressed={preset.width === size.width && preset.height === size.height}
								onClick={() => setSize({ width: preset.width, height: preset.height })}
								onDoubleClick={() => {
									close();
									startBlank({ width: preset.width, height: preset.height });
								}}
							>
								<span className={styles.sizeGlyph}>
									<span
										className={styles.sizeShape}
										style={glyphSize(preset.width, preset.height)}
									/>
								</span>

								<span className={styles.sizeName}>{preset.name}</span>

								<span className={styles.sizeMeta}>
									{preset.width} × {preset.height}
								</span>
							</button>
						))}
					</div>

					<div className={styles.custom}>
						<InlineNumber
							label="W"
							value={size.width}
							min={1}
							max={MAX_SIDE}
							width={104}
							suffix="px"
							onChange={(width) => setSize({ ...size, width: Math.round(width) })}
						/>

						<InlineNumber
							label="H"
							value={size.height}
							min={1}
							max={MAX_SIDE}
							width={104}
							suffix="px"
							onChange={(height) => setSize({ ...size, height: Math.round(height) })}
						/>
					</div>

					{create}
				</section>

				<section className={`${styles.block} ${styles.open}`}>
					<h3 className={styles.heading}>Start from</h3>

					<div className={styles.sizes}>
						<button
							type="button"
							className={styles.size}
							onClick={() => {
								// On a blank artboard of the size picked, with the generator open on it.
								void startDoc(newDoc({ name: "Pattern", width: size.width, height: size.height }), {
									isFresh: true,
									then: () => openPatternDialog(),
								});
							}}
						>
							<span className={styles.sizeGlyph}>
								<Icon name="wand" size={14} />
							</span>

							<span className={styles.sizeName}>Generate pattern…</span>
						</button>

						<button
							type="button"
							className={styles.size}
							onClick={() => {
								// The same artboard with a whole pattern at random already on it.
								close();
								void startDoc(newDoc({ name: "Pattern", width: size.width, height: size.height }), {
									isFresh: true,
									then: addRandomPattern,
								});
							}}
						>
							<span className={styles.sizeGlyph}>
								<Icon name="dice" size={14} />
							</span>

							<span className={styles.sizeName}>Surprise me</span>
						</button>

						<button
							type="button"
							className={styles.size}
							onClick={() => {
								close();
								// Onto an artboard of its own: what's open stays as it is.
								void startDoc(newDoc({ name: "Untitled" }), { isFresh: true });
								pickFilesToImport();
							}}
						>
							<span className={styles.sizeGlyph}>
								<Icon name="upload" size={14} />
							</span>

							<span className={styles.sizeName}>Import SVG, PDF or image…</span>
						</button>

						<button
							type="button"
							className={styles.size}
							onClick={() => {
								close();
								void openDocFromFile();
							}}
						>
							<span className={styles.sizeGlyph}>
								<Icon name="folder" size={14} />
							</span>

							<span className={styles.sizeName}>Open file…</span>
						</button>
					</div>
				</section>
			</div>

			<div className={styles.main}>
				<section className={`${styles.block} ${styles.templates}`}>
					<h3 className={styles.heading}>Templates</h3>

					<div className={styles.cards}>
						{DRAWINGS.map((starter) => (
							<StarterCard
								key={starter.id}
								starter={starter}
								onPick={() => {
									close();
									void startDoc(starter.create(), { isFresh: true });
								}}
							/>
						))}
					</div>
				</section>

				<section className={`${styles.block} ${styles.recent}`}>
					<h3 className={styles.heading}>Recent</h3>

					{kept.length === 0 ? (
						<p className={styles.empty}>No recent documents</p>
					) : (
						<ul className={styles.rows}>
							{kept.map((entry) => (
								<KeptRow
									key={entry.doc.id}
									kept={entry}
									onChange={readKept}
									onOpen={() => {
										close();
										if (!entry.isOpen) {
											void openKeptDoc(entry.doc.id);
										}
									}}
								/>
							))}
						</ul>
					)}
				</section>
			</div>
		</div>
	);
};

/** File → New: the ways to start, over the document that's open, which stays as it is. */
export const NewDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "new");
	const setDialog = useEditor((s) => s.setDialog);
	const [size, setSize] = useState(FIRST_SIZE);
	return (
		<Dialog
			open={isOpen}
			onOpenChange={(open) => setDialog(open ? "new" : null)}
			title="New document"
			closeLabel="Cancel"
			confirm={{
				label: `Create ${size.width} × ${size.height}`,
				onConfirm: () => startBlank(size),
			}}
			wide
		>
			<StartOptions
				size={size}
				onSizeChange={setSize}
				isShown={isOpen}
				onPick={() => setDialog(null)}
			/>
		</Dialog>
	);
};
