import type { TDoc } from "#/doc/schema";
import type { TSliceSize } from "#/doc/slice/slice";

import { DocExportMenu } from "../export/DocExportMenu";
import { PatternBar } from "../patterns/PatternBar";
import { type IUndoButtonsProps } from "../shell/UndoButtons";
import { useCopiedAddress } from "../shell/useCopiedAddress";

const BACK_TO_LINK_ABOUT = "Puts the picture back as the link you opened had it.";

interface ISliceTopProps {
	size: TSliceSize;
	docNow: () => TDoc;
	/** The picture as a link, which is what follows a `#`. */
	linkNow: () => string;
	steps: IUndoButtonsProps;
	/** The way back to the picture as a link had it, and whether it's that now. */
	back: { isThere: boolean; onBack: () => void } | null;
	onOpen: () => void;
	onAbout: () => void;
	/** As the server sends it, before there's a picture its buttons could do anything with. */
	isEarly?: boolean;
}

/** The slice page's top bar. */
export const SliceTop = ({
	size,
	docNow,
	linkNow,
	steps,
	back,
	onOpen,
	onAbout,
	isEarly = false,
}: ISliceTopProps) => {
	const { copyAddress, isCopied } = useCopiedAddress();

	return (
		<PatternBar
			at="/patterns/slice"
			isEarly={isEarly}
			undo={steps}
			copyLink={{
				isDone: isCopied,
				onClick: () =>
					void copyAddress(
						`/patterns/slice#${linkNow()}`,
						"Anyone who opens it sees this picture.",
					),
			}}
			back={back && { ...back, about: BACK_TO_LINK_ABOUT }}
			openIn={{ label: "Open in editor", icon: "edit", onClick: onOpen }}
			exportMenu={(look) => <DocExportMenu docNow={docNow} size={size} {...look} />}
			onAbout={onAbout}
		/>
	);
};
