import { colorOfText } from "../settings";

/** The tips of leaves in a color of their own: how much of them, and how they are drawn. */
export const tipsOf = (tips: { of: string; much: number } | undefined) => {
	const { of: ofTips, tone: pale } = colorOfText(tips?.of ?? "sky");

	return { much: Number(tips?.much ?? 0), shade: 5.4 + pale, options: { of: ofTips } };
};
