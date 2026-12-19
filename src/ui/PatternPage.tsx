import { Link, useNavigate } from "@tanstack/react-router";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";

import { buildDisplayList } from "#/doc/displayList";
import { newDoc } from "#/doc/makers";
import { makePattern, randomPattern } from "#/doc/patterns";
import {
	DEFAULT_GRID,
	docOfPicture,
	gridTilesOf,
	type IPatternPicture,
	MOST_GRID_SIDE,
	MOST_PICTURE_SIDE,
	patternFromLink,
	patternToLink,
	tileAloneOf,
	tileSettingsOf,
	wholeSizeOf,
} from "#/editor/patternLink";
import type { TPatternSettings } from "#/editor/patterns";
import { openOnArrival } from "#/editor/persistence";
import { notify } from "#/editor/toasts";
import { APP_NAME } from "#/lib/app";
import { downloadBlob, fileNameOf } from "#/lib/download";
import { renderToCanvas } from "#/render/drawCanvas";
import { exportDoc } from "#/render/exports";

import {
	Button,
	ColorField,
	Field,
	Hint,
	Icon,
	InlineNumber,
	ResizeHandle,
	SegmentedField,
	SelectField,
	SliderField,
	Toaster,
	Tooltip,
	TooltipProvider,
} from "./kit";
import { PatternSettings } from "./PatternSettings";

import styles from "./PatternPage.module.css";

/** The sizes a picture is offered in, by what it's for; no two are the same size. */
const SIZES = [
	{ value: "desktop", name: "Desktop", width: 1920, height: 1080 },
	{ value: "desktopLarge", name: "Large desktop", width: 2560, height: 1440 },
	{ value: "fourK", name: "4K", width: 3840, height: 2160 },
	{ value: "ultrawide", name: "Ultrawide", width: 3440, height: 1440 },
	{ value: "laptop", name: "Laptop", width: 1440, height: 900 },
	{ value: "phone", name: "Phone", width: 1080, height: 1920 },
	{ value: "phoneTall", name: "Tall phone", width: 1290, height: 2796 },
	{ value: "tablet", name: "Tablet", width: 2048, height: 2732 },
	{ value: "square", name: "Square", width: 1080, height: 1080 },
	{ value: "post", name: "Portrait post", width: 1080, height: 1350 },
	{ value: "banner", name: "Banner", width: 1500, height: 500 },
] as const;

const SIZE_OPTIONS = [
	...SIZES.map(({ value, name, width, height }) => ({
		value: value as string,
		label: `${name} · ${width} × ${height}`,
	})),
	{ value: "custom", label: "Custom" },
];

const PNG_SCALES = [
	{ value: "1", label: "1×" },
	{ value: "2", label: "2×" },
	{ value: "4", label: "4×" },
];

/** The picture is never drawn on screen with more pixels than this: a preview, not the export. */
const MOST_PREVIEW_PIXELS = 4_000_000;

const SIZE_OWNERS = [
	{ value: "whole", label: "Whole grid" },
	{ value: "each", label: "Each pattern" },
];

/** The largest PNG a browser's canvas reliably makes: its longer side, and its pixels in all. */
const MOST_PNG_SIDE = 16384;
const MOST_PNG_PIXELS = 120_000_000;

const LAYOUTS = [
	{ value: "one", label: "One pattern" },
	{ value: "grid", label: "Grid of random" },
];

/** The settings column's width, which is dragged at its edge and kept in this browser. */
const SIDE_WIDTHS = { min: 300, max: 560, start: 340 };
const SIDE_WIDTH_KEY = `${APP_NAME.toLowerCase()}:patternsPanelWidth`;

const keptSideWidth = () => {
	try {
		const kept = Number(window.localStorage.getItem(SIDE_WIDTH_KEY));
		return kept >= SIDE_WIDTHS.min && kept <= SIDE_WIDTHS.max ? kept : SIDE_WIDTHS.start;
	} catch {
		return SIDE_WIDTHS.start;
	}
};

/**
 * What the page opens with: the pattern its link holds, or with a bare address a pattern thrown
 * at random, a new one each visit. The link then holds it, so a reload keeps it.
 */
const startingPicture = (): IPatternPicture => {
	const fallback = {
		settings: randomPattern(Math.floor(Math.random() * 1_000_000_000)),
		grid: DEFAULT_GRID,
		width: SIZES[0].width,
		height: SIZES[0].height,
	};
	return patternFromLink(window.location.hash, fallback) ?? fallback;
};

/** A tile as last drawn: what it was drawn from, and the drawing. */
interface IDrawnTile {
	key: string;
	canvas: HTMLCanvasElement;
}

/** How long the grid's settings rest before its tiles are drawn anew, and how long a frame gives to it. */
const GRID_REST_MS = 90;
const FRAME_BUDGET_MS = 10;

/**
 * Draws a grid on the canvas without holding the page up: at once from the tiles as they were
 * last drawn, each stretched over its new place, then tile by tile as they really are, a few
 * to a frame, once the settings have rested. Gives back what stops it.
 */
const drawGrid = (
	shown: HTMLCanvasElement,
	picture: IPatternPicture,
	scale: number,
	drawn: Map<number, IDrawnTile>,
) => {
	const ctx = shown.getContext("2d");
	if (!ctx) {
		return () => {};
	}
	const tiles = gridTilesOf(picture);
	const place = ({ box }: (typeof tiles)[number]) => ({
		x: Math.round(box.minX * scale),
		y: Math.round(box.minY * scale),
		width: Math.max(Math.round((box.maxX - box.minX) * scale), 1),
		height: Math.max(Math.round((box.maxY - box.minY) * scale), 1),
	});
	const keyOf = (tile: (typeof tiles)[number]) => {
		const { x: _x, y: _y, ...size } = place(tile);
		const { box: _box, ...settings } = tile;
		return JSON.stringify([settings, size]);
	};
	const whole = wholeSizeOf(picture);
	shown.width = Math.max(Math.round(whole.width * scale), 1);
	shown.height = Math.max(Math.round(whole.height * scale), 1);
	ctx.fillStyle = picture.grid.backgroundColor;
	ctx.fillRect(0, 0, shown.width, shown.height);
	const waiting: number[] = [];
	tiles.forEach((tile, index) => {
		const { x, y, width, height } = place(tile);
		const last = drawn.get(index);
		if (last) {
			ctx.drawImage(last.canvas, x, y, width, height);
		}
		if (last?.key !== keyOf(tile)) {
			waiting.push(index);
		}
	});
	let frame = 0;
	const drawSome = () => {
		const start = performance.now();
		while (waiting.length > 0 && performance.now() - start < FRAME_BUDGET_MS) {
			const index = waiting.shift() as number;
			const tile = tiles[index];
			const { x, y, width, height } = place(tile);
			const box = { minX: 0, minY: 0, maxX: width / scale, maxY: height / scale };
			const doc = newDoc({ width: box.maxX, height: box.maxY, ...makePattern({ ...tile, box }) });
			const canvas = renderToCanvas(buildDisplayList(doc, 0), scale);
			drawn.set(index, { key: keyOf(tile), canvas });
			ctx.drawImage(canvas, x, y, width, height);
		}
		if (waiting.length > 0) {
			frame = requestAnimationFrame(drawSome);
		}
	};
	const rest = window.setTimeout(drawSome, drawn.size === 0 ? 0 : GRID_REST_MS);
	return () => {
		window.clearTimeout(rest);
		cancelAnimationFrame(frame);
	};
};

/** The picture, as large as the room it's given, redrawn as the pattern changes. */
interface IPreviewProps {
	picture: IPatternPicture;
	/** The tile of a grid being worked on, which is outlined. */
	pickedTile: number | null;
	/** A click on a grid: the tile under it, or null between tiles. */
	onPickTile: (index: number | null) => void;
}

const Preview = ({ picture, pickedTile, onPickTile }: IPreviewProps) => {
	const stage = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const drawnTiles = useRef(new Map<number, IDrawnTile>());
	const [room, setRoom] = useState({ width: 0, height: 0 });
	useEffect(() => {
		const element = stage.current;
		if (!element) {
			return;
		}
		const observer = new ResizeObserver(() =>
			setRoom({ width: element.clientWidth, height: element.clientHeight }),
		);
		observer.observe(element);
		return () => observer.disconnect();
	}, []);
	const whole = wholeSizeOf(picture);
	const fit = Math.min(room.width / whole.width, room.height / whole.height);
	const shownWidth = Math.max(Math.floor(whole.width * fit), 0);
	const shownHeight = Math.max(Math.floor(whole.height * fit), 0);
	useEffect(() => {
		const shown = canvas.current;
		if (!shown || shownWidth < 1 || shownHeight < 1) {
			return;
		}
		const pixels = shownWidth * shownHeight * window.devicePixelRatio ** 2;
		const sharpness =
			window.devicePixelRatio * Math.min(Math.sqrt(MOST_PREVIEW_PIXELS / pixels), 1);
		if (picture.grid.enabled) {
			return drawGrid(shown, picture, fit * sharpness, drawnTiles.current);
		}
		const drawn = renderToCanvas(buildDisplayList(docOfPicture(picture), 0), fit * sharpness);
		shown.width = drawn.width;
		shown.height = drawn.height;
		shown.getContext("2d")?.drawImage(drawn, 0, 0);
	}, [picture, fit, shownWidth, shownHeight]);
	const isGrid = picture.grid.enabled;
	const tiles = isGrid ? gridTilesOf(picture) : [];
	const picked = pickedTile === null ? undefined : tiles[pickedTile]?.box;
	return (
		<div ref={stage} className={styles.stage}>
			<div className={styles.frame} style={{ width: shownWidth, height: shownHeight }}>
				<canvas
					ref={canvas}
					className={styles.picture}
					aria-label={isGrid ? "The patterns: click one to change it" : "The pattern"}
					data-picks={isGrid || undefined}
					onClick={(event) => {
						if (!isGrid) {
							return;
						}
						const bounds = event.currentTarget.getBoundingClientRect();
						const x = ((event.clientX - bounds.left) / bounds.width) * whole.width;
						const y = ((event.clientY - bounds.top) / bounds.height) * whole.height;
						const index = tiles.findIndex(
							({ box }) => x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY,
						);
						onPickTile(index < 0 ? null : index);
					}}
				/>

				{picked && (
					<div
						className={styles.picked}
						style={{
							left: `${(picked.minX / whole.width) * 100}%`,
							top: `${(picked.minY / whole.height) * 100}%`,
							width: `${((picked.maxX - picked.minX) / whole.width) * 100}%`,
							height: `${((picked.maxY - picked.minY) / whole.height) * 100}%`,
						}}
					/>
				)}
			</div>
		</div>
	);
};

/**
 * The pattern generator as a page of its own: the settings beside a large picture, to save
 * as an image, send as a link or carry into the editor. For someone who wants a background
 * and nothing else.
 */
export const PatternPage = () => {
	const navigate = useNavigate();
	const [picture, setPicture] = useState(startingPicture);
	const [pngScale, setPngScale] = useState("1");
	const [pickedTile, setPickedTile] = useState<number | null>(null);
	const [isCustom, setIsCustom] = useState(false);
	const [sideWidth, setSideWidth] = useState(keptSideWidth);
	const { settings, grid, width, height } = picture;
	const changeGrid = (patch: Partial<typeof grid>) =>
		setPicture({ ...picture, grid: { ...grid, ...patch } });
	const resizeSide = (next: number) => {
		setSideWidth(next);
		try {
			window.localStorage.setItem(SIDE_WIDTH_KEY, String(next));
		} catch {
			// A browser that keeps nothing still resizes for this visit.
		}
	};
	// The link always holds the pattern in view, so the address bar is what to send.
	useEffect(() => {
		window.history.replaceState(null, "", `#${patternToLink(picture)}`);
	}, [picture]);
	const preset = SIZES.find((size) => size.width === width && size.height === height);
	const sizeName = isCustom || !preset ? "custom" : preset.value;
	// A tile is worked on only while the grid shows and still has it.
	const tile =
		grid.enabled && pickedTile !== null && pickedTile < grid.columns * grid.rows
			? pickedTile
			: null;
	const tileSettings = tile === null ? null : tileSettingsOf(grid, tile);
	const setTile = (index: number, own: TPatternSettings | null) => {
		const { [index]: _dropped, ...others } = grid.ownTiles;
		changeGrid({ ownTiles: own ? { ...others, [index]: own } : others });
	};
	const whole = wholeSizeOf(picture);
	const [firstTile] = grid.enabled ? gridTilesOf(picture) : [];
	const tileSize = firstTile
		? `${Math.round(firstTile.box.maxX - firstTile.box.minX)} × ${Math.round(firstTile.box.maxY - firstTile.box.minY)}`
		: "";
	// A canvas only goes so large: the PNG sizes past that are greyed, and one that fits is used.
	const fits = (scale: number) =>
		Math.max(whole.width, whole.height) * scale <= MOST_PNG_SIDE &&
		whole.width * whole.height * scale ** 2 <= MOST_PNG_PIXELS;
	const pngScales = PNG_SCALES.map((one) => ({
		...one,
		disabled: !fits(Number(one.value)),
		disabledReason: `${whole.width * Number(one.value)} × ${whole.height * Number(one.value)} px is larger than a browser can make a PNG. Save as SVG, or make the image smaller.`,
	}));
	const usedScale = fits(Number(pngScale)) ? pngScale : "1";
	const canSavePng = fits(1);
	const colorsShown = tileSettings?.colors ?? settings.colors;
	const palette = useMemo(() => [...new Set(colorsShown)], [colorsShown]);
	const save = async (format: "png" | "svg") => {
		const doc = docOfPicture(picture);
		const blob = await exportDoc(doc, { format, scale: Number(usedScale), time: 0 });
		downloadBlob(blob, `${fileNameOf(doc.name)}.${format}`);
	};
	const copyLink = async () => {
		try {
			await navigator.clipboard.writeText(window.location.href);
			notify("Link copied", "Anyone who opens it sees this pattern.");
		} catch {
			notify("Couldn't copy the link", "Copy it from the address bar instead.", "error");
		}
	};
	const openInEditor = () => {
		openOnArrival(docOfPicture(picture));
		void navigate({ to: "/" });
	};
	return (
		<TooltipProvider>
			<div className={styles.page} style={{ "--side-width": `${sideWidth}px` } as CSSProperties}>
				<aside className={styles.side}>
					<ResizeHandle
						label="Resize settings"
						edge="right"
						value={sideWidth}
						min={SIDE_WIDTHS.min}
						max={SIDE_WIDTHS.max}
						onChange={resizeSide}
						onReset={() => resizeSide(SIDE_WIDTHS.start)}
					/>

					<header className={styles.header}>
						<h1 className={styles.title}>Patterns</h1>

						<Link to="/" className={styles.home}>
							{APP_NAME} editor
							<Icon name="chevronRight" size={12} />
						</Link>
					</header>

					<div className={styles.settings}>
						<SelectField
							label="Image"
							hint="How large the picture is, by what it's for. Custom takes any width and height."
							value={sizeName}
							options={SIZE_OPTIONS}
							onChange={(name) => {
								const size = SIZES.find((one) => one.value === name);
								setIsCustom(name === "custom");
								if (size && name !== "custom") {
									setPicture({ ...picture, width: size.width, height: size.height });
								}
							}}
						/>

						<Field label="Size" hint="The picture's width and height, in pixels.">
							<div className={styles.size}>
								<InlineNumber
									label="W"
									value={width}
									min={16}
									max={MOST_PICTURE_SIDE}
									width="fill"
									suffix="px"
									onChange={(next) => {
										setIsCustom(true);
										setPicture({ ...picture, width: Math.round(next) });
									}}
								/>

								<InlineNumber
									label="H"
									value={height}
									min={16}
									max={MOST_PICTURE_SIDE}
									width="fill"
									suffix="px"
									onChange={(next) => {
										setIsCustom(true);
										setPicture({ ...picture, height: Math.round(next) });
									}}
								/>
							</div>
						</Field>

						<SegmentedField
							label="Shows"
							hint="One pattern from the settings below, or a grid of tiles with a random pattern in each."
							value={grid.enabled ? "grid" : "one"}
							options={LAYOUTS}
							onChange={(layout) => changeGrid({ enabled: layout === "grid" })}
						/>

						<div className={styles.rule} />

						{tile !== null && tileSettings ? (
							<>
								<div className={styles.tile}>
									<span className={styles.tileName}>Tile {tile + 1}</span>

									<Button size="sm" onClick={() => setPickedTile(null)}>
										Done
									</Button>
								</div>

								<div className={styles.tileActions}>
									<Tooltip label="Makes this the one pattern, filling the whole picture. The grid is kept: Shows brings it back.">
										<Button
											size="sm"
											icon="maximize"
											block
											onClick={() => {
												setPickedTile(null);
												setPicture({
													...picture,
													settings: tileAloneOf(picture, tile),
													grid: { ...grid, enabled: false },
												});
											}}
										>
											Use alone
										</Button>
									</Tooltip>

									<Button
										size="sm"
										icon="undo"
										block
										disabled={!grid.ownTiles[tile]}
										onClick={() => setTile(tile, null)}
									>
										Back to random
									</Button>
								</div>

								<PatternSettings
									settings={tileSettings}
									swatches={palette}
									onChange={(next) => setTile(tile, next)}
								/>
							</>
						) : grid.enabled ? (
							<>
								<Button
									size="sm"
									icon="dice"
									block
									onClick={() => changeGrid({ seed: grid.seed + 1 })}
								>
									Shuffle all
								</Button>

								<SegmentedField
									label="Size is of"
									hint="Whether the image size above is the whole grid's, with the patterns sharing it, or each pattern's, with the whole image as large as they add up to."
									value={grid.sizesEachTile ? "each" : "whole"}
									options={SIZE_OWNERS}
									onChange={(owner) => changeGrid({ sizesEachTile: owner === "each" })}
								/>

								<Hint>
									{grid.sizesEachTile
										? `The whole image is ${whole.width} × ${whole.height} px.`
										: `Each pattern is ${tileSize} px.`}{" "}
									Click one in the picture to change it.
								</Hint>

								{!canSavePng && (
									<Hint tone="warning">
										That's too large to save as a PNG. SVG still works, or use fewer columns and
										rows.
									</Hint>
								)}

								<SliderField
									label="Columns"
									value={grid.columns}
									min={1}
									max={MOST_GRID_SIDE}
									step={1}
									onChange={(columns) => changeGrid({ columns })}
								/>

								<SliderField
									label="Rows"
									value={grid.rows}
									min={1}
									max={MOST_GRID_SIDE}
									step={1}
									onChange={(rows) => changeGrid({ rows })}
								/>

								<SliderField
									label="Gap"
									hint="The space between tiles and round the edge, which shows the background."
									value={grid.gap}
									min={0}
									max={200}
									step={1}
									suffix="px"
									onChange={(gap) => changeGrid({ gap })}
								/>

								<ColorField
									label="Background"
									value={grid.backgroundColor}
									swatches={palette}
									onChange={(backgroundColor) => changeGrid({ backgroundColor })}
								/>
							</>
						) : (
							<PatternSettings
								settings={settings}
								swatches={palette}
								onChange={(next) => setPicture({ ...picture, settings: next })}
							/>
						)}
					</div>
				</aside>

				<main className={styles.main}>
					<div className={styles.bar}>
						<Button icon="link" onClick={() => void copyLink()}>
							Copy link
						</Button>

						<span className={styles.spacer} />

						<div className={styles.scale}>
							<SegmentedField
								label="PNG size"
								hint={`Saves the PNG at ${whole.width * Number(usedScale)} × ${whole.height * Number(usedScale)} pixels.`}
								value={usedScale}
								options={pngScales}
								onChange={setPngScale}
							/>
						</div>

						<Button icon="download" disabled={!canSavePng} onClick={() => void save("png")}>
							PNG
						</Button>

						<Button icon="download" onClick={() => void save("svg")}>
							SVG
						</Button>

						<Button variant="primary" icon="edit" onClick={openInEditor}>
							Open in editor
						</Button>
					</div>

					<Preview picture={picture} pickedTile={tile} onPickTile={setPickedTile} />
				</main>
			</div>

			<Toaster />
		</TooltipProvider>
	);
};
