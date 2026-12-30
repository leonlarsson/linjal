import { PageButton } from "../kit";

import { MessagePage } from "./ScreenMessage";

/** What an address that leads nowhere shows, in place of the router's own bare words. */
export const NotFoundScreen = () => (
	<MessagePage
		title="There's no page here"
		actions={
			<>
				<PageButton to="/" variant="primary">
					Go to the start page
				</PageButton>

				<PageButton to="/patterns">Go to patterns</PageButton>
			</>
		}
	>
		The address may be mistyped, or what was here has moved.
	</MessagePage>
);
