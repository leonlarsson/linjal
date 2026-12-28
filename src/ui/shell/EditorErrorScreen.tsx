import { type ErrorComponentProps, useNavigate } from "@tanstack/react-router";

import { leaveBrokenDoc, saveDocAs } from "#/editor/keeping/persistence";
import { useEditor } from "#/editor/store/store";

import { Button, Toaster, TooltipProvider } from "../kit";

import { ErrorScreen, ReportProblem } from "./ErrorScreen";
import { MessagePage } from "./ScreenMessage";

/**
 * The editor when it broke: the documents are safe in this browser, and the start page is the way
 * back to them without opening the one that broke it, which a reload would.
 */
export const EditorErrorScreen = ({ error, reset, ...rest }: ErrorComponentProps) => {
	const navigate = useNavigate();
	const isHome = useEditor((s) => s.isHome);
	const isViewing = useEditor((s) => s.viewing !== null);
	const isKeptInBrowser = useEditor((s) => s.isKeptInBrowser);
	// What a link opened isn't someone's work yet: there's nothing of theirs to lose.
	const isSafe = isKeptInBrowser || isViewing;

	if (isHome) {
		// The start page itself, with no document behind it.
		return <ErrorScreen error={error} reset={reset} {...rest} />;
	}

	const goToStartPage = async () => {
		await leaveBrokenDoc();
		// Off a link's address, which would open it again.
		await navigate({ to: "/", replace: true });
		reset();
	};

	return (
		<TooltipProvider>
			<MessagePage
				isAlert
				title="The editor stopped working"
				actions={
					<>
						<Button variant={isSafe ? "primary" : "secondary"} onClick={() => void goToStartPage()}>
							Go to the start page
						</Button>

						<Button variant={isSafe ? "secondary" : "primary"} onClick={() => void saveDocAs()}>
							Save as…
						</Button>

						<ReportProblem error={error} />
					</>
				}
			>
				{isSafe
					? "Something went wrong with the document that was open. Your documents are still kept in this browser: they're all on the start page."
					: "Something went wrong with the document that was open, and this browser couldn't keep its last changes. Save it to a file first."}
			</MessagePage>

			<Toaster />
		</TooltipProvider>
	);
};
