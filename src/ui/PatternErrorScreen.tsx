import type { ErrorComponentProps } from "@tanstack/react-router";
import { useState } from "react";

import { linkInHand, startWithNewPattern } from "#/editor/startAnew";

import { ReportProblem } from "./ErrorScreen";
import { Button, PageButton, Toaster, TooltipProvider } from "./kit";
import { MessagePage } from "./ScreenMessage";
import { useCopiedAddress } from "./useCopiedAddress";

/**
 * The patterns page when it broke, most likely over the pattern in hand, which it would open on
 * again at every visit: a new pattern takes its place, and this one's link can be copied first.
 */
export const PatternErrorScreen = ({ error, reset }: ErrorComponentProps) => {
	const [link] = useState(linkInHand);
	const { copyAddress, isCopied } = useCopiedAddress();
	return (
		<TooltipProvider>
			<MessagePage
				isAlert
				title="The pattern generator stopped working"
				actions={
					<>
						<Button
							variant="primary"
							onClick={() => {
								startWithNewPattern();
								reset();
							}}
						>
							Start with a new pattern
						</Button>

						<PageButton to="/">Go to the editor</PageButton>

						{link && (
							<Button
								icon="link"
								isDone={isCopied}
								onClick={() =>
									void copyAddress(`/patterns#${link}`, "It holds the pattern that was open.")
								}
							>
								Copy link
							</Button>
						)}

						<ReportProblem error={error} />
					</>
				}
			>
				Something went wrong with the pattern that was open. Start with a new one to go on: Undo
				still has the ones before it. To keep this one, copy its link first.
			</MessagePage>

			<Toaster />
		</TooltipProvider>
	);
};
