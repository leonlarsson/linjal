import { savedSizeOf, type TOverprint } from "#/doc/overprint";

import { DocExportMenu } from "../DocExportMenu";

import { docToSave } from "./usePrintSaving";

interface IPrintExportMenuProps {
	print: TOverprint;
	isCompact?: boolean;
	/** About the app, last in the menu where the bar has no room for it. */
	onAbout?: () => void;
}

export const PrintExportMenu = ({ print, ...rest }: IPrintExportMenuProps) => (
	<DocExportMenu docNow={() => docToSave(print)} size={savedSizeOf(print)} {...rest} />
);
