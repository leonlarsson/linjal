import { type IBlockGroup } from "../block/recipe";

import { CLOUD } from "./sky/cloud";
import { COMET } from "./sky/comet";
import { CONSTELLATION } from "./sky/constellation";
import { CRATERED_PLANET } from "./sky/crateredPlanet";
import { CRESCENT_MOON } from "./sky/crescentMoon";
import { FAR_BIRDS } from "./sky/farBirds";
import { FULL_MOON } from "./sky/fullMoon";
import { LIGHTNING } from "./sky/lightning";
import { NORTHERN_LIGHTS } from "./sky/northernLights";
import { PLANET } from "./sky/planet";
import { RAIN_BLOCK } from "./sky/rain";
import { RAINBOW } from "./sky/rainbow";
import { RAIN_CLOUD } from "./sky/rainCloud";
import { RINGED_PLANET } from "./sky/ringedPlanet";
import { SETTING_SUN } from "./sky/settingSun";
import { SHOOTING_STAR } from "./sky/shootingStar";
import { SMALL_CLOUD } from "./sky/smallCloud";
import { SMOKE } from "./sky/smoke";
import { SNOW_CLOUD } from "./sky/snowCloud";
import { SNOWFALL } from "./sky/snowfall";
import { STAR } from "./sky/star";
import { STARS } from "./sky/stars";
import { STORM_CLOUD } from "./sky/stormCloud";
import { STREAK_CLOUD } from "./sky/streakCloud";
import { SUN } from "./sky/sun";
import { TALL_CLOUD } from "./sky/tallCloud";
import { THUNDERSTORM } from "./sky/thunderstorm";
import { TORNADO } from "./sky/tornado";

export const SKY: IBlockGroup = {
	id: "sky",
	name: "Sky and weather",
	blocks: [
		CLOUD,
		SMALL_CLOUD,
		TALL_CLOUD,
		STREAK_CLOUD,
		STORM_CLOUD,
		THUNDERSTORM,
		LIGHTNING,
		RAIN_CLOUD,
		RAIN_BLOCK,
		SNOW_CLOUD,
		SNOWFALL,
		RAINBOW,
		SUN,
		SETTING_SUN,
		FULL_MOON,
		CRESCENT_MOON,
		STAR,
		STARS,
		SHOOTING_STAR,
		COMET,
		PLANET,
		CRATERED_PLANET,
		RINGED_PLANET,
		TORNADO,
		SMOKE,
		FAR_BIRDS,
		NORTHERN_LIGHTS,
		CONSTELLATION,
	],
};
