import { APP_SUPPORT_URL } from "#/lib/app";

import { Icon, Tooltip } from "./kit";

import styles from "./SupportLink.module.css";

interface ISupportLinkProps {
	/** Just the cup, where the bar has no room for words. */
	isCompact?: boolean;
}

/**
 * Buy me a coffee: a link to the maker's page, in a new tab. In every top bar, so it's always
 * in reach, and drawn in the mark's green, so it reads as the maker's and not as a tool.
 */
export const SupportLink = ({ isCompact = false }: ISupportLinkProps) => {
	const link = (
		<a
			className={styles.link}
			data-compact={isCompact || undefined}
			href={APP_SUPPORT_URL}
			target="_blank"
			rel="noopener noreferrer"
			aria-label={isCompact ? "Buy me a coffee" : undefined}
		>
			<Icon name="coffee" size={14} />

			{!isCompact && <span>Buy me a coffee</span>}
		</a>
	);
	return isCompact ? <Tooltip label="Buy me a coffee">{link}</Tooltip> : link;
};
