import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { gradientToLink } from "#/editor/gradients/gradientLink";
import { nameOfGradient } from "#/editor/gradients/readyGradients";
import { gradientShare, gradientSourceOf } from "#/editor/sharing/shares";
import { GRADIENTS_CAN_BE_SHARED } from "#/lib/app";
import type { ISeenNow } from "#/render/gradients/liveGradient";

import { ShareDialog } from "../dialogs/ShareDialog";
import { MenuItem } from "../kit";
import { PatternBar } from "../patterns/PatternBar";
import type { IUndoButtonsProps } from "../shell/UndoButtons";
import { useCopiedAddress } from "../shell/useCopiedAddress";

import { GradientExport } from "./export/GradientExport";
import type { TSongInHand } from "./song/useSong";

interface IGradientTopProps {
	gradient: TGradient;
	seenNow: () => ISeenNow;
	/** Why there's nothing to export. */
	disabledReason?: string;
	song?: TSongInHand;
	/** What it was before. */
	past: TGradient[];
	steps: IUndoButtonsProps;
	back: { isThere: boolean; onBack: () => void } | null;
	onAbout: () => void;
}

/** The gradient editor's top bar. */
export const GradientTop = ({
	gradient,
	seenNow,
	disabledReason,
	song,
	past,
	steps,
	back,
	onAbout,
}: IGradientTopProps) => {
	const { copyAddress, isCopied } = useCopiedAddress();
	const navigate = useNavigate();
	const [isSharing, setIsSharing] = useState(false);
	const openInPatterns = async () => {
		// All that makes patterns comes along with it, which gradients do without.
		const [{ patternInColorsOf }, { generatorLinkTo }] = await Promise.all([
			import("#/editor/gradients/patternOfGradient"),
			import("../patterns/generatorLink"),
		]);
		void navigate(generatorLinkTo(patternInColorsOf(gradient)));
	};

	return (
		<>
			{isSharing && (
				<ShareDialog
					kind="gradient"
					open
					onClose={() => setIsSharing(false)}
					name={nameOfGradient(gradient)}
					of={gradientSourceOf(gradient)}
					request={() => gradientShare(gradient, nameOfGradient(gradient))}
				/>
			)}

			<PatternBar
				at="/gradients/editor"
				undo={steps}
				copyLink={{
					isDone: isCopied,
					disabledReason: GRADIENTS_CAN_BE_SHARED ? undefined : "Not available yet",
					onClick: () =>
						void copyAddress(
							`/gradients/editor#${gradientToLink(gradient)}`,
							"Anyone who opens it sees this gradient.",
						),
				}}
				back={back && { ...back, about: "Puts the gradient back as the link you opened had it." }}
				openIn={{
					label: "Open in Patterns",
					icon: "grid",
					onClick: () => void openInPatterns(),
				}}
				exportMenu={(look) => (
					<GradientExport
						gradient={gradient}
						seenNow={seenNow}
						disabledReason={disabledReason}
						song={song}
						past={past}
						{...look}
					/>
				)}
				more={
					GRADIENTS_CAN_BE_SHARED && (
						<MenuItem
							label="Share this gradient…"
							icon="link"
							description="A short link anyone can open"
							onClick={() => setIsSharing(true)}
						/>
					)
				}
				onAbout={onAbout}
			/>
		</>
	);
};
