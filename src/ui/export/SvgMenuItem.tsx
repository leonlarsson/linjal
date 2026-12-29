import type { TDoc } from "#/doc/schema";
import { hidesSvg } from "#/doc/svg/hidesSvg";

import { MenuItem, MenuSeparator } from "../kit";

interface ISvgMenuItemProps {
	docNow: () => TDoc;
	description?: string;
	onSave: () => void;
	/** Parted from what's under it by a line, which goes with it. */
	isApart?: boolean;
}

/** SVG in an Export menu, or nothing where that would only hold a picture. */
export const SvgMenuItem = ({
	docNow,
	description = "Lines and shapes, sharp at any size",
	onSave,
	isApart = false,
}: ISvgMenuItemProps) =>
	hidesSvg(docNow()) ? null : (
		<>
			<MenuItem label="SVG" description={description} onClick={onSave} />

			{isApart && <MenuSeparator />}
		</>
	);
