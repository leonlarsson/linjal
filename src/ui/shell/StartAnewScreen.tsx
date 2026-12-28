import type { ErrorComponentProps } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";

import { Button, Toaster, TooltipProvider } from "../kit";

import { ReportProblem } from "./ErrorScreen";
import { MessagePage } from "./ScreenMessage";
import { useCopiedAddress } from "./useCopiedAddress";

interface IStartAnewScreenProps extends ErrorComponentProps {
	title: string;
	/** What happened and what to do. */
	children: ReactNode;
	/** The main way on, and what it does before the page is drawn again. */
	startLabel: string;
	onStartAnew: () => void;
	/** Where another page is. */
	elsewhere: ReactNode;
	/** The address with what was open in it, or null for none, and what's said once it's copied. */
	addressInHand: () => string | null;
	copiedNote: string;
}

/**
 * A page that broke, most likely over the picture in hand, which it would open on again at every
 * visit: a new one takes its place, and this one's link can be copied first.
 */
export const StartAnewScreen = ({
	error,
	reset,
	title,
	children,
	startLabel,
	onStartAnew,
	elsewhere,
	addressInHand,
	copiedNote,
}: IStartAnewScreenProps) => {
	const [address] = useState(addressInHand);
	const { copyAddress, isCopied } = useCopiedAddress();

	return (
		<TooltipProvider>
			<MessagePage
				isAlert
				title={title}
				actions={
					<>
						<Button
							variant="primary"
							onClick={() => {
								onStartAnew();
								reset();
							}}
						>
							{startLabel}
						</Button>

						{elsewhere}

						{address && (
							<Button
								icon="link"
								isDone={isCopied}
								onClick={() => void copyAddress(address, copiedNote)}
							>
								Copy link
							</Button>
						)}

						<ReportProblem error={error} />
					</>
				}
			>
				{children}
			</MessagePage>

			<Toaster />
		</TooltipProvider>
	);
};
