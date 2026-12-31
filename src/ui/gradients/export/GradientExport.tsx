import { useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import type { ISeenNow } from "#/render/gradients/liveGradient";

import { Button } from "../../kit";
import type { TSongInHand } from "../song/useSong";

import { FIRST_CHOICES, GradientExportDialog } from "./GradientExportDialog";

interface IGradientExportProps {
	gradient: TGradient;
	seenNow: () => ISeenNow;
	song?: TSongInHand;
	isCompact?: boolean;
	variant?: "secondary" | "soft";
}

/** The button that opens the export dialog, which finds what was last chosen in it. */
export const GradientExport = ({
	gradient,
	seenNow,
	song,
	isCompact,
	variant,
}: IGradientExportProps) => {
	const [choices, setChoices] = useState(FIRST_CHOICES);
	const [seen, setSeen] = useState<ISeenNow | null>(null);
	const open = () => setSeen(seenNow());

	return (
		<>
			<Button icon="download" isCompact={isCompact} variant={variant} onClick={open}>
				Export
			</Button>

			{seen && (
				<GradientExportDialog
					gradient={gradient}
					seen={seen}
					song={song}
					choices={choices}
					onChoose={setChoices}
					onClose={() => setSeen(null)}
				/>
			)}
		</>
	);
};
