import { type ReactNode, useContext } from "react";

import { FieldOwnerContext, FoldedFieldsContext, usePanelFilter } from "../PanelFilter";

import styles from "./Fields.module.css";

interface IOwnedFieldsProps {
	/** What the owner is called ("Margin fill"): names the group, and finds its fields in a search. */
	name: string;
	/** The field, or the row, whose settings the others are. */
	owner: ReactNode;
	/** Its settings. Without any (a paint that's None) the owner stands alone. */
	children?: ReactNode;
	/**
	 * What screen readers say before each label, where the labels leave it out because the rail
	 * shows it: "Border" makes Color "Border color".
	 */
	namePrefix?: string;
	/**
	 * Words for the settings it has only at times ("color" of a Background that's off), so a search
	 * for one finds the owner, which is the way to it.
	 */
	keywords?: string;
}

/**
 * A setting with settings of its own (a paint, a picked border): its row, then its settings under
 * it, their labels a step in and a hairline down their side from the first to the last. Only the
 * labels move: the controls stay on the panel's one column. Two levels deep at most.
 */
export const OwnedFields = ({
	name,
	owner,
	children,
	namePrefix = "",
	keywords = "",
}: IOwnedFieldsProps) => {
	const query = usePanelFilter();
	const around = useContext(FieldOwnerContext);
	const path = `${around.path} ${name}`;
	const isFolded = useContext(FoldedFieldsContext) && query === "";

	return (
		// biome-ignore lint/a11y/useSemanticElements: a fieldset's own layout can't hold the rail
		<div
			role="group"
			aria-label={name}
			className={styles.ownedGroup}
			data-filtering={query !== "" || undefined}
		>
			<FieldOwnerContext.Provider value={{ path, namePrefix: "", isOwnerRow: true, keywords }}>
				{owner}
			</FieldOwnerContext.Provider>

			<div className={styles.owned} data-filtering={query !== "" || undefined}>
				<FieldOwnerContext.Provider value={{ path, namePrefix, isOwnerRow: false, keywords: "" }}>
					{!isFolded && children}
				</FieldOwnerContext.Provider>
			</div>
		</div>
	);
};
