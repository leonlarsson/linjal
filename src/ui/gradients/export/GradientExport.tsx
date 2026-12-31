import { useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";

import { Button } from "../../kit";
import type { TSongInHand } from "../song/useSong";

import { FIRST_CHOICES, GradientExportDialog } from "./GradientExportDialog";

interface IGradientExportProps {
	gradient: TGradient;
	timeNow: () => number;
	song?: TSongInHand;
	isCompact?: boolean;
	variant?: "secondary" | "soft";
}

/** The button that opens the export dialog, which finds what was last chosen in it. */
export const GradientExport = ({
	gradient,
	timeNow,
	song,
	isCompact,
	variant,
}: IGradientExportProps) => {
	const [choices, setChoices] = useState(FIRST_CHOICES);
	const [time, setTime] = useState<number | null>(null);
	const open = () => setTime(timeNow());

	return (
		<>
			<Button icon="download" isCompact={isCompact} variant={variant} onClick={open}>
				Export
			</Button>

			{time !== null && (
				<GradientExportDialog
					gradient={gradient}
					time={time}
					song={song}
					choices={choices}
					onChoose={setChoices}
					onClose={() => setTime(null)}
				/>
			)}
		</>
	);
};
