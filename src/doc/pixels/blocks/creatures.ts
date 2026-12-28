import { type IBlockGroup } from "../block/recipe";

import { ALIEN } from "./creatures/alien";
import { ANGLER } from "./creatures/angler";
import { ASTRONAUT } from "./creatures/astronaut";
import { BAT } from "./creatures/bat";
import { BEAR } from "./creatures/bear";
import { BEE } from "./creatures/bee";
import { BUTTERFLY } from "./creatures/butterfly";
import { CAT } from "./creatures/cat";
import { CHICKEN } from "./creatures/chicken";
import { CHILD } from "./creatures/child";
import { COOK } from "./creatures/cook";
import { COW } from "./creatures/cow";
import { CRAB } from "./creatures/crab";
import { DEER } from "./creatures/deer";
import { DOG } from "./creatures/dog";
import { DUCK } from "./creatures/duck";
import { FARMER } from "./creatures/farmer";
import { FISH } from "./creatures/fish";
import { FLYING_BIRD } from "./creatures/flyingBird";
import { FOX } from "./creatures/fox";
import { FROG } from "./creatures/frog";
import { GHOST } from "./creatures/ghost";
import { HORSE } from "./creatures/horse";
import { KNIGHT } from "./creatures/knight";
import { MOUSE } from "./creatures/mouse";
import { OCTOPUS } from "./creatures/octopus";
import { OLD_PERSON } from "./creatures/oldPerson";
import { OWL } from "./creatures/owl";
import { PENGUIN } from "./creatures/penguin";
import { PERCHED_BIRD } from "./creatures/perchedBird";
import { PIG } from "./creatures/pig";
import { POLAR_BEAR } from "./creatures/polarBear";
import { RABBIT } from "./creatures/rabbit";
import { ROBOT } from "./creatures/robot";
import { SCARECROW } from "./creatures/scarecrow";
import { SHEEP } from "./creatures/sheep";
import { SITE_WORKER } from "./creatures/siteWorker";
import { SKELETON } from "./creatures/skeleton";
import { SLIME } from "./creatures/slime";
import { SMALL_DRAGON } from "./creatures/smallDragon";
import { SNAIL } from "./creatures/snail";
import { SNAKE } from "./creatures/snake";
import { SNOWMAN } from "./creatures/snowman";
import { TOWNSPERSON } from "./creatures/townsperson";
import { TURTLE } from "./creatures/turtle";
import { UMBRELLA_PERSON } from "./creatures/umbrellaPerson";
import { WHALE } from "./creatures/whale";
import { WIZARD } from "./creatures/wizard";

export const CREATURES: IBlockGroup = {
	id: "creatures",
	name: "Animals and people",
	blocks: [
		CAT,
		DOG,
		RABBIT,
		FOX,
		BEAR,
		POLAR_BEAR,
		PENGUIN,
		MOUSE,
		DEER,
		COW,
		PIG,
		SHEEP,
		HORSE,
		CHICKEN,
		DUCK,
		PERCHED_BIRD,
		FLYING_BIRD,
		OWL,
		FROG,
		TURTLE,
		SNAKE,
		FISH,
		WHALE,
		OCTOPUS,
		CRAB,
		BUTTERFLY,
		BEE,
		SNAIL,
		BAT,
		SLIME,
		GHOST,
		SKELETON,
		SMALL_DRAGON,
		ROBOT,
		ALIEN,
		SNOWMAN,
		SCARECROW,
		CHILD,
		TOWNSPERSON,
		OLD_PERSON,
		FARMER,
		WIZARD,
		KNIGHT,
		COOK,
		ANGLER,
		UMBRELLA_PERSON,
		ASTRONAUT,
		SITE_WORKER,
	],
};
