import { APP_SUPPORT_URL } from "#/lib/app";

import { Icon, MenuLinkItem, Tooltip } from "./kit";

import styles from "./SupportLink.module.css";

interface ISupportLinkProps {
	/** Just the cup, where the bar has no room for words. */
	isCompact?: boolean;
	/** Words alone, with no box around them: where it sits beside what someone came to do. */
	isQuiet?: boolean;
}

const LABEL = "Buy me a coffee";

/**
 * Buy me a coffee: a link to the maker's page, in a new tab. In every top bar, so it's always
 * in reach, and drawn in the mark's green, so it reads as the maker's and not as a tool.
 */
export const SupportLink = ({ isCompact = false, isQuiet = false }: ISupportLinkProps) => {
	const link = (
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
	);
	return isCompact ? <Tooltip label={LABEL}>{link}</Tooltip> : link;
};

/** The same link as the last item of a menu that has just given someone something. */
export const SupportMenuItem = () => (
	<MenuLinkItem label={LABEL} icon="coffee" href={APP_SUPPORT_URL} tone="brand" />
);
