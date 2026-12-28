import { useState } from "react";

import { variantOf } from "#/doc/patterns/kinds/kinds";
import { isRepeating, whyNoRepeat } from "#/doc/patterns/shared/repeats";
import type { TRepeatLayout } from "#/doc/patterns/shared/wrap";
import type { IPatternPicture } from "#/editor/patterns/patternLink";

import { Button, Hint, LabeledSwitch, Popover, Segmented } from "../kit";

import styles from "./TilesLook.module.css";

/** How many copies of a tile are looked at: itself, three by three, or as many as fill the room. */
type TTilesShown = "one" | "nine" | "fill";

const SHOWN: { value: TTilesShown; label: string; about: string }[] = [
	{ value: "one", label: "One tile", about: "The tile by itself" },
	{ value: "nine", label: "3 × 3", about: "The tile with its copies all round it" },
	{ value: "fill", label: "Fill", about: "Copies as far as the window goes" },
];

/** How a tile is looked at on the page; it's never part of what's exported or shared. */
export interface ITilesLook {
	shown: TTilesShown;
	layout: TRepeatLayout;
	showsEdges: boolean;
}

/**
 * How a picture's tile is looked at, for the picture itself (none while it isn't a tile, or by
 * itself), and the control that sets it, for the line under it: none for a kind that can't repeat.
 */
export const useTilesLook = (picture: IPatternPicture) => {
	const [shown, setShown] = useState<TTilesShown>("nine");
	const [showsEdges, setShowsEdges] = useState(false);
	const { settings, grid } = picture;
	const variant = variantOf(settings);
	const isTile = !grid.enabled && isRepeating({ ...settings, variant });
	const whyNot = grid.enabled
		? "A grid of patterns doesn't repeat"
		: (whyNoRepeat({ kind: settings.kind, variant }) ?? "Turn on Repeats first");
	const look: ITilesLook | undefined = isTile
		? { shown, layout: settings.repeatLayout, showsEdges }
		: undefined;
	const button = (
		<Button size="sm" icon="grid" disabled={!isTile} disabledReason={whyNot}>
			<span className={styles.words}>
				{isTile ? `Tiles · ${SHOWN.find(({ value }) => value === shown)?.label}` : "Tiles"}
			</span>
		</Button>
	);
	const isLeftOut = !grid.enabled && whyNoRepeat({ kind: settings.kind }) !== null;
	const control = isLeftOut ? null : isTile ? (
		<Popover label="Tiles" side="top" trigger={button}>
			<div className={styles.fields}>
				<Segmented label="Tiles shown" value={shown} options={SHOWN} onChange={setShown} />

				<LabeledSwitch
					label="Tile edges"
					about="Shows where one tile ends and the next begins. Never exported."
					checked={showsEdges}
					disabled={shown === "one"}
					onChange={setShowsEdges}
				/>

				<Hint>Images always export as one tile.</Hint>
			</div>
		</Popover>
	) : (
		button
	);

	return { look, control };
};
