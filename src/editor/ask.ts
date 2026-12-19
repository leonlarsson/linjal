import { create } from "zustand";

import { keepOnHotReload } from "#/lib/hot";

/** A yes-or-no question put to the person before something that can't be taken back. */
export interface IQuestion {
	title: string;
	description: string;
	confirmLabel: string;
	/** Confirming destroys something: the button says so by its look. */
	isDangerous?: boolean;
	/** The confirm button counts this many seconds down before it can be pressed. */
	confirmDelaySeconds?: number;
	onConfirm: () => void;
}

interface IQuestionState {
	question: IQuestion | null;
	setQuestion: (question: IQuestion | null) => void;
}

/** The question being asked, shown by the app shell as a dialog. */
export const useQuestion = keepOnHotReload("editor-question", () =>
	create<IQuestionState>()((set) => ({
		question: null,
		setQuestion: (question) => set({ question }),
	})),
);

/** Asks before doing: the app's stand-in for a browser's confirm box. */
export const ask = (question: IQuestion) => useQuestion.getState().setQuestion(question);
