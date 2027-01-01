/** The product's name. Never hard-code it elsewhere: derive variants from this. */
export const APP_NAME = "Linjal";

/** One line about what it is, inside the app. */
export const APP_TAGLINE = "A free pattern generator, and an editor for vector and pixel art";

/** The same where it's read before the app is open (a link preview, an index), which says where it runs. */
export const APP_TAGLINE_OUTSIDE = `${APP_TAGLINE}, in the browser`;

/** Where someone who likes it can support it, by buying its maker a coffee. */
export const APP_SUPPORT_URL = "https://buymeacoffee.com/mozzy";

/** Its maker on X. */
export const APP_SOCIAL_URL = "https://x.com/mozzyfx";

/** Who makes it, as the license and the About screen say it. */
export const APP_MAKER = "Leon San José Larsson";

/** Its source, and where problems and wishes go (its issues). Without a slash at the end. */
export const APP_REPO_URL = "https://github.com/leonlarsson/linjal";

/** Where it lives, without a slash at the end. Links in previews and for search engines start here. */
export const APP_URL = "https://linjal.app";

/**
 * Whether menus, search engines and what language models read lead to the gradients.
 * Until then only the start page does.
 */
export const GRADIENTS_ARE_LISTED: boolean = false;

/** Whether the start page has them between the patterns and the editor, which it can before the rest does. */
export const GRADIENTS_ARE_ON_START_PAGE: boolean = true;

/** Whether the link of a gradient can be copied. One that's opened works either way. */
export const GRADIENTS_CAN_BE_SHARED: boolean = false;

/** Whether text can be written in a gradient. One that has some is drawn with it either way. */
export const GRADIENTS_CAN_HAVE_TEXT: boolean = false;

/** The mark's own green. */
export const APP_BRAND_COLOR = "#2ff0b4";

/** The colour of the app's own darkest surface, which a browser's bars take once the page runs. */
export const APP_CHROME_COLOR = "#050608";

/** What it is, all of it, for search results and link previews. */
export const APP_DESCRIPTION =
	"A free pattern generator, SVG editor and pixel art editor in your browser. Make wallpapers and art, set them moving, and save as SVG, PNG, GIF or video.";

/** What it does, a line each, for what reads a page as data. */
export const APP_FEATURES = [
	"Pattern generator",
	"Animated wallpapers and backgrounds",
	"SVG editor",
	"Keyframe animation",
	"Animated SVG export",
	"PNG, GIF and video export",
	"Pixel art editor",
	"Sprite sheets",
	"Halftone, dither, ASCII and pixel finishes",
];

/** What someone might search for to find it. */
export const APP_KEYWORDS = [
	"pattern generator",
	"wallpaper generator",
	"background generator",
	"generative art",
	"animated wallpaper",
	"seamless pattern",
	"SVG editor",
	"SVG animation",
	"animate SVG",
	"animated SVG",
	"edit SVG online",
	"SVG to GIF",
	"vector editor",
	"vector art",
	"line art",
	"animation editor",
	"GIF maker",
	"low poly",
	"pixel art editor",
	"pixel art animation",
	"sprite editor",
	"ASCII art",
	"dither",
	"halftone",
	"drawing app",
	"free",
	"online",
];
