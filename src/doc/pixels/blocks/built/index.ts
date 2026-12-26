import type { IBlockGroup } from "../../block";

import { FAIRY_CASTLE } from "./castle";
import { CHURCH } from "./church";
import { SMITHY, TIMBER_HOUSE } from "./houses";
import { OLD_TREE, OUTCROP, TALL_FIR } from "./nature";

/** Blocks built in the round, seen from above on a corner. */
export const BUILT: IBlockGroup = {
	id: "built",
	name: "Buildings in the round",
	blocks: [FAIRY_CASTLE, CHURCH, TIMBER_HOUSE, SMITHY, OLD_TREE, TALL_FIR, OUTCROP],
};
