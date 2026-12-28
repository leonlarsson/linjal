import { savedSizeOf, type TOverprint } from "#/doc/print/overprint";

import { DocExportMenu } from "../export/DocExportMenu";

import { docToSave } from "./usePrintSaving";

interface IPrintExportMenuProps {
	print: TOverprint;
	isCompact?: boolean;
	/** About the app, last in the menu where the bar has no room for it. */
	variant?: "secondary" | "soft";
}

export const PrintExportMenu = ({ print, ...rest }: IPrintExportMenuProps) => (
	<DocExportMenu docNow={() => docToSave(print)} size={savedSizeOf(print)} {...rest} />
);
