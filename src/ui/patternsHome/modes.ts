import type { LinkProps } from "@tanstack/react-router";

import { PLAY_PAGES } from "../playPages";

import type { TSignId } from "./Signs";

export interface IMode {
	/** Its sign. */
	id: TSignId;
	name: string;
	about: string;
	/** The page's own address. */
	to: LinkProps["to"];
}

/**
 * What there is to do with patterns on a page of its own, each a sign along the foot of the first
 * screen. The page has the row once there's one here, and until then the print has its room.
 */
export const MODES: IMode[] = PLAY_PAGES.map(({ id, name, onSign, address }) => ({
	id,
	name,
	about: onSign,
	to: address,
}));
