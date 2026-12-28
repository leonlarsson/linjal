import { useState } from "react";

import { BROWSER_WIDTHS, type TBrowserTab, usePixelBrowser } from "#/editor/pixels/browser";

import { IconButton, ResizeHandle, SearchField, Tabs } from "../kit";

import { Blocks } from "./browser/BlockTiles";
import { FoundTools, Palettes, Textures } from "./browser/Things";
import { usePicture } from "./usePicture";

import styles from "./PixelBrowser.module.css";

const TABS: { value: TBrowserTab; label: string; icon: "shapes" | "grid" | "palette" }[] = [
	{ value: "blocks", label: "Blocks", icon: "shapes" },
	{ value: "textures", label: "Textures", icon: "grid" },
	{ value: "palettes", label: "Palettes", icon: "palette" },
];

const SHOWN = { blocks: Blocks, textures: Textures, palettes: Palettes };

/** Everything a pixel picture is made with, by its picture: pick it here, use it on the canvas. */
export const PixelBrowser = () => {
	const { width, tab, set } = usePixelBrowser();
	const [query, setQuery] = useState("");
	const { pixels } = usePicture();
	const words = query.trim().toLowerCase();
	const shown = words ? TABS.map(({ value }) => value) : [tab];

	return (
		<aside className={styles.browser} aria-label="Browser" data-part="" style={{ width }}>
			<header className={styles.head}>
				<SearchField
					label="Search blocks, textures, palettes and tools"
					placeholder="Search everything"
					value={query}
					onChange={setQuery}
				/>

				<IconButton
					icon="close"
					size="sm"
					label="Close the browser"
					onClick={() => set({ isOpen: false })}
				/>
			</header>

			<div className={styles.tabs}>
				<Tabs
					value={tab}
					isSpread
					showsNoneOpen={words !== ""}
					tabs={TABS}
					onChange={(value) => {
						set({ tab: value });
						setQuery("");
					}}
				/>
			</div>

			<div className={styles.body} key={words ? "found" : tab}>
				{words && <FoundTools query={words} pixels={pixels} />}

				{shown.map((value) => {
					const Shown = SHOWN[value];

					return <Shown key={value} query={words} pixels={pixels} />;
				})}

				<p className={styles.nothing}>Nothing matches.</p>
			</div>

			<ResizeHandle
				label="Resize browser"
				edge="right"
				value={width}
				min={BROWSER_WIDTHS.min}
				max={BROWSER_WIDTHS.max}
				onChange={(next) => set({ width: next })}
				onReset={() => set({ width: BROWSER_WIDTHS.usual })}
			/>
		</aside>
	);
};
