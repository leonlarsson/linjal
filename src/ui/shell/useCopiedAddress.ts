import { notify } from "#/editor/asking/toasts";

import { useDone } from "../kit";

/** Copies an address on this site, and says so: it leaves nothing else to see, so its button ticks. */
export const useCopiedAddress = () => {
	const { isDone, markDone } = useDone();
	const copyAddress = async (address: string, whatItOpens: string) => {
		try {
			await navigator.clipboard.writeText(`${window.location.origin}${address}`);
			markDone("link");
			notify("Link copied", whatItOpens);
		} catch {
			notify("Couldn't copy the link", "This browser didn't allow it.", "error");
		}
	};

	return { copyAddress, isCopied: isDone("link") };
};
