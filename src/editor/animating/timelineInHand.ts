import { keepOnHotReload } from "#/lib/hot";

/**
 * Whether the timeline is what was pressed last.
 * Select all then means its keyframes, as it means the shapes after a press anywhere else.
 * The timeline says which keyframes it lists.
 */
const held = keepOnHotReload("timelineInHand", () => ({
	isInHand: false,
	listedKeyIds: (): string[] => [],
}));

export const isTimelineInHand = () => held.isInHand;

export const setTimelineInHand = (isInHand: boolean) => {
	held.isInHand = isInHand;
};

/** The keyframes of every track the timeline lists now, folded away or not. */
export const listedKeyIds = () => held.listedKeyIds();

export const setListedKeyIds = (list: () => string[]) => {
	held.listedKeyIds = list;
};
