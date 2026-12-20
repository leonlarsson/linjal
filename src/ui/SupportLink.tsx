import { APP_SUPPORT_URL } from "#/lib/app";

import { Button, IconButton } from "./kit";

interface ISupportLinkProps {
	/** Just the cup, where the bar has no room for words. */
	isCompact?: boolean;
}

const openSupportPage = () => {
	window.open(APP_SUPPORT_URL, "_blank", "noopener,noreferrer");
};

/** Buy me a coffee: the maker's page, in a new tab. In every top bar, so it's always in reach. */
export const SupportLink = ({ isCompact = false }: ISupportLinkProps) =>
	isCompact ? (
		<IconButton icon="coffee" label="Buy me a coffee" onClick={openSupportPage} />
	) : (
		<Button variant="ghost" icon="coffee" onClick={openSupportPage}>
			Buy me a coffee
		</Button>
	);
