import { useHotkeys } from "@tanstack/react-hotkeys";
import { useEffect, useRef } from "react";

import type { TGradientStop } from "#/doc/schema/paint";
import { Dialog } from "#/ui/kit";

import { PickedStopFields } from "./PickedStopFields";
import { StopList } from "./StopList";
import { StopStrip } from "./StopStrip";
import { StopToolbar } from "./StopToolbar";
import { usePickedStops } from "./usePickedStops";
import { useStripView } from "./useStripView";

import styles from "./GradientEditor.module.css";

interface IGradientEditorProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	stops: TGradientStop[];
	onChange: (stops: TGradientStop[]) => void;
	swatches?: string[];
}

/**
 * The gradient editor.
 * Its edits show on the artwork as they're made.
 */
export const GradientEditor = ({
	open,
	onOpenChange,
	stops,
	onChange,
	swatches,
}: IGradientEditorProps) => (
	<Dialog open={open} onOpenChange={onOpenChange} title="Gradient" wide showsArtwork>
		{open && <GradientEditorBody stops={stops} onChange={onChange} swatches={swatches} />}
	</Dialog>
);

interface IGradientEditorBodyProps {
	stops: TGradientStop[];
	onChange: (stops: TGradientStop[]) => void;
	swatches?: string[];
}

const GradientEditorBody = ({ stops, onChange, swatches }: IGradientEditorBodyProps) => {
	const body = useRef<HTMLDivElement>(null);
	const takeKeys = () => body.current?.focus({ preventScroll: true });
	useEffect(takeKeys, []);
	const picks = usePickedStops(stops, onChange);
	const { primary, order, pick, nudge, step, removePicked } = picks;
	const view = useStripView();
	// The main stop is kept in view when it's picked from the list or the keys.
	const primaryOffset = stops[primary]?.offset ?? 0;
	useEffect(() => view.reveal(primaryOffset), [primary, primaryOffset]);
	// While the editor has the focus: a field typed in keeps its own.
	useHotkeys(
		[
			{ hotkey: "ArrowLeft", callback: () => nudge(-0.001) },
			{ hotkey: "ArrowRight", callback: () => nudge(0.001) },
			{ hotkey: "Shift+ArrowLeft", callback: () => nudge(-0.01) },
			{ hotkey: "Shift+ArrowRight", callback: () => nudge(0.01) },
			{ hotkey: "ArrowUp", callback: () => step(-1, false) },
			{ hotkey: "ArrowDown", callback: () => step(1, false) },
			{ hotkey: "Shift+ArrowUp", callback: () => step(-1, true) },
			{ hotkey: "Shift+ArrowDown", callback: () => step(1, true) },
			{ hotkey: "Delete", callback: removePicked },
			{ hotkey: "Backspace", callback: removePicked },
			{ hotkey: "Mod+A", callback: () => pick(order, primary) },
		],
		{ target: body, ignoreInputs: true },
	);

	return (
		<section
			ref={body}
			className={styles.editor}
			tabIndex={-1}
			aria-label="Stops"
			aria-description="Up and down go to another stop, left and right move it, Delete removes it."
			data-gradient-editor=""
		>
			<StopToolbar picks={picks} view={view} />

			<StopStrip picks={picks} view={view} onPress={takeKeys} />

			<div className={styles.columns}>
				<StopList picks={picks} />

				<div className={styles.stopColumn}>
					{stops[primary] && <PickedStopFields picks={picks} swatches={swatches} />}
				</div>
			</div>
		</section>
	);
};
