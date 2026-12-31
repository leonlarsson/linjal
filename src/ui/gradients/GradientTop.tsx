import { useNavigate } from "@tanstack/react-router";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { gradientToLink } from "#/editor/gradients/gradientLink";

import { PatternBar } from "../patterns/PatternBar";
import type { IUndoButtonsProps } from "../shell/UndoButtons";
import { useCopiedAddress } from "../shell/useCopiedAddress";

import { GradientExport } from "./export/GradientExport";
import type { TSongInHand } from "./song/useSong";

interface IGradientTopProps {
	gradient: TGradient;
	timeNow: () => number;
	song?: TSongInHand;
	steps: IUndoButtonsProps;
	back: { isThere: boolean; onBack: () => void } | null;
	onAbout: () => void;
	/** As the server sends it, before there's a gradient its buttons could do anything with. */
	isEarly?: boolean;
}

/** The gradient editor's top bar. */
export const GradientTop = ({
	gradient,
	timeNow,
	song,
	steps,
	back,
	onAbout,
	isEarly,
}: IGradientTopProps) => {
	const { copyAddress, isCopied } = useCopiedAddress();
	const navigate = useNavigate();
	const openInPatterns = async () => {
		// All that makes patterns comes along with it, which gradients do without.
		const [{ patternInColorsOf }, { generatorLinkTo }] = await Promise.all([
			import("#/editor/gradients/patternOfGradient"),
			import("../patterns/generatorLink"),
		]);
		void navigate(generatorLinkTo(patternInColorsOf(gradient)));
	};

	return (
		<PatternBar
			at="/gradients/editor"
			isEarly={isEarly}
			undo={steps}
			copyLink={{
				isDone: isCopied,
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
				<GradientExport gradient={gradient} timeNow={timeNow} song={song} {...look} />
			)}
			onAbout={onAbout}
		/>
	);
};
