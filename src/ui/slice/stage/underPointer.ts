import type { IPlacedCut, IPlacedSlice } from "#/doc/slice/placedSlice";
import { courseOf } from "#/doc/slice/sliceCourse";
import { bulgeOf } from "#/doc/slice/sliceSchema";
import { clamp, distance, dot, lerpVec, sub, type TVec } from "#/lib/math";

import type { TSlicePicked } from "./inHand";

/** How near a cut, or one of its ends, has to be to be taken hold of, in px. */
const REACH = 6;
const END_REACH = 13;

const distanceToPath = (at: TVec, path: TVec[]) =>
	Math.min(
		...path.slice(1).map((to, index) => {
			const from = path[index];
			const way = sub(to, from);
			const share = dot(sub(at, from), way) / Math.max(dot(way, way), 1e-6);

			return distance(at, lerpVec(from, to, clamp(share, 0, 1)));
		}),
	);

const middleOf = ({ ends, shape }: Pick<IPlacedCut, "ends" | "shape">) =>
	courseOf(ends, bulgeOf(shape)).at(distance(...ends) / 2);

/** Where a cut is taken hold of to bend it, in the picture's px, if it's long enough for that. */
export const bendHandleOf = (cut: IPlacedCut, picked: TSlicePicked, zoom: number) =>
	cut.cut.id === picked?.id &&
	cut.shape.kind !== "round" &&
	distance(...cut.ends) * zoom > END_REACH * 6
		? middleOf(cut)
		: null;

interface ILooked {
	placed: IPlacedSlice;
	picked: TSlicePicked;
	zoom: number;
	inRoom: (spot: TVec) => TVec;
}

/** What of the cuts is at a place in the room: `reach` is 1 for a mouse and more for a finger. */
export const underPointer = ({ placed, picked, zoom, inRoom }: ILooked) => ({
	end: (at: TVec, reach: number) => {
		const near = placed.cuts.flatMap(({ cut, ends }) =>
			([0, 1] as const).map((end) => ({ cut, ends, end, far: distance(inRoom(ends[end]), at) })),
		);

		return near
			.filter(({ far }) => far <= END_REACH * reach)
			.sort(
				(one, other) =>
					Number(other.cut.id === picked?.id) - Number(one.cut.id === picked?.id) ||
					one.far - other.far,
			)[0];
	},
	middle: (at: TVec, reach: number) =>
		placed.cuts.find((cut) => {
			const handle = bendHandleOf(cut, picked, zoom);

			return handle && distance(inRoom(handle), at) <= END_REACH * reach;
		}),
	cut: (at: TVec, reach: number): IPlacedCut | undefined =>
		placed.cuts
			.map((one) => ({ one, far: distanceToPath(at, one.path.map(inRoom)) }))
			.filter(({ far }) => far <= REACH * reach)
			.sort((one, other) => one.far - other.far)[0]?.one,
});
