import { type IBlockGroup } from "../block/recipe";

import { ARMOR_STAND } from "./castle/armorStand";
import { BATTLEMENTS } from "./castle/battlements";
import { BONE_PILE } from "./castle/bonePile";
import { BONE_SKULL } from "./castle/boneSkull";
import { BRAZIER } from "./castle/brazier";
import { CANDLE_STAND } from "./castle/candleStand";
import { CANNON } from "./castle/cannon";
import { CASTLE_BANNER } from "./castle/castleBanner";
import { CASTLE_GATE } from "./castle/castleGate";
import { CASTLE_TURRET } from "./castle/castleTurret";
import { CATAPULT } from "./castle/catapult";
import { CAULDRON } from "./castle/cauldron";
import { CHEST_OPEN } from "./castle/chestOpen";
import { CHEST_SHUT } from "./castle/chestShut";
import { COBWEB } from "./castle/cobweb";
import { COFFIN } from "./castle/coffin";
import { DRAWBRIDGE } from "./castle/drawbridge";
import { DUNGEON_BARS } from "./castle/dungeonBars";
import { DUNGEON_DOOR } from "./castle/dungeonDoor";
import { DUNGEON_STAIRS } from "./castle/dungeonStairs";
import { FLOOR_SPIKES } from "./castle/floorSpikes";
import { GARGOYLE } from "./castle/gargoyle";
import { GOLD_PILE } from "./castle/goldPile";
import { HANGING_CAGE } from "./castle/hangingCage";
import { HANGING_CHAINS } from "./castle/hangingChains";
import { KNIGHT_STATUE } from "./castle/knightStatue";
import { MAGIC_PORTAL } from "./castle/magicPortal";
import { OLD_BOOKCASE } from "./castle/oldBookcase";
import { PRESSURE_PLATE } from "./castle/pressurePlate";
import { RUNE_STONE } from "./castle/runeStone";
import { SARCOPHAGUS } from "./castle/sarcophagus";
import { SPELLBOOK_ROW } from "./castle/spellbookRow";
import { STAINED_WINDOW } from "./castle/stainedWindow";
import { STONE_ALTAR } from "./castle/stoneAltar";
import { SWINGING_BLADE } from "./castle/swingingBlade";
import { THRONE } from "./castle/throne";
import { TOMBSTONE } from "./castle/tombstone";
import { TOMBSTONE_CROSS } from "./castle/tombstoneCross";
import { TRAPDOOR } from "./castle/trapdoor";
import { WALL_LEVER } from "./castle/wallLever";
import { WALL_TORCH } from "./castle/wallTorch";
import { WEAPON_RACK } from "./castle/weaponRack";

export const CASTLE: IBlockGroup = {
	id: "castle",
	name: "Castle and dungeon",
	blocks: [
		CASTLE_GATE,
		BATTLEMENTS,
		CASTLE_TURRET,
		DRAWBRIDGE,
		CASTLE_BANNER,
		WALL_TORCH,
		BRAZIER,
		DUNGEON_DOOR,
		DUNGEON_BARS,
		HANGING_CHAINS,
		HANGING_CAGE,
		FLOOR_SPIKES,
		WALL_LEVER,
		PRESSURE_PLATE,
		CHEST_SHUT,
		CHEST_OPEN,
		GOLD_PILE,
		THRONE,
		KNIGHT_STATUE,
		GARGOYLE,
		STONE_ALTAR,
		SARCOPHAGUS,
		TOMBSTONE,
		TOMBSTONE_CROSS,
		COFFIN,
		COBWEB,
		BONE_SKULL,
		BONE_PILE,
		CAULDRON,
		OLD_BOOKCASE,
		SPELLBOOK_ROW,
		RUNE_STONE,
		MAGIC_PORTAL,
		CANNON,
		CATAPULT,
		WEAPON_RACK,
		ARMOR_STAND,
		TRAPDOOR,
		DUNGEON_STAIRS,
		STAINED_WINDOW,
		CANDLE_STAND,
		SWINGING_BLADE,
	],
};
