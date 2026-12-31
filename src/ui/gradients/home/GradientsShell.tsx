import { type CSSProperties, type ReactNode, useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { tintOf } from "#/editor/gradients/gradientTint";
import { APP_NAME } from "#/lib/app";

import { AboutDialog } from "../../dialogs/AboutDialog";
import { Button, IconButton, Toaster, TooltipProvider } from "../../kit";
import { ByWidth } from "../../shell/ByWidth";
import { PageMenu } from "../../shell/PageMenu";
import { SupportLink } from "../../shell/SupportLink";
import { TopBar } from "../../shell/TopBar";

import styles from "./GradientsShell.module.css";

interface IGradientsShellProps {
	/** The one whose colors the page takes on. */
	gradient: TGradient;
	children: ReactNode;
}

/** What's round every page of the gradients but the editor: the bar, and the page's own dark. */
export const GradientsShell = ({ gradient, children }: IGradientsShellProps) => {
	const [isAboutOpen, setAboutOpen] = useState(false);

	return (
		<TooltipProvider>
			<div className={styles.page} style={tintOf(gradient) as CSSProperties}>
				<div className={styles.top}>
					<TopBar
						isRoomy
						keepsName="unlessTiny"
						linksHome
						narrow="ends"
						lead={<PageMenu at="/gradients" />}
						trail={
							<ByWidth
								phone={
									<>
										<SupportLink isCompact />

										<IconButton
											icon="info"
											label={`About ${APP_NAME}`}
											onClick={() => setAboutOpen(true)}
										/>
									</>
								}
								wide={
									<>
										<Button variant="ghost" onClick={() => setAboutOpen(true)}>
											About
										</Button>

										<SupportLink />
									</>
								}
							/>
						}
					/>
				</div>

				<main>{children}</main>
			</div>

			<AboutDialog open={isAboutOpen} onOpenChange={setAboutOpen} />

			<Toaster />
		</TooltipProvider>
	);
};
