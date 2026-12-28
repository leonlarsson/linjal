import { APP_NAME, APP_SUPPORT_URL } from "#/lib/app";

import { Icon, MenuLinkItem, Tooltip } from "../kit";

import styles from "./SupportLink.module.css";

interface ISupportLinkProps {
	/** Just the cup, where the bar has no room for words. */
	isCompact?: boolean;
	/** Words alone, with no box around them: where it sits beside what someone came to do. */
	isQuiet?: boolean;
}

/**
 * It names the app and nobody: on a shared picture "me" or "the creator" would be whoever drew it.
 * What it comes to (a coffee) and where it leads are said in the tooltip.
 */
const LABEL = `Support ${APP_NAME}`;
const ABOUT = "Buy the developer a coffee";
const WHERE = `On ${new URL(APP_SUPPORT_URL).hostname}`;

/**
 * Support the app: a link to the maker's page, in a new tab.
 * In every top bar, so it's always in reach, and drawn in the mark's green.
 * So it reads as the maker's and not as a tool.
 */
export const SupportLink = ({ isCompact = false, isQuiet = false }: ISupportLinkProps) => {
	return (
		<Tooltip
			label={isCompact ? LABEL : ABOUT}
			about={isCompact ? `${ABOUT}, ${WHERE.toLowerCase()}` : WHERE}
		>
			<a
				className={styles.link}
				data-compact={isCompact || undefined}
				data-quiet={isQuiet || undefined}
				href={APP_SUPPORT_URL}
				target="_blank"
				rel="noopener noreferrer"
				aria-label={isCompact ? LABEL : undefined}
			>
				<Icon name="coffee" size={14} />

				{!isCompact && <span>{LABEL}</span>}
			</a>
		</Tooltip>
	);
};

/** The same link as the last item of a menu that has just given someone something. */
export const SupportMenuItem = () => (
	<MenuLinkItem
		label={LABEL}
		description={ABOUT}
		icon="coffee"
		href={APP_SUPPORT_URL}
		tone="brand"
	/>
);
