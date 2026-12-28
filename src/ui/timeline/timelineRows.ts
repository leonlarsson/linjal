import { type CSSProperties } from "react";

import { labelOfProperty, pointOfProperty } from "#/doc/animation/animatable";
import { effectInfo } from "#/doc/animation/effects";
import { type TTrack } from "#/doc/schema/animation";
import { type TShape } from "#/doc/schema/shape";
import { useEditor } from "#/editor/store/store";
import { clamp } from "#/lib/math";

/** Keyframes of one row that share a moment: one diamond. */
export interface IMark {
	time: number;
	keyIds: string[];
}

interface IRow {
	id: string;
	label: string;
	trackIds: string[];
	marks: IMark[];
}

export const marksOf = (tracks: TTrack[]): IMark[] => {
	const byMoment = new Map<number, IMark>();

	for (const track of tracks) {
		for (const key of track.keys) {
			const moment = Math.round(key.time * 1000);
			const mark = byMoment.get(moment) ?? { time: key.time, keyIds: [] };
			mark.keyIds.push(key.id);
			byMoment.set(moment, mark);
		}
	}

	return [...byMoment.values()].sort((a, b) => a.time - b.time);
};

export const rowsOf = (tracks: TTrack[], owner: unknown): IRow[] => {
	const rows: IRow[] = [];
	const pointTracks = tracks.filter((track) => pointOfProperty(track.property) !== null);

	for (const track of tracks) {
		if (pointOfProperty(track.property) === null) {
			rows.push({
				id: track.id,
				label: labelOfProperty(track.property, owner),
				trackIds: [track.id],
				marks: marksOf([track]),
			});
		}
	}

	if (pointTracks.length > 0) {
		rows.push({
			id: `points-${pointTracks[0].shapeId}`,
			label: `Points (${pointTracks.length})`,
			trackIds: pointTracks.map((track) => track.id),
			marks: marksOf(pointTracks),
		});
	}

	return rows;
};

export const shareOf = (time: number, duration: number) =>
	({ "--t": clamp(time / duration, 0, 1) }) as CSSProperties;

export const timesOf = (keyIds: string[]) => {
	const picked = new Set(keyIds);
	const times = new Map<string, number>();

	for (const track of useEditor.getState().doc.animation.tracks) {
		for (const key of track.keys) {
			if (picked.has(key.id)) {
				times.set(key.id, key.time);
			}
		}
	}

	return times;
};

export const effectsNote = (shape: Pick<TShape, "effects">) =>
	shape.effects
		.filter((effect) => effect.enabled)
		.map((effect) => `${effectInfo(effect.kind).label} ×${effect.cycleCount}`)
		.join(" · ");

/** A row's height: must match `--row-height` in the stylesheet. */
export const ROW_HEIGHT = 26;

/** How far past the view rows are still drawn, so a scroll never shows a gap. */
export const SPARE_HEIGHT = ROW_HEIGHT * 12;
