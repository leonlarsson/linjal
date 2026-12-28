import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { APP_NAME } from "#/lib/app";

import { heldNow } from "./patternChoices";
import type { IPatternPicture } from "./patternLink";
import { keyApartFromColors, randomized } from "./patternsHome";
import { type IPrint, PRINTS, pictureOfPrint, printFor, sizeAfter, type TSheet } from "./prints";
import { isApartFromLast, noteShown } from "./randomize";

/**
 * What Randomize on the patterns' start page goes through first: prints picked by eye, in an order of chance, each once. A
 * visitor's first presses are then all good ones, and at once, since they're ready-made. After
 * them it's the real thing.
 */

/** How many presses of a visit, loaded again or not, give one of them. */
export const HANDPICKED_PRESSES = 10;

/** In the tab: the prints this visit's presses have given. */
const GIVEN_KEY = `${APP_NAME.toLowerCase()}:handpicked`;

/** Where the browser keeps nothing, for as long as the page is open. */
let given: string[] | null = null;

const givenNow = (): string[] => {
	if (!given) {
		try {
			const kept: unknown = JSON.parse(sessionStorage.getItem(GIVEN_KEY) ?? "[]");
			given = Array.isArray(kept) ? kept.filter((id) => typeof id === "string") : [];
		} catch {
			given = [];
		}
	}

	return given;
};

/** The prints by what tells them from most patterns, whatever size they're made for. */
const looks: Record<TSheet, Map<string, IPrint>> = { upright: new Map(), wide: new Map() };

const lookOf = (settings: TPatternSettings) =>
	[settings.kind, settings.seed, settings.variant, ...settings.colors].join();

const looksOn = (sheet: TSheet) => {
	if (looks[sheet].size === 0) {
		for (const print of PRINTS) {
			looks[sheet].set(lookOf(pictureOfPrint(print, sheet).settings), print);
		}
	}

	return looks[sheet];
};

/** The print a picture was made from, whatever has been moved in it since, in the print's own colors. */
export const printFrom = ({ grid, settings }: IPatternPicture): IPrint | null =>
	(!grid.enabled &&
		(looksOn("wide").get(lookOf(settings)) ?? looksOn("upright").get(lookOf(settings)))) ||
	null;

/**
 * The print a picture is, as it was picked for a sheet: not one in other colors, or changed in any
 * way, or composed for the other.
 */
export const printOf = (picture: IPatternPicture, sheet: TSheet): IPrint | null => {
	const print = looksOn(sheet).get(lookOf(picture.settings));

	if (!print) {
		return null;
	}

	return keyApartFromColors(printFor(print, picture, sheet)) === keyApartFromColors(picture)
		? print
		: null;
};

/** The one this visit began on, which isn't given again. */
let startedOn: string | null = null;

export const noteStartedOn = ({ id }: IPrint) => {
	startedOn = id;
};

/** The one worked out for the next press, so its picture can be fetched before it. */
let next: IPrint | null = null;

/** Null once they've had their presses, or while something's held or moves, which they wouldn't keep to. */
export const nextPrint = (picture: IPatternPicture, sheet: TSheet): IPrint | null => {
	const held = heldNow();
	const isHeld = Object.values(held).some(Boolean);
	const moves = !!picture.motion?.tracks.length;
	const gone = givenNow();

	if (isHeld || moves || picture.grid.enabled || gone.length >= HANDPICKED_PRESSES) {
		return null;
	}

	const fits = (print: IPrint) => {
		const { settings } = pictureOfPrint(print, sheet);

		return (
			print.id !== startedOn &&
			!gone.includes(print.id) &&
			isApartFromLast(settings, picture.settings, held)
		);
	};

	if (!next || !fits(next)) {
		const left = PRINTS.filter(fits);
		next = left[Math.floor(Math.random() * left.length)] ?? null;
	}

	return next;
};

/** What a press of Randomize gives for a sheet, as large as what's in hand. */
export const pressed = (picture: IPatternPicture, sheet: TSheet): IPatternPicture => {
	const print = nextPrint(picture, sheet);

	if (!print) {
		return randomized({ ...picture, ...sizeAfter(picture, sheet) });
	}

	noteShown(picture.settings, pictureOfPrint(print, sheet).settings);
	given = [...givenNow(), print.id];
	next = null;

	try {
		sessionStorage.setItem(GIVEN_KEY, JSON.stringify(given));
	} catch {
		// It's counted for as long as the page is open.
	}

	return printFor(print, sizeAfter(picture, sheet), sheet);
};
