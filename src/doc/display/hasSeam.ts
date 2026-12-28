import type { IDrawItem } from "#/doc/display/drawList";
import { isOpaque } from "#/doc/display/isOpaque";
/** Whether a fill lies so close to its neighbors that a hairline would show between them. */
export const hasSeam = (item: IDrawItem) =>
	!!item.fill?.hasSeam && !item.stroke && !item.clip && isOpaque(item.fill.paint);
