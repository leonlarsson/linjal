import { type IBlockGroup } from "../block/recipe";

import { ANVIL } from "./things/anvil";
import { ARROW } from "./things/arrow";
import { AXE } from "./things/axe";
import { BACKPACK } from "./things/backpack";
import { BALLOON } from "./things/balloon";
import { BARREL } from "./things/barrel";
import { BASKET } from "./things/basket";
import { BEACH_BALL } from "./things/beachBall";
import { BELL } from "./things/bell";
import { BOMB } from "./things/bomb";
import { BOW } from "./things/bow";
import { BUCKET } from "./things/bucket";
import { CAMERA } from "./things/camera";
import { COIN } from "./things/coin";
import { COINS } from "./things/coins";
import { COMPASS } from "./things/compass";
import { CRATE } from "./things/crate";
import { DAGGER } from "./things/dagger";
import { DIAMOND } from "./things/diamond";
import { DICE } from "./things/dice";
import { DYNAMITE } from "./things/dynamite";
import { ELIXIR } from "./things/elixir";
import { EMERALD } from "./things/emerald";
import { EMPTY_HEART } from "./things/emptyHeart";
import { FISHING_ROD } from "./things/fishingRod";
import { GEM_CLUSTER } from "./things/gemCluster";
import { GIFT } from "./things/gift";
import { GOLD_CROWN } from "./things/goldCrown";
import { GOLD_RING } from "./things/goldRing";
import { GOLD_STAR } from "./things/goldStar";
import { HALF_HEART } from "./things/halfHeart";
import { HAMMER } from "./things/hammer";
import { HEALING_POTION } from "./things/healingPotion";
import { HEART } from "./things/heart";
import { HELMET } from "./things/helmet";
import { HOURGLASS } from "./things/hourglass";
import { KEY } from "./things/key";
import { LANTERN } from "./things/lantern";
import { LETTER } from "./things/letter";
import { MAGNET } from "./things/magnet";
import { MAGNIFYING_GLASS } from "./things/magnifyingGlass";
import { MANA_POTION } from "./things/manaPotion";
import { MAP } from "./things/map";
import { MEGAPHONE } from "./things/megaphone";
import { MONEY_BAG } from "./things/moneyBag";
import { OPEN_BOOK } from "./things/openBook";
import { PAINT_PALETTE } from "./things/paintPalette";
import { PENCIL } from "./things/pencil";
import { PENNANT } from "./things/pennant";
import { PICKAXE } from "./things/pickaxe";
import { PLAYING_CARD } from "./things/playingCard";
import { POISON } from "./things/poison";
import { QUILL } from "./things/quill";
import { RUBY } from "./things/ruby";
import { SACK } from "./things/sack";
import { SAPPHIRE } from "./things/sapphire";
import { SCISSORS } from "./things/scissors";
import { SCROLL } from "./things/scroll";
import { SHIELD } from "./things/shield";
import { SHOVEL } from "./things/shovel";
import { SOCCER_BALL } from "./things/soccerBall";
import { SPELLBOOK } from "./things/spellbook";
import { STAFF } from "./things/staff";
import { SWORD } from "./things/sword";
import { TEDDY_BEAR } from "./things/teddyBear";
import { TELESCOPE } from "./things/telescope";
import { TOPAZ } from "./things/topaz";
import { TORCH } from "./things/torch";
import { TROPHY } from "./things/trophy";
import { UMBRELLA } from "./things/umbrella";
import { WAGON_WHEEL } from "./things/wagonWheel";
import { WAND } from "./things/wand";
import { WATERING_CAN } from "./things/wateringCan";

export const THINGS: IBlockGroup = {
	id: "things",
	name: "Things",
	blocks: [
		HEART,
		HALF_HEART,
		EMPTY_HEART,
		COIN,
		COINS,
		DIAMOND,
		RUBY,
		EMERALD,
		SAPPHIRE,
		TOPAZ,
		GOLD_STAR,
		KEY,
		SWORD,
		DAGGER,
		AXE,
		BOW,
		ARROW,
		SHIELD,
		HELMET,
		STAFF,
		WAND,
		HEALING_POTION,
		MANA_POTION,
		POISON,
		ELIXIR,
		SCROLL,
		SPELLBOOK,
		OPEN_BOOK,
		MAP,
		COMPASS,
		LANTERN,
		TORCH,
		BOMB,
		DYNAMITE,
		PICKAXE,
		SHOVEL,
		HAMMER,
		FISHING_ROD,
		MONEY_BAG,
		BACKPACK,
		GOLD_RING,
		GOLD_CROWN,
		LETTER,
		BELL,
		HOURGLASS,
		CAMERA,
		UMBRELLA,
		BEACH_BALL,
		SOCCER_BALL,
		BALLOON,
		GIFT,
		TROPHY,
		DICE,
		PLAYING_CARD,
		PENNANT,
		MAGNET,
		BARREL,
		CRATE,
		SACK,
		BASKET,
		BUCKET,
		WAGON_WHEEL,
		WATERING_CAN,
		MAGNIFYING_GLASS,
		TELESCOPE,
		PAINT_PALETTE,
		PENCIL,
		QUILL,
		SCISSORS,
		TEDDY_BEAR,
		ANVIL,
		MEGAPHONE,
		GEM_CLUSTER,
	],
};
