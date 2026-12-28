import { reverseStops, simplifyStops, spreadStops } from "#/doc/look/gradientStops";
import { notify } from "#/editor/asking/toasts";
import { Button, IconButton } from "#/ui/kit";

import type { TPickedStops } from "./usePickedStops";
import { MAX_ZOOM, type TStripView } from "./useStripView";

import styles from "./GradientEditor.module.css";

/** How far Simplify lets a colour stray, in channel levels: less than the eye can tell. */
const SIMPLIFY_TOLERANCE = 2;

interface IStopToolbarProps {
	picks: TPickedStops;
	view: TStripView;
}

/** The strip's zoom, and what's done to all the stops at once. */
export const StopToolbar = ({
	picks: { stops, primary, pickedList, change, pick },
	view: { zoom, start, span, showAt },
}: IStopToolbarProps) => (
	<div className={styles.toolbar}>
		<IconButton
			icon="minus"
			label="Zoom out"
			size="sm"
			disabled={zoom <= 1}
			onClick={() => showAt(start + span / 2, Math.max(zoom / 2, 1))}
		/>

		<span className={styles.zoom}>
			{zoom < 10 ? Math.round(zoom * 10) / 10 : Math.round(zoom)}×
		</span>

		<IconButton
			icon="plus"
			label="Zoom in"
			about="The wheel over the strip zooms too, around the pointer."
			size="sm"
			disabled={zoom >= MAX_ZOOM}
			onClick={() => showAt(stops[primary]?.offset ?? 0, Math.min(zoom * 2, MAX_ZOOM))}
		/>

		<Button size="sm" disabled={zoom <= 1} onClick={() => showAt(0.5, 1)}>
			Fit
		</Button>

		<span className={styles.gap} />

		<Button size="sm" icon="flipH" onClick={() => change(reverseStops(stops))}>
			Reverse
		</Button>

		<Button
			size="sm"
			about="Spreads the picked stops evenly between the outer two of them; with fewer than three picked, spreads them all."
			onClick={() => change(spreadStops(stops, pickedList))}
		>
			Space evenly
		</Button>

		<Button
			size="sm"
			about="Takes away the stops that make no visible difference."
			disabled={stops.length <= 2}
			onClick={() => {
				const simple = simplifyStops(stops, SIMPLIFY_TOLERANCE);

				if (simple.length === stops.length) {
					notify("Every stop makes a difference", "Nothing to take away.");

					return;
				}

				notify(`Simplified ${stops.length} stops to ${simple.length}`, "It looks the same.");
				change(simple);
				pick([0], 0);
			}}
		>
			Simplify
		</Button>
	</div>
);
