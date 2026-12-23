import { createContext, type ReactNode, useContext } from "react";

const FilterContext = createContext("");

/** What a panel is being searched for, lower-cased; empty when it isn't. */
export const usePanelFilter = () => useContext(FilterContext);

/** Whether a title or a label is what's searched for: every word typed is somewhere in it. */
export const matchesFilter = (text: string, query: string) => {
	const lowered = text.toLowerCase();
	return query.split(/\s+/).every((word) => lowered.includes(word));
};

interface IFieldOwner {
	/** The names of the settings around a field, outermost first, which a search finds it by too. */
	path: string;
	/** Said before a field's label where the label isn't seen beside its owner ("Border" of Border color). */
	namePrefix: string;
	/** The field is the owner's own row, which stays while anything it owns is found. */
	isOwnerRow: boolean;
	/** Other words the owner's row is found by: settings it has only once it's on. */
	keywords: string;
}

/** Whose settings the fields inside are; filled by `OwnedFields`. */
export const FieldOwnerContext = createContext<IFieldOwner>({
	path: "",
	namePrefix: "",
	isOwnerRow: false,
	keywords: "",
});

/** Whether the list the fields are in has the settings under its rows folded away; a search shows them. */
export const FoldedFieldsContext = createContext(false);

/** A field's name in full, for screen readers: "Border color" where its label is only "Color". */
export const useFieldName = (label: string) => {
	const { namePrefix } = useContext(FieldOwnerContext);
	return namePrefix === "" ? label : `${namePrefix} ${label.toLowerCase()}`;
};

/**
 * What a field's wrapper takes so its panel's search can hide or find it: spread it on the
 * element that carries `styles.field`. A field is found by its owner's name and its own.
 */
export const useFieldFilter = (label: string) => {
	const query = usePanelFilter();
	const { path, isOwnerRow, keywords } = useContext(FieldOwnerContext);
	const isFound = query !== "" && matchesFilter(`${path} ${label} ${keywords}`, query);
	return {
		hidden: query !== "" && !isFound && !isOwnerRow,
		"data-filter-match": isFound || undefined,
	};
};

interface IPanelFilterProps {
	/** What was typed into the panel's search box. */
	query: string;
	children: ReactNode;
}

/**
 * Searches the panel inside it: a `Section` whose title matches stays whole, any other keeps
 * only the fields whose labels match, and one with none of those goes.
 */
export const PanelFilter = ({ query, children }: IPanelFilterProps) => (
	<FilterContext.Provider value={query.trim().toLowerCase()}>{children}</FilterContext.Provider>
);
