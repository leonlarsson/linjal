import { usePixelOptions } from "#/editor/pixels/options";
import { enterPixels, leavePixels } from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store";

import { Segmented } from "../kit";

type TMode = "vector" | "pixels";

const MODES: { value: TMode; label: string; about: string }[] = [
	{ value: "vector", label: "Vector", about: "Draw with lines, curves and shapes." },
	{ value: "pixels", label: "Pixels", about: "Draw pixel by pixel, on a picture in this drawing." },
];

/** Which tools are at hand, the vector ones or the pixel ones: for one and the same drawing. */
export const ModeSwitch = () => {
	const isOffered = usePixelOptions((s) => s.isOffered);
	const isInPixels = useEditor((s) => s.isInPixels);
	return isOffered ? (
		<Segmented<TMode>
			label="Draw with"
			size="sm"
			value={isInPixels ? "pixels" : "vector"}
			options={MODES}
			onChange={(mode) => (mode === "pixels" ? enterPixels() : leavePixels())}
		/>
	) : null;
};
