import { docOfOverprint, type TOverprint } from "#/doc/overprint";
import { nameOfOverprint } from "#/editor/overprints";

import { DocExportMenu } from "../DocExportMenu";

interface IPrintExportMenuProps {
	print: TOverprint;
	isCompact?: boolean;
}

export const PrintExportMenu = ({ print, isCompact }: IPrintExportMenuProps) => (
	<DocExportMenu
		docNow={() => ({ ...docOfOverprint(print), name: nameOfOverprint(print) })}
		size={print}
		isCompact={isCompact}
	/>
);
