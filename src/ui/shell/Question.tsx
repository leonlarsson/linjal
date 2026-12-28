import { useState } from "react";

import { useQuestion } from "#/editor/asking/ask";

import { ConfirmDialog } from "../kit";

/** The question the editor is asking before something that can't be taken back. */
export const Question = () => {
	const question = useQuestion((s) => s.question);
	const setQuestion = useQuestion((s) => s.setQuestion);
	// Kept while the dialog closes, so its words don't vanish mid-fade.
	const [shown, setShown] = useState(question);

	if (question && question !== shown) {
		setShown(question);
	}

	return (
		<ConfirmDialog
			open={question !== null}
			onOpenChange={(open) => {
				if (!open) {
					setQuestion(null);
				}
			}}
			title={shown?.title ?? ""}
			description={shown?.description}
			confirmLabel={shown?.confirmLabel ?? "OK"}
			danger={shown?.isDangerous}
			confirmDelaySeconds={shown?.confirmDelaySeconds}
			onConfirm={() => {
				shown?.onConfirm();
				setQuestion(null);
			}}
		/>
	);
};
