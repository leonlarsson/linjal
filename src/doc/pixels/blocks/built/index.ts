import type { IBlockGroup } from "#/doc/pixels/block/recipe";

import { FAIRY_CASTLE } from "./castle";
import { CHURCH } from "./church";
import { SMITHY, TIMBER_HOUSE } from "./houses";
import { OLD_TREE, OUTCROP, TALL_FIR } from "./nature";
import { FENCE, LAMP_POST, PASSER_BY } from "./street";

/** Blocks built in the round, seen from above on a corner. */
export const BUILT: IBlockGroup = {
	id: "built",
	name: "Buildings in the round",
	blocks: [
		FAIRY_CASTLE,
		CHURCH,
		TIMBER_HOUSE,
		SMITHY,
		OLD_TREE,
		TALL_FIR,
		OUTCROP,
		PASSER_BY,
		FENCE,
		LAMP_POST,
	],
};
