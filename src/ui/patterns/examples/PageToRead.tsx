import type { ReactNode } from "react";

import { TooltipProvider } from "#/ui/kit";
import { ByWidth } from "#/ui/shell/ByWidth";
import { PageMenu } from "#/ui/shell/PageMenu";
import { SupportLink } from "#/ui/shell/SupportLink";
import { TopBar } from "#/ui/shell/TopBar";

import { usePatternInAddress } from "../usePatternInAddress";

import styles from "./KindPage.module.css";

interface IPageToReadProps {
	/** What it's about, as the bar says it. */
	name: string;
	children: ReactNode;
}

/** A page about something patterns can be, under the site's bar. The server draws all of it. */
export const PageToRead = ({ name, children }: IPageToReadProps) => {
	usePatternInAddress();

	return (
		<TooltipProvider>
			<div className={styles.bar}>
				<TopBar
					isRoomy
					keepsName
					linksHome
					narrow="ends"
					lead={<PageMenu at="kind" kindName={name} />}
					trail={<ByWidth phone={<SupportLink isCompact />} wide={<SupportLink />} />}
				/>
			</div>

			<main className={styles.page}>{children}</main>
		</TooltipProvider>
	);
};
