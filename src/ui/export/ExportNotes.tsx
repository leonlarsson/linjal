import { hasFinish } from "#/doc/finishes/finishSettings";
import { hidesSvg } from "#/doc/svg/hidesSvg";
import { canExportVideo } from "#/render/exports/formats";
import { mostDotsPerInchOf } from "#/render/exports/realSize";

import { Button, Hint } from "../kit";

import type { TExportChoices } from "./useExportChoices";

/** What's good to know of the file before it's made, and what a format can't hold. */
export const ExportNotes = ({
	choices: { whole, doc, format, isTooLarge, isRealPng, isUnavailable, realSize, setRealSize },
}: {
	choices: TExportChoices;
}) => {
	const mostDots = mostDotsPerInchOf(whole, realSize.inches);

	return (
		<>
			{isTooLarge && isRealPng && (
				<Hint
					tone="warning"
					actions={
						mostDots >= 1 && (
							<Button size="sm" onClick={() => setRealSize({ ...realSize, dotsPerInch: mostDots })}>
								Use {mostDots} dpi
							</Button>
						)
					}
				>
					That's more pixels than a browser can draw.
					{!hidesSvg(whole) && " A PDF is sharp at any size."}
				</Hint>
			)}

			{isTooLarge && !isRealPng && (
				<Hint tone="warning">
					This may be larger than the browser can make. Pick a smaller scale if it fails.
				</Hint>
			)}

			{isUnavailable && <Hint>This browser can't export video. Use GIF instead.</Hint>}

			{format.id === "video" && !isUnavailable && (
				<Hint>
					Exports as MP4, or WebM where the browser can't make MP4.
					{doc.background.isTransparent &&
						" Video can't be transparent, so the background color is filled in."}
				</Hint>
			)}

			{(format.id === "gif" || format.id === "animatedSvg") &&
				(hasFinish(doc, "screen") || hasFinish(doc, "ascii")) && (
					<Hint>
						A Screen or ASCII finish makes {format.id === "gif" ? "a GIF" : "an animated SVG"}{" "}
						large. {canExportVideo() && "A video is smaller."}
					</Hint>
				)}

			{format.id === "animatedSvg" && hasFinish(doc, "glass") && (
				<Hint tone="warning">
					An animated SVG leaves out the Glass finish. A GIF
					{canExportVideo() && " or a video"} has it.
				</Hint>
			)}

			{format.id === "svg" && hasFinish(doc, "glass") && (
				<Hint>What's seen through Glass is a picture in an SVG, not lines and shapes.</Hint>
			)}

			{doc.background.isTransparent && format.id === "gif" && (
				<Hint>GIF transparency has hard edges, so glows are cut off where they fade.</Hint>
			)}
		</>
	);
};
