import { type ErrorComponentProps, useMatches } from "@tanstack/react-router";

import { APP_VERSION, reportUrlOf, wordsOfError } from "#/lib/version";

import { Button, LinkButton, PageButton } from "./kit";
import { MessagePage } from "./ScreenMessage";

/** Opens a new issue with the page, the error's words and the version in it, to be read and sent by hand. */
export const ReportProblem = ({ error }: { error: unknown }) => {
	const page = useMatches({ select: (matches) => matches.at(-1)?.fullPath ?? "" });
	return (
		<LinkButton href={reportUrlOf(APP_VERSION, { page, message: wordsOfError(error) })}>
			Report a problem
		</LinkButton>
	);
};

/**
 * What a page shows when it broke, in place of the router's own bare words: every page that has no
 * screen of its own for it (`PatternErrorScreen`, `EditorErrorScreen`), and those too where not
 * even that could be loaded, as when a new version of the app came out while it was open.
 */
export const ErrorScreen = ({ error }: ErrorComponentProps) => {
	const isEditor = useMatches({
		select: (matches) => matches.some((match) => match.routeId === "/_editor"),
	});
	return (
		<MessagePage
			isAlert
			title="This page stopped working"
			actions={
				<>
					<Button variant="primary" onClick={() => window.location.reload()}>
						Load again
					</Button>

					<PageButton to="/patterns">Open pattern generator</PageButton>

					{!isEditor && <PageButton to="/editor">Go to the editor</PageButton>}

					<ReportProblem error={error} />
				</>
			}
		>
			Something went wrong while it was shown. Loading it again often helps.
		</MessagePage>
	);
};
