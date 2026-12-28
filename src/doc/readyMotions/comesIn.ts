import { ASSEMBLE } from "./comingIn/assemble";
import { DRAW } from "./comingIn/draw";
import { DROP } from "./comingIn/drop";
import { FLICKER } from "./comingIn/flicker";
import { GATHER } from "./comingIn/gather";
import { GROW } from "./comingIn/grow";
import { POP } from "./comingIn/pop";
import { RISE } from "./comingIn/rise";
import { SETTLE } from "./comingIn/settle";
import { TYPE } from "./comingIn/type";
import { UNFOLD } from "./comingIn/unfold";
import { WIPE } from "./comingIn/wipe";
import { type IReadyMotion } from "./types";

export const COMING_IN: IReadyMotion[] = [
	DRAW,
	POP,
	RISE,
	DROP,
	GROW,
	ASSEMBLE,
	UNFOLD,
	WIPE,
	SETTLE,
	FLICKER,
	TYPE,
	GATHER,
];
