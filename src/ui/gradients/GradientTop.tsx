import type { TGradient } from "#/doc/gradients/gradientSchema";
import { gradientToLink } from "#/editor/gradients/gradientLink";

import { PatternBar } from "../patterns/PatternBar";
import type { IUndoButtonsProps } from "../shell/UndoButtons";
import { useCopiedAddress } from "../shell/useCopiedAddress";

import { GradientExportMenu } from "./GradientExportMenu";

interface IGradientTopProps {
	gradient: TGradient;
	timeNow: () => number;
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
	steps,
	back,
	onAbout,
	isEarly,
}: IGradientTopProps) => {
	const { copyAddress, isCopied } = useCopiedAddress();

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
			exportMenu={(look) => (
				<GradientExportMenu
					gradientNow={() => gradient}
					timeNow={timeNow}
					size={gradient}
					{...look}
				/>
			)}
			onAbout={onAbout}
		/>
	);
};
