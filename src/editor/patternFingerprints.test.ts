import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/displayList";
import { isKeyframable, settingsAt } from "#/doc/patternMotion";
import {
	type IOwnNumber,
	ORB_SETTINGS,
	OWN_KEYS,
	ownPatch,
	ownPathIn,
	ownSettingsOf,
	ownValueOf,
} from "#/doc/patternOwnSettings";
import { whyNoRepeat } from "#/doc/patternRepeats";
import {
	DEFAULT_PATTERN,
	PATTERN_KINDS,
	randomPattern,
	type TPatternOptions,
} from "#/doc/patterns";
import {
	HeatSchema,
	NuIndustrialSchema,
	PaintSchema,
	RidgelinesSchema,
	type TEase,
} from "#/doc/schema";

import { PATTERN_EXAMPLES } from "./patternExamples";
import {
	DEFAULT_GRID,
	docOfPicture,
	type IPatternPicture,
	PATTERN_LINK_VERSION,
	patternFromLink,
	patternToLink,
} from "./patternLink";
import type { TPatternSettings } from "./patterns";

/**
 * What every kind draws in every way a link can ask, and what a grid's seed throws, as fingerprints: links are public and
 * other apps make them, so a change that alters any of these alters what links out there show.
 *
 * When one of these fails, the change makes the same settings draw something else. Either undo
 * that, or make it on purpose: raise `PATTERN_LINK_VERSION`, turn an older link's settings into
 * ones that draw what they drew (in `patternFromLink()`, with a test against the old drawing),
 * say so in the commit message, and only then write the new fingerprints here
 * (`FINGERPRINTS=1 pnpm vitest run src/editor/patternFingerprints.test.ts` prints them).
 */
const FINGERPRINTS: Record<string, string> = {
	"triangles seed 1": "a4cc7fdbaa7d5683",
	"triangles seed 4242": "0220396a6b072023",
	"triangles - gradient": "a4cc7fdbaa7d5683",
	"triangles - palette": "112b92a57f4c7b3e",
	"triangles - tiled": "174e26f1ca97e012",
	"triangles - facets": "1bc60b98b6e36fcb",
	"triangles marks mixed": "a4cc7fdbaa7d5683",
	"triangles gradient linear": "2507fe0c74793779",
	"triangles gradient radial": "1c010fced87dd24e",
	"triangles gradient conic": "471849d8e78ae535",
	"triangles gradient spiral": "ea62ae4252cb0630",
	"triangles lines solid": "46ae1fb824c5b4bd",
	"triangles lines dashed": "35b6d65e29e747f6",
	"triangles lines dotted": "7da531bfdebf459a",
	"triangles shares gradient": "d4cd510492030615",
	"triangles shares palette": "00f569533b222caa",
	"triangles shares tiled": "174e26f1ca97e012",
	"triangles shares facets": "1bc60b98b6e36fcb",
	"triangles ends low": "0f415365273665f4",
	"triangles ends high": "2ea42e56e6907b65",
	"shards seed 1": "2f36b3e30902f42d",
	"shards seed 4242": "26b9aa200a438f71",
	"shards - gradient": "2f36b3e30902f42d",
	"shards - palette": "fc529ed961ce8e0f",
	"shards - tiled": "0dfefa429068deee",
	"shards - facets": "7bf721d99cc5f57e",
	"shards marks mixed": "2f36b3e30902f42d",
	"shards gradient linear": "30f74152d844b9ce",
	"shards gradient radial": "d79051485b95e57c",
	"shards gradient conic": "495365c1b731e028",
	"shards gradient spiral": "3d40c8b033897cc3",
	"shards lines solid": "e873056acd698e08",
	"shards lines dashed": "79279541f5bf345a",
	"shards lines dotted": "85e0a0b9e5d8980c",
	"shards shares gradient": "cdda629b5800f6b8",
	"shards shares palette": "7fb6b8a5eccc2d7a",
	"shards shares tiled": "0dfefa429068deee",
	"shards shares facets": "7bf721d99cc5f57e",
	"shards ends low": "f08235b9d5f63403",
	"shards ends high": "3520633a0f81dfd2",
	"splinters seed 1": "15733f98db69b5e4",
	"splinters seed 4242": "0102b56f23557ec1",
	"splinters - gradient": "15733f98db69b5e4",
	"splinters - palette": "33b46c7b80c02f47",
	"splinters - tiled": "b8753544a0190d9e",
	"splinters - facets": "a7e0d9f3088fc6da",
	"splinters marks mixed": "15733f98db69b5e4",
	"splinters gradient linear": "04f561364e839c5d",
	"splinters gradient radial": "d97c59e80a661dd9",
	"splinters gradient conic": "85a16a2616723ec5",
	"splinters gradient spiral": "215c36c4220566ce",
	"splinters lines solid": "f23f1241f9ea77e6",
	"splinters lines dashed": "fa4c0dbc94d32e05",
	"splinters lines dotted": "f9958e5cdf3d2b10",
	"splinters shares gradient": "464bd56c2deb10f9",
	"splinters shares palette": "b83344870606c52a",
	"splinters shares tiled": "b8753544a0190d9e",
	"splinters shares facets": "a7e0d9f3088fc6da",
	"splinters ends low": "fb449178b0f49d20",
	"splinters ends high": "f1af4e834467ba57",
	"cells seed 1": "4933fa370686fbb9",
	"cells seed 4242": "ecd9371076d312a3",
	"cells - gradient": "4933fa370686fbb9",
	"cells - palette": "95ed085f0f41d6cf",
	"cells - tiled": "d56330345aee6ae4",
	"cells - facets": "ab46c8ddb1b494e0",
	"cells marks mixed": "4933fa370686fbb9",
	"cells gradient linear": "a71f7ab7f8cfa5d3",
	"cells gradient radial": "f86613a8ca1a63a8",
	"cells gradient conic": "187fb67bee634045",
	"cells gradient spiral": "9da49df14c549e11",
	"cells lines solid": "23ef63f1018ee41a",
	"cells lines dashed": "40a47d932ce3b6d1",
	"cells lines dotted": "08ab19cdbefc87e0",
	"cells shares gradient": "e741dc18f31f7dbb",
	"cells shares palette": "c42b83eefc0918de",
	"cells shares tiled": "d56330345aee6ae4",
	"cells shares facets": "ab46c8ddb1b494e0",
	"cells ends low": "6620c5686f7a5cb0",
	"cells ends high": "83ae51d178fb1c90",
	"squares seed 1": "5afad9749e477b5f",
	"squares seed 4242": "ba881cd5da2ffe43",
	"squares - gradient": "5afad9749e477b5f",
	"squares - palette": "916486b70955419b",
	"squares - tiled": "1faf49d2ff308615",
	"squares - facets": "c754a0c26da6bb55",
	"squares marks mixed": "5afad9749e477b5f",
	"squares gradient linear": "898e898f1f92c61f",
	"squares gradient radial": "6aaa6f9318345079",
	"squares gradient conic": "f7c6a8a884d08655",
	"squares gradient spiral": "6cc2bf655006ab47",
	"squares lines solid": "6408811d71d6259f",
	"squares lines dashed": "34e800ff7729888d",
	"squares lines dotted": "d40185a9b9655f54",
	"squares shares gradient": "d651d511f96c56a4",
	"squares shares palette": "1c03025a7a8ae0da",
	"squares shares tiled": "1faf49d2ff308615",
	"squares shares facets": "c754a0c26da6bb55",
	"squares ends low": "ccbcbf253fd0ce89",
	"squares ends high": "28ede0a8e30f09aa",
	"hexagons seed 1": "005809ded9df9acd",
	"hexagons seed 4242": "005809ded9df9acd",
	"hexagons - gradient": "005809ded9df9acd",
	"hexagons - palette": "a246f14be7d4d164",
	"hexagons - tiled": "4cc48c407c9fe6b2",
	"hexagons - facets": "f4a95bbfc2217ea7",
	"hexagons marks mixed": "005809ded9df9acd",
	"hexagons gradient linear": "2ea13a03d4e08b65",
	"hexagons gradient radial": "7a9950a01a70c879",
	"hexagons gradient conic": "4ec1e0177765bc5c",
	"hexagons gradient spiral": "a533dfe1d633d96a",
	"hexagons lines solid": "d68f088bb77733e2",
	"hexagons lines dashed": "067fcb13fa380215",
	"hexagons lines dotted": "9ce9f22c1f17acfd",
	"hexagons shares gradient": "81b72b50df8f1f8a",
	"hexagons shares palette": "442c14057c837a08",
	"hexagons shares tiled": "4cc48c407c9fe6b2",
	"hexagons shares facets": "f4a95bbfc2217ea7",
	"hexagons ends low": "005809ded9df9acd",
	"hexagons ends high": "a5721dbdad2ccbfc",
	"cubes seed 1": "63ed49c26d87d31e",
	"cubes seed 4242": "63ed49c26d87d31e",
	"cubes - gradient": "63ed49c26d87d31e",
	"cubes - palette": "2bda68ff0aef425e",
	"cubes - tiled": "6d19df6f8a37b275",
	"cubes - facets": "bd6cc6f4cad8e79c",
	"cubes marks mixed": "63ed49c26d87d31e",
	"cubes gradient linear": "d8e3e5ae260340d3",
	"cubes gradient radial": "0b3304fc1d13c0d7",
	"cubes gradient conic": "544fb656d0d9000c",
	"cubes gradient spiral": "dd5d06379f249adb",
	"cubes lines solid": "a8f761b320d0d23b",
	"cubes lines dashed": "430f875e3b2c3472",
	"cubes lines dotted": "28325a65ac31ceb7",
	"cubes shares gradient": "9e7755bfc6950498",
	"cubes shares palette": "7e54b8048d100c86",
	"cubes shares tiled": "6d19df6f8a37b275",
	"cubes shares facets": "bd6cc6f4cad8e79c",
	"cubes ends low": "63ed49c26d87d31e",
	"cubes ends high": "3204be02e7589cf4",
	"bricks seed 1": "ce4fcef25e4de424",
	"bricks seed 4242": "ce4fcef25e4de424",
	"bricks running gradient": "ce4fcef25e4de424",
	"bricks running palette": "9f723a9a96f920ba",
	"bricks running tiled": "a79e68f9860edfae",
	"bricks running facets": "39a10f6db4dd4f24",
	"bricks stacked gradient": "6947b61f7f1119ec",
	"bricks stacked palette": "8d9f3b00f653d3ab",
	"bricks stacked tiled": "8d79a6e4016f9179",
	"bricks stacked facets": "a8f47b71805e2685",
	"bricks basket gradient": "81fbb4c88fae074a",
	"bricks basket palette": "c56fbb10b4338b39",
	"bricks basket tiled": "f5d9bffd76784acf",
	"bricks basket facets": "8081e5b6c4725c43",
	"bricks marks mixed": "ce4fcef25e4de424",
	"bricks gradient linear": "0b5eb1158b37f4c7",
	"bricks gradient radial": "3b66f66861edeef3",
	"bricks gradient conic": "865a0dd288795060",
	"bricks gradient spiral": "dc9a7ce90855d2fe",
	"bricks lines solid": "f5f003d20ce8e72a",
	"bricks lines dashed": "4e907d1b1c6cced8",
	"bricks lines dotted": "67ba155f1f750a66",
	"bricks shares gradient": "510a7537d1256182",
	"bricks shares palette": "e9350f846e519830",
	"bricks shares tiled": "a79e68f9860edfae",
	"bricks shares facets": "39a10f6db4dd4f24",
	"bricks ends low": "ce4fcef25e4de424",
	"bricks ends high": "82864e8af176b9d4",
	"herringbone seed 1": "ba0e6b861ec9f706",
	"herringbone seed 4242": "ba0e6b861ec9f706",
	"herringbone - gradient": "ba0e6b861ec9f706",
	"herringbone - palette": "bc2d5b2286372f1b",
	"herringbone - tiled": "54a98a7c49e74148",
	"herringbone - facets": "3740d91a64429353",
	"herringbone marks mixed": "ba0e6b861ec9f706",
	"herringbone gradient linear": "bd0ad3c126d4b598",
	"herringbone gradient radial": "1cc12842e3560446",
	"herringbone gradient conic": "a5763ee0495296a7",
	"herringbone gradient spiral": "99a6d11601eaa82d",
	"herringbone lines solid": "d5771f1e2c22fe39",
	"herringbone lines dashed": "a56e612c2279b6ca",
	"herringbone lines dotted": "5fd20233597c1df5",
	"herringbone shares gradient": "23a99f2857ff6e4d",
	"herringbone shares palette": "05cf5c2391ecc6fa",
	"herringbone shares tiled": "54a98a7c49e74148",
	"herringbone shares facets": "3740d91a64429353",
	"herringbone ends low": "ba0e6b861ec9f706",
	"herringbone ends high": "a8ecf177198e95b9",
	"chevrons seed 1": "728247e7ff5aa40c",
	"chevrons seed 4242": "728247e7ff5aa40c",
	"chevrons up gradient": "728247e7ff5aa40c",
	"chevrons up palette": "d829f00b9c23b6ab",
	"chevrons up tiled": "48d857f71a9ecfd8",
	"chevrons up facets": "d955f705afcefd2b",
	"chevrons down gradient": "a8e105ba8e1d19be",
	"chevrons down palette": "d4ea4ef71fc14528",
	"chevrons down tiled": "6146a689d4dcd83d",
	"chevrons down facets": "a4930002107164ba",
	"chevrons classic gradient": "400ef0123c2a1494",
	"chevrons classic palette": "0df41e8d1ef9b7a2",
	"chevrons classic tiled": "59e1e40bba55c126",
	"chevrons classic facets": "2c3a952321ae44f0",
	"chevrons marks mixed": "728247e7ff5aa40c",
	"chevrons gradient linear": "e0497161f34310b8",
	"chevrons gradient radial": "3b320d79c34a7010",
	"chevrons gradient conic": "7bdac8f84bec37b6",
	"chevrons gradient spiral": "90cd5d692c359958",
	"chevrons lines solid": "7e55b2598a2c0d85",
	"chevrons lines dashed": "f4606ce869b030c8",
	"chevrons lines dotted": "6ed5c7f6359d4555",
	"chevrons shares gradient": "cedc00f4dffa7108",
	"chevrons shares palette": "07562fdf5b7f3183",
	"chevrons shares tiled": "182a6ed1ead39c0c",
	"chevrons shares facets": "78135671e50735ed",
	"chevrons ends low": "889f0d22dad20c39",
	"chevrons ends high": "a379549179b9cec5",
	"quilt seed 1": "3e914977d62a4a29",
	"quilt seed 4242": "8bea0e38ecbab622",
	"quilt - gradient": "3e914977d62a4a29",
	"quilt - palette": "2db1fe9f70403c5f",
	"quilt - tiled": "96e063ab7cdcb66f",
	"quilt - facets": "a17d4459ecfe42f8",
	"quilt marks mixed": "3e914977d62a4a29",
	"quilt gradient linear": "5bbedd3a55b4154e",
	"quilt gradient radial": "98c1e6cd53a322f4",
	"quilt gradient conic": "6723a1edbd60a4d0",
	"quilt gradient spiral": "3bf660a88d1f5f3b",
	"quilt lines solid": "ca53486c67d5a9f4",
	"quilt lines dashed": "10695c7c33bdae57",
	"quilt lines dotted": "7791e539e198fc7f",
	"quilt shares gradient": "f5297ef8664c56c7",
	"quilt shares palette": "67af6275809c8ba8",
	"quilt shares tiled": "96e063ab7cdcb66f",
	"quilt shares facets": "a17d4459ecfe42f8",
	"quilt ends low": "454f60e9f3fb81dc",
	"quilt ends high": "87df2f04ebaceeef",
	"penrose seed 1": "1437844b821a9843",
	"penrose seed 4242": "1437844b821a9843",
	"penrose - gradient": "1437844b821a9843",
	"penrose - palette": "887f13f19fc99d18",
	"penrose - tiled": "4bc811ca6a661ace",
	"penrose - facets": "1cb8a44abb802315",
	"penrose marks mixed": "1437844b821a9843",
	"penrose gradient linear": "d7e6c2e1629ba92b",
	"penrose gradient radial": "908a2e019d9d136a",
	"penrose gradient conic": "dd6ada6b4d353bc5",
	"penrose gradient spiral": "a584ead2b9e1792d",
	"penrose lines solid": "b79bfe7f3d511b4c",
	"penrose lines dashed": "41208c4cee3a9fd3",
	"penrose lines dotted": "f9f46547e3adb3f4",
	"penrose shares gradient": "c8308acbbbda8dc1",
	"penrose shares palette": "b63896fe8eab2f4d",
	"penrose shares tiled": "4bc811ca6a661ace",
	"penrose shares facets": "1cb8a44abb802315",
	"penrose ends low": "eaea577c88ca66b7",
	"penrose ends high": "7c5f0968c23b5e9f",
	"stripes seed 1": "4b8ced7c45a54aaa",
	"stripes seed 4242": "98fa1d1ad475eed6",
	"stripes - gradient": "4b8ced7c45a54aaa",
	"stripes - palette": "38a109793c482f0a",
	"stripes - tiled": "f2959dc034550565",
	"stripes - facets": "4192127c0d92d50f",
	"stripes marks mixed": "4b8ced7c45a54aaa",
	"stripes gradient linear": "648a96c8d912e910",
	"stripes gradient radial": "000ab11845fa92bc",
	"stripes gradient conic": "239e252b06d75756",
	"stripes gradient spiral": "cad37d0dc3e0d55c",
	"stripes lines solid": "da6d2487f7c88007",
	"stripes lines dashed": "c482a8f3d24f5f6e",
	"stripes lines dotted": "4aa279fcad4b7d19",
	"stripes shares gradient": "45ab43bef6ccfa13",
	"stripes shares palette": "63437a1da8bcddcf",
	"stripes shares tiled": "d7dc32cbc8ea5dc8",
	"stripes shares facets": "63ab743008762d88",
	"stripes ends low": "c2e5e770728f32cf",
	"stripes ends high": "9c7ce000f93c752e",
	"rays seed 1": "6758dd8a57cce504",
	"rays seed 4242": "5017cfc2f04ab822",
	"rays - gradient": "6758dd8a57cce504",
	"rays - palette": "3a19be752a3489ae",
	"rays - tiled": "b82b436f070d53af",
	"rays - facets": "3b6918fabf4d0d24",
	"rays marks mixed": "6758dd8a57cce504",
	"rays gradient linear": "2874ff2b1c906a32",
	"rays gradient radial": "c8495895e29f8413",
	"rays gradient conic": "8fd1fd72a82b66e9",
	"rays gradient spiral": "d177dc3b11685faa",
	"rays lines solid": "b0875ad6c7dc70a8",
	"rays lines dashed": "67ff4e44b517f20d",
	"rays lines dotted": "00801f2bb029576a",
	"rays shares gradient": "9bd69bf7407d31aa",
	"rays shares palette": "6d9d456ffa0d4119",
	"rays shares tiled": "29841bc9459aea19",
	"rays shares facets": "ff776e9c6f127c8f",
	"rays ends low": "6240c5ef9d6ccb4a",
	"rays ends high": "028f5777a2423ce8",
	"waves seed 1": "49f7e89ff1152f2b",
	"waves seed 4242": "caaf1839d98d0096",
	"waves bands gradient": "49f7e89ff1152f2b",
	"waves lines gradient": "298f3196a2d6ccbc",
	"waves marks mixed": "49f7e89ff1152f2b",
	"waves gradient linear": "49f7e89ff1152f2b",
	"waves gradient radial": "49f7e89ff1152f2b",
	"waves gradient conic": "49f7e89ff1152f2b",
	"waves gradient spiral": "49f7e89ff1152f2b",
	"waves lines solid": "6d16c782db0acb80",
	"waves lines dashed": "7f4500c910d04215",
	"waves lines dotted": "5f9a85010c938cae",
	"waves shares gradient": "49f7e89ff1152f2b",
	"waves ends low": "ce7da5590e8e8973",
	"waves ends high": "9fd9d5b58369aa61",
	"peaks seed 1": "526009501368c3c6",
	"peaks seed 4242": "0ed3a974957960bf",
	"peaks bands gradient": "526009501368c3c6",
	"peaks lines gradient": "24e4f84a7cc4b36b",
	"peaks marks mixed": "526009501368c3c6",
	"peaks gradient linear": "526009501368c3c6",
	"peaks gradient radial": "526009501368c3c6",
	"peaks gradient conic": "526009501368c3c6",
	"peaks gradient spiral": "526009501368c3c6",
	"peaks lines solid": "2d25b866442e6078",
	"peaks lines dashed": "885e511fd0ae518f",
	"peaks lines dotted": "e071c712623bf480",
	"peaks shares gradient": "526009501368c3c6",
	"peaks ends low": "a568624c30b8ceb0",
	"peaks ends high": "2c5c7ae2a27670dc",
	"steps seed 1": "fb4bc06149b68f00",
	"steps seed 4242": "4ee7171ac99ea1e0",
	"steps bands gradient": "fb4bc06149b68f00",
	"steps lines gradient": "a04cfd78908a5d90",
	"steps marks mixed": "fb4bc06149b68f00",
	"steps gradient linear": "fb4bc06149b68f00",
	"steps gradient radial": "fb4bc06149b68f00",
	"steps gradient conic": "fb4bc06149b68f00",
	"steps gradient spiral": "fb4bc06149b68f00",
	"steps lines solid": "c293629e27e6ca0b",
	"steps lines dashed": "2736c0d01ad4e888",
	"steps lines dotted": "c3a3990156251767",
	"steps shares gradient": "fb4bc06149b68f00",
	"steps ends low": "5859222fccd51ba1",
	"steps ends high": "4dd0f9234f8e41b8",
	"rings seed 1": "fca409809158e407",
	"rings seed 4242": "71c12ef31195856a",
	"rings - gradient": "fca409809158e407",
	"rings marks circle": "fca409809158e407",
	"rings marks square": "e1d30dc49fcf390c",
	"rings marks diamond": "586afa3cacd7e08d",
	"rings marks hexagon": "53ca2f779f73dba9",
	"rings marks star": "c0d05c3164755f7f",
	"rings gradient linear": "fca409809158e407",
	"rings gradient radial": "fca409809158e407",
	"rings gradient conic": "fca409809158e407",
	"rings gradient spiral": "fca409809158e407",
	"rings lines solid": "71b8a1efe0036397",
	"rings lines dashed": "0f0073cca2e95ec5",
	"rings lines dotted": "b2d4df4a85b6a3ad",
	"rings shares gradient": "fca409809158e407",
	"rings ends low": "9391de215c06f188",
	"rings ends high": "370ec638b5ce70b0",
	"plaid seed 1": "335c9e9be79f32f9",
	"plaid seed 4242": "335c9e9be79f32f9",
	"plaid gingham gradient": "335c9e9be79f32f9",
	"plaid tartan gradient": "d5f6b63a427c22d6",
	"plaid marks mixed": "335c9e9be79f32f9",
	"plaid gradient linear": "335c9e9be79f32f9",
	"plaid gradient radial": "335c9e9be79f32f9",
	"plaid gradient conic": "335c9e9be79f32f9",
	"plaid gradient spiral": "335c9e9be79f32f9",
	"plaid lines solid": "fc257147ef47fec7",
	"plaid lines dashed": "fd88dfdfa102e374",
	"plaid lines dotted": "d46b1f0943a23df2",
	"plaid shares gradient": "335c9e9be79f32f9",
	"plaid ends low": "335c9e9be79f32f9",
	"plaid ends high": "eef7cbfe69eaea48",
	"scales seed 1": "05aeff88db45c580",
	"scales seed 4242": "05aeff88db45c580",
	"scales rings gradient": "05aeff88db45c580",
	"scales flat gradient": "f855cabff348b176",
	"scales marks mixed": "05aeff88db45c580",
	"scales gradient linear": "05aeff88db45c580",
	"scales gradient radial": "05aeff88db45c580",
	"scales gradient conic": "05aeff88db45c580",
	"scales gradient spiral": "05aeff88db45c580",
	"scales lines solid": "e12723d5868a9f3e",
	"scales lines dashed": "f51b19076b9d5218",
	"scales lines dotted": "f4e22a3a69bef6d5",
	"scales shares gradient": "05aeff88db45c580",
	"scales ends low": "7879443147e6fedb",
	"scales ends high": "e536e95368b18304",
	"arches seed 1": "b5754e48ab419e01",
	"arches seed 4242": "8495a49d0b58c4e8",
	"arches corners gradient": "b5754e48ab419e01",
	"arches rainbows gradient": "9416c94611ca67d9",
	"arches rings gradient": "207c97a2c369916d",
	"arches marks mixed": "b5754e48ab419e01",
	"arches gradient linear": "b5754e48ab419e01",
	"arches gradient radial": "b5754e48ab419e01",
	"arches gradient conic": "b5754e48ab419e01",
	"arches gradient spiral": "b5754e48ab419e01",
	"arches lines solid": "296984c4c4407116",
	"arches lines dashed": "b48c77d512b9f996",
	"arches lines dotted": "6c45aac2a10da499",
	"arches shares gradient": "b5754e48ab419e01",
	"arches ends low": "30fd6c9f4baade92",
	"arches ends high": "02603f7d5219e2a1",
	"wash seed 1": "86e3bcb0e87b3973",
	"wash seed 4242": "d86bc5b8a38481c6",
	"wash - gradient": "86e3bcb0e87b3973",
	"wash marks mixed": "86e3bcb0e87b3973",
	"wash gradient linear": "86e3bcb0e87b3973",
	"wash gradient radial": "86e3bcb0e87b3973",
	"wash gradient conic": "86e3bcb0e87b3973",
	"wash gradient spiral": "86e3bcb0e87b3973",
	"wash lines solid": "86e3bcb0e87b3973",
	"wash lines dashed": "86e3bcb0e87b3973",
	"wash lines dotted": "86e3bcb0e87b3973",
	"wash shares gradient": "86e3bcb0e87b3973",
	"wash ends low": "7f195a6a7f64e91e",
	"wash ends high": "8360649a4637e3a2",
	"bubbles seed 1": "ecdd8006398e15b3",
	"bubbles seed 4242": "5b38173cc20e3676",
	"bubbles - gradient": "ecdd8006398e15b3",
	"bubbles marks circle": "ecdd8006398e15b3",
	"bubbles marks square": "6027b4ba49f56890",
	"bubbles marks diamond": "cc413e8c18a9e379",
	"bubbles marks triangle": "ea50a87a70bd9f2c",
	"bubbles marks hexagon": "433e544e43e3043f",
	"bubbles marks star": "4b2c13148a70efc8",
	"bubbles gradient linear": "ecdd8006398e15b3",
	"bubbles gradient radial": "ecdd8006398e15b3",
	"bubbles gradient conic": "ecdd8006398e15b3",
	"bubbles gradient spiral": "ecdd8006398e15b3",
	"bubbles lines solid": "c3e2b348777b5ff1",
	"bubbles lines dashed": "599b21b5d51184ca",
	"bubbles lines dotted": "4919d9791eeb8e4c",
	"bubbles shares gradient": "ecdd8006398e15b3",
	"bubbles ends low": "f02c3224e9ad296c",
	"bubbles ends high": "fd286a97758d2a9a",
	"dots seed 1": "b0026112bdb649cb",
	"dots seed 4242": "ccb6d512ae6ff773",
	"dots - gradient": "b0026112bdb649cb",
	"dots marks circle": "b0026112bdb649cb",
	"dots marks square": "658bb0291104ed44",
	"dots marks diamond": "c8e1f30a79e01946",
	"dots marks hexagon": "606a5e46d290af60",
	"dots marks star": "0638014e71d8686e",
	"dots marks cross": "a0b8bfe63b5bf7ea",
	"dots gradient linear": "8e95d80e9d219fbf",
	"dots gradient radial": "8e95d80e9d219fbf",
	"dots gradient conic": "8e95d80e9d219fbf",
	"dots gradient spiral": "8e95d80e9d219fbf",
	"dots lines solid": "2e3074228e227a4b",
	"dots lines dashed": "40e987dc4342ec8a",
	"dots lines dotted": "e6859f0e1e69488f",
	"dots shares gradient": "b0026112bdb649cb",
	"dots ends low": "4aee2a0a688defb4",
	"dots ends high": "51cb8bbe33aa0312",
	"blobs seed 1": "7f13770f2e10af92",
	"blobs seed 4242": "5385ac542d366b8c",
	"blobs - gradient": "7f13770f2e10af92",
	"blobs marks mixed": "7f13770f2e10af92",
	"blobs gradient linear": "7f13770f2e10af92",
	"blobs gradient radial": "7f13770f2e10af92",
	"blobs gradient conic": "7f13770f2e10af92",
	"blobs gradient spiral": "7f13770f2e10af92",
	"blobs lines solid": "09cc5296a2e4db5c",
	"blobs lines dashed": "fe24e2f1bc575197",
	"blobs lines dotted": "71925e1122cdd9ec",
	"blobs shares gradient": "7f13770f2e10af92",
	"blobs ends low": "04eb73ab76762b28",
	"blobs ends high": "fe0f5f8a3947fb97",
	"confetti seed 1": "43cf13b2cddca02b",
	"confetti seed 4242": "4ccde88de1c14e41",
	"confetti - gradient": "43cf13b2cddca02b",
	"confetti marks mixed": "43cf13b2cddca02b",
	"confetti marks strip": "b35dd32dc7cd5411",
	"confetti marks circle": "1cd81eb1c283a743",
	"confetti marks square": "e3bfaaa23bdc5c9c",
	"confetti marks triangle": "ef85b5babb933b9c",
	"confetti marks star": "9a630400e1173b2c",
	"confetti marks cross": "5558acfcdb075dfa",
	"confetti gradient linear": "43cf13b2cddca02b",
	"confetti gradient radial": "43cf13b2cddca02b",
	"confetti gradient conic": "43cf13b2cddca02b",
	"confetti gradient spiral": "43cf13b2cddca02b",
	"confetti lines solid": "68a65889be579117",
	"confetti lines dashed": "c99fbe06b65e20cd",
	"confetti lines dotted": "9f8adcce73ccb0c3",
	"confetti shares gradient": "43cf13b2cddca02b",
	"confetti ends low": "9bc5b2b9eb612b13",
	"confetti ends high": "340eac56ceb26c09",
	"contours seed 1": "0a8d91a85adeb7ae",
	"contours seed 4242": "9c2086c29d730fe9",
	"contours lines gradient": "0a8d91a85adeb7ae",
	"contours bands gradient": "d7f91299ccea0d42",
	"contours map gradient": "7633f7866485df93",
	"contours outlined gradient": "d7f91299ccea0d42",
	"contours marks mixed": "0a8d91a85adeb7ae",
	"contours gradient linear": "0a8d91a85adeb7ae",
	"contours gradient radial": "0a8d91a85adeb7ae",
	"contours gradient conic": "0a8d91a85adeb7ae",
	"contours gradient spiral": "0a8d91a85adeb7ae",
	"contours lines solid": "c3ac891ea122b6db",
	"contours lines dashed": "ee49a393e05cfc4f",
	"contours lines dotted": "1ba8e101d989ba99",
	"contours shares gradient": "0a8d91a85adeb7ae",
	"contours ends low": "627e464db5ffb296",
	"contours ends high": "2c13548f9b9d2f8c",
	"truchet seed 1": "0cb8b56e89983529",
	"truchet seed 4242": "f10168131c4d14ee",
	"truchet arcs gradient": "0cb8b56e89983529",
	"truchet lines gradient": "00115552350a9f4f",
	"truchet triangles gradient": "5797ec48adb6a9f3",
	"truchet marks mixed": "0cb8b56e89983529",
	"truchet gradient linear": "75cb6a88825997d0",
	"truchet gradient radial": "75cb6a88825997d0",
	"truchet gradient conic": "75cb6a88825997d0",
	"truchet gradient spiral": "75cb6a88825997d0",
	"truchet lines solid": "d5b9e0373846a2e5",
	"truchet lines dashed": "17171adb6950938a",
	"truchet lines dotted": "9cacc486587ee72d",
	"truchet shares gradient": "0cb8b56e89983529",
	"truchet ends low": "262880f38e303725",
	"truchet ends high": "0d993d9121baed17",
	"flow seed 1": "fa42505e2b5ad79b",
	"flow seed 4242": "368c807155114b9d",
	"flow even gradient": "fa42505e2b5ad79b",
	"flow tapered gradient": "99b52e8a8360310e",
	"flow marks mixed": "fa42505e2b5ad79b",
	"flow gradient linear": "f150d749c61f3693",
	"flow gradient radial": "f150d749c61f3693",
	"flow gradient conic": "f150d749c61f3693",
	"flow gradient spiral": "f150d749c61f3693",
	"flow lines solid": "4731c8b3d8103aa0",
	"flow lines dashed": "1bfe3baf64e289a5",
	"flow lines dotted": "c3c31eaa18d8713d",
	"flow shares gradient": "fa42505e2b5ad79b",
	"flow ends low": "afe05dafdcf54512",
	"flow ends high": "9872850a053c3000",
	"heatmap seed 1": "61c98b6f7d6b2744",
	"heatmap seed 4242": "a012b31ff62f1209",
	"heatmap trails gradient": "61c98b6f7d6b2744",
	"heatmap arcs gradient": "5be889c2e9e72ea8",
	"heatmap orbits gradient": "ff4319c8c8ab0dc7",
	"heatmap streets gradient": "a722d943e5dfa9bd",
	"heatmap marks circle": "61c98b6f7d6b2744",
	"heatmap marks square": "566e9b55c60d9397",
	"heatmap marks strip": "e26f26b70f238028",
	"heatmap gradient linear": "61c98b6f7d6b2744",
	"heatmap gradient radial": "61c98b6f7d6b2744",
	"heatmap gradient conic": "61c98b6f7d6b2744",
	"heatmap gradient spiral": "61c98b6f7d6b2744",
	"heatmap lines solid": "f6464bcea0754c2d",
	"heatmap lines dashed": "d492ad4439e334be",
	"heatmap lines dotted": "f17fdf9c429365ee",
	"heatmap shares gradient": "61c98b6f7d6b2744",
	"heatmap ends low": "fa8ae92febc0c285",
	"heatmap ends high": "c2887a1bd762acb8",
	"dither seed 1": "1df07a253de3f680",
	"dither seed 4242": "6b447a3265cb94a6",
	"dither clouds gradient": "1df07a253de3f680",
	"dither orbs gradient": "0b9ea0f43246b336",
	"dither balls gradient": "8584f81f424cb3c0",
	"dither ripples gradient": "0dcd53d15f55d6af",
	"dither spiral gradient": "ba9d545f350fbdfb",
	"dither marble gradient": "dc2befc2d2b49bc0",
	"dither ridges gradient": "1721b3e840049046",
	"dither waves gradient": "01d64a73392d7091",
	"dither sweep gradient": "3c4773564cbde53a",
	"dither marks square": "1df07a253de3f680",
	"dither marks circle": "66d4feeb39c1aedc",
	"dither marks diamond": "725e82d8c776e64b",
	"dither marks cross": "1421bd90274ff12b",
	"dither marks ring": "6fdd9ca3c9a502fc",
	"dither gradient linear": "c37d5df1c08b74ea",
	"dither gradient radial": "c37d5df1c08b74ea",
	"dither gradient conic": "c37d5df1c08b74ea",
	"dither gradient spiral": "c37d5df1c08b74ea",
	"dither lines solid": "1df07a253de3f680",
	"dither lines dashed": "1df07a253de3f680",
	"dither lines dotted": "1df07a253de3f680",
	"dither shares gradient": "1df07a253de3f680",
	"dither ends low": "4dfb8c49f32b4e71",
	"dither ends high": "c84eb348eddbdffd",
	"heat.pathCount 280": "c52fe35af46b4e25",
	"heat.bundling 0.7": "2893eb0a34e85ce7",
	"heat.linger 0.7": "3a460528e39f0682",
	"heat.strayShare 0.7": "4244594d606a6cf9",
	"heat.swell 4.2": "064f5c77ffe90f8b",
	"heat.pulseStrength 0.7": "ea391e1f5a0ffeb6",
	"heat.pulseCount 9": "b2452671a87ad030",
	"heat.reach 0.21100000000000002": "ccbd296d25b5c134",
	"heat.exposure 2.8": "2028e99c849d6be9",
	"heat.contrast 2.85": "862c3543447d8ddd",
	"heat.glowStrength 2.1": "45030bc514741c77",
	"heat.glowReach 84": "2eb50f8e5b960b60",
	"heat.grounds.*.style none": "005f9c1a71f24c34",
	"heat.grounds.*.style bands": "51441964dbea94ee",
	"heat.grounds.*.style squares": "23511ceeabcd3e32",
	"heat.grounds.*.style hexagons": "4aad2ad1b13be85b",
	"heat.grounds.*.strength 0.7": "a7cd1e2cfae195ac",
	"heat.grounds.*.steps 17": "b1b60bfe974e5970",
	"heat.grounds.*.cellSize 141": "6681b23c2a87757c",
	"heat.grounds.*.cellGap 0.63": "025a46e8f5feceb9",
	"heat.specks.*.count 2800": "810d717668806e4a",
	"heat.specks.*.size 28": "3b437b97b1a46923",
	"heat.specks.*.variation 0.7": "df7485060d3b3dfc",
	"heat.specks.*.spread 0.7": "ae9e113444fe5428",
	"heat.specks.*.twinkle 0.7": "1cdb12cea38658f0",
	"dither.method bayer2": "7a311256114fa505",
	"dither.method bayer4": "f249e05593e2ded0",
	"dither.method bayer8": "98247fa88715d1ef",
	"dither.method dots": "fa2165f874d6af9a",
	"dither.method lines": "8be66d8c5dd12994",
	"dither.method crosshatch": "066a0e48e7ecff87",
	"dither.method noise": "de8c9a19e674c7ad",
	"dither.method smooth": "c79b6263899958b5",
	"dither.method crisp": "9fe128583095c36b",
	"dither.strength 0.7": "2dfd29a22a68ab3f",
	"dither.shrink 0.7": "e890beb95b786d4a",
	"dither.glitch 0.7": "0c8851159e5f54d3",
	"dither.scale 3.55": "71aacfc99bb1f784",
	"dither.brightness 0.4": "250e58b4bf78cb49",
	"dither.contrast 3.5": "5da382860f9ec36e",
	"dither.warp 0.7": "f717dd2f0746ee57",
	"dither.edgeFade 0.7": "0df95ade25c00659",
	"dither.inverts true": "4eeb84b0c0268e35",
	"dither.glowStrength 2.1": "2d582d8ae094084c",
	"dither.glowReach 84": "16d97ff366f86a4a",
	"heatmap trails placed of 2": "93233c923da73c33",
	"heatmap trails placed of 5": "3cb1eda6506508a7",
	"heatmap arcs placed of 2": "3048ba4eef85e5fa",
	"heatmap arcs placed of 5": "5bea41b5bcb8dc0a",
	"heatmap orbits placed of 2": "d4d3847f1c59f85c",
	"heatmap orbits placed of 5": "ad2c3ae9cb994d4a",
	"heatmap streets placed of 2": "d5c2e01820b33315",
	"heatmap streets placed of 5": "7cca40b911f5879f",
	"heatmap connection straight": "105ca7d5831586f3",
	"heatmap connection curved": "2bc77f20c37d621f",
	"heatmap connection wavy": "5756636c8752b571",
	"heatmap connection wandering": "d708cbfa8a57bcc6",
	"grid seed 1": "da7cc8f1c2bfc442",
	"grid seed 7": "b3e029a50b91d699",
	"grid seed 99": "c4cba46704293dc7",
	"random seed 3": "48d40c917b9048c3",
	"random seed 1234": "6e5938aba2d66835",
	"random seed 777": "60e4f835a093a39a",
	"random seed 31337": "d33d0dae72f769a1",
	"nuIndustrial seed 1": "790e67483c8183db",
	"nuIndustrial seed 4242": "25eee526202d287b",
	"nuIndustrial sheet gradient": "790e67483c8183db",
	"nuIndustrial poster gradient": "d6b793cc69dada7e",
	"nuIndustrial panels gradient": "19ee28dbc4348192",
	"nuIndustrial icons gradient": "4e5d79e68e1d7e1e",
	"nuIndustrial tape gradient": "85fc5928418c00e1",
	"nuIndustrial marks mixed": "790e67483c8183db",
	"nuIndustrial gradient linear": "790e67483c8183db",
	"nuIndustrial gradient radial": "790e67483c8183db",
	"nuIndustrial gradient conic": "790e67483c8183db",
	"nuIndustrial gradient spiral": "790e67483c8183db",
	"nuIndustrial lines solid": "cf6faf14cbff9c0b",
	"nuIndustrial lines dashed": "bd1252f7d0ab4edb",
	"nuIndustrial lines dotted": "0bc2d8269e28ae9f",
	"nuIndustrial shares gradient": "790e67483c8183db",
	"nuIndustrial ends low": "a77964cc632701fa",
	"nuIndustrial ends high": "1fb8ccea2458414f",
	"nuIndustrial.fullness 0.7": "589efd9a96573274",
	"nuIndustrial.markKinds 9": "30317ee23c614cc9",
	"nuIndustrial.accentShare 0.7": "1f7289b4a6dd1bcb",
	"nuIndustrial.composition auto": "deeef94bdb3f515f",
	"nuIndustrial.composition corner": "553f4cc70cf5b673",
	"nuIndustrial.composition band": "467a1663d92ff30f",
	"nuIndustrial.composition crop": "6359c65ef367c748",
	"nuIndustrial.composition split": "deeef94bdb3f515f",
	"nuIndustrial.composition row": "b2b573b60ec3b091",
	"nuIndustrial.composition block": "d51365d1f9c35903",
	"nuIndustrial.composition middle": "4a530888156e5ef9",
	"nuIndustrial.composition stripe": "b12ac10caf7a797c",
	"nuIndustrial.finePrint 0.7": "f054b047ff891da8",
	"nuIndustrial.cornerStyle square": "a777dbfc8f5dc8bb",
	"nuIndustrial.cornerStyle cut": "05c4ea95959ab152",
	"nuIndustrial.cornerStyle round": "1a8047339a03c5e4",
	"nuIndustrial.cornerSize 0.35": "f8c06d3aa6011ee5",
	"nuIndustrial.iconShare 0.7": "81a7a7aca1f4ae8e",
	"nuIndustrial.codeShare 0.7": "656ea8980b1216db",
	"nuIndustrial.gaugeShare 0.7": "f0145cbb34bb8c19",
	"nuIndustrial.textureShare 0.7": "eacf0dbdff7dcc6b",
	"nuIndustrial.letteringShare 0.7": "a4eaca3b0aa67d5f",
	"nuIndustrial.iconSet all": "05c4ea95959ab152",
	"nuIndustrial.iconSet parts": "4f40f5b321375d81",
	"nuIndustrial.iconSet marks": "6eff212ee03d2031",
	"nuIndustrial.iconSet signs": "3d63830e9f58aeec",
	"nuIndustrial.iconStyle mixed": "a2496f66303f50a8",
	"nuIndustrial.iconStyle solid": "05c4ea95959ab152",
	"nuIndustrial.iconStyle plate": "7014e0b9f487e1fe",
	"nuIndustrial.iconStyle outline": "1b40ff128c8d1286",
	"nuIndustrial.heroes.*.subject none": "024806bea1025e67",
	"nuIndustrial.heroes.*.subject icon": "406aba6df66e5a2c",
	"nuIndustrial.heroes.*.subject number": "7511f04eaf342e7d",
	"nuIndustrial.heroes.*.subject dial": "469f9bec750b0685",
	"nuIndustrial.heroes.*.subject ribs": "4871011feedfe067",
	"nuIndustrial.heroes.*.subject burst": "78b6e81bee29e8b8",
	"nuIndustrial.heroes.*.take 700": "60b28eba74515e0a",
	"nuIndustrial.heroes.*.size 1.43": "ba62977aa363f548",
	"nuIndustrial.heroes.*.x 0.7": "3aec3413d4eb219d",
	"nuIndustrial.heroes.*.y 0.7": "f99073eec8f2a687",
	"nuIndustrial.heroes.*.turn 144": "20455cc6d54368b5",
	"nuIndustrial.heroes.*.grooveDepth 0.7": "509333bc2a9014cb",
	"nuIndustrial.heroes.*.hasCallouts true": "4871011feedfe067",
	"nuIndustrial.grids.*.style none": "2101f0e980b3c3ec",
	"nuIndustrial.grids.*.style crosses": "05c4ea95959ab152",
	"nuIndustrial.grids.*.style squares": "26642fbb299611a5",
	"nuIndustrial.grids.*.style corners": "73ccefd8d624c1ee",
	"nuIndustrial.grids.*.style lines": "80d2ea4ba4ccb773",
	"nuIndustrial.grids.*.step 9": "a332e7c72fd8d0e2",
	"nuIndustrial.grids.*.size 0.7": "60ff9e70da6d03ec",
	"nuIndustrial.grids.*.strength 0.7": "cda38aea28237224",
	"nuIndustrial sheet full 2": "4fc9927f3338f147",
	"nuIndustrial sheet full 77": "8f46b27cdaa52a58",
	"nuIndustrial poster full 2": "f9afaf010c8bb2bc",
	"nuIndustrial poster full 77": "df88aaee86b1fc27",
	"nuIndustrial panels full 2": "32504cfe4aef9976",
	"nuIndustrial panels full 77": "5b41191f3c5ed836",
	"nuIndustrial icons full 2": "b91a9c627c17dfa3",
	"nuIndustrial icons full 77": "3e8a3f6760d021d5",
	"nuIndustrial tape full 2": "2cefc7c3ddb5d572",
	"nuIndustrial tape full 77": "6733abaee2310e15",
	"nuIndustrial poster corner": "6ff9e8546260a908",
	"nuIndustrial poster band": "bd79705365fd2eed",
	"nuIndustrial poster crop": "f0486e2583797961",
	"nuIndustrial poster split": "7137aca6143a732f",
	"nuIndustrial poster row": "46f0ea9e85a21e7e",
	"nuIndustrial poster block": "b585bd7235497fa5",
	"nuIndustrial poster middle": "6cfb15a68fa83dba",
	"nuIndustrial poster stripe": "489cf2926176f227",
	"ridgelines seed 1": "9428503206746ff4",
	"ridgelines seed 4242": "ef8b93728f7f46ef",
	"ridgelines massif gradient": "9428503206746ff4",
	"ridgelines range gradient": "9b35972cc6a7aa54",
	"ridgelines islands gradient": "25593a9ceaaeef96",
	"ridgelines dunes gradient": "d8e880e6137af6fc",
	"ridgelines crater gradient": "43fe13109b6d7c67",
	"ridgelines valley gradient": "0c930b27b6e50b6d",
	"ridgelines marks mixed": "9428503206746ff4",
	"ridgelines gradient linear": "9428503206746ff4",
	"ridgelines gradient radial": "9428503206746ff4",
	"ridgelines gradient conic": "9428503206746ff4",
	"ridgelines gradient spiral": "9428503206746ff4",
	"ridgelines lines solid": "bfa8e0c5c60f4b77",
	"ridgelines lines dashed": "b9171b742d5feda1",
	"ridgelines lines dotted": "cdb21ebfb40ee491",
	"ridgelines shares gradient": "9428503206746ff4",
	"ridgelines ends low": "b5c16b17d10c529b",
	"ridgelines ends high": "10d7d86b9e138e40",
	"ridgelines.spread 0.7": "4d68223940db0db1",
	"ridgelines.likeness 0.7": "cec0f5f33bb457eb",
	"ridgelines.sharpness 0.7": "3020cc4f92b3885f",
	"ridgelines.winding 0.7": "fc58aa196b161de9",
	"ridgelines.tremble 0.7": "05eed2d9905b82b2",
	"ridgelines.depth 0.7": "c413e9064661f314",
	"ridgelines.horizonCurve 0.7": "c826134a3aaee6a7",
	"ridgelines.roomAbove 0.63": "bf0209ec759fe1c7",
	"ridgelines.roomBelow 0.51": "c3011fe9644d639f",
	"ridgelines.roomBeside 0.31": "b2fd51a148884754",
	"ridgelines.landFill none": "14281541d361d442",
	"ridgelines.landFill flat": "c80f67064f6fc2af",
	"ridgelines.landFill mist": "8af8c1d455890ccc",
	"ridgelines.colorsBy line": "bff4d6e2f430c4fe",
	"ridgelines.colorsBy height": "0491c07435aab5ff",
	"ridgelines.colorsBy peaks": "14281541d361d442",
	"ridgelines.colorsBy one": "120251218cf105b7",
	"ridgelines.peakLine 0.72": "eb042e24d7d3ac3a",
	"ridgelines.haze 0.7": "ab2a92ceedadbfbe",
	"ridgelines.skyLight 0.7": "2da5395593de5bf2",
	"ridgelines.hiddenLines cut": "14281541d361d442",
	"ridgelines.hiddenLines covered": "14281541d361d442",
	"ridgelines.hiddenLines shown": "6c1d164bb93e59da",
	"ridgelines.widthGrowth 4.2": "a628129096fef8b3",
	"ridgelines.crossLineCount 56": "2391f2f46e554167",
	"ridgelines.glowStrength 2.1": "479ffe79adea5794",
	"ridgelines.glowReach 84": "464ad9aff998f30c",
	"ridgelines.lights.*.strength 0.4": "5d121ddf54e2e255",
	"ridgelines.lights.*.tint 0.7": "fa91f50ee05328be",
	"ridgelines.lights.*.tone 0.7": "08127c8139c9689e",
	"ridgelines.orbs style full": "14281541d361d442",
	"ridgelines.orbs style fading": "2c7a2f7af0073319",
	"ridgelines.orbs style ring": "266ade5e00809c0f",
	"ridgelines.orbs style lines": "be089fc061556dfc",
	"ridgelines.orbs size 1.06": "5c538586c7874529",
	"ridgelines.orbs x 0.7": "55d920a19a2a2850",
	"ridgelines.orbs y 0.7": "05b40569e8de09ad",
	"ridgelines.orbs tone 0.7": "e93adb9684ce9fab",
	"ridgelines.orbs halo 0.7": "01f288cd3b7544d8",
	"ridgelines.orbs shine 0.7": "448fd5367e21bc04",
	"ridgelines.orbs slopeLight 0.7": "b46dab80d0eeed09",
	"ridgelines sky, none": "46d63907f4bca7f1",
	"ridgelines sky, a moon on a planet of its color": "b4fc0b44414ae142",
	"ridgelines sky, a moon on a planet of another": "6065254722dd218c",
	"ridgelines sky, each style behind a ring": "09457d0cd482d02b",
	"ridgelines sky, two that light the slopes": "151379afa6a4707a",
	"ridgelines two side lights": "96ee6b3f014bbf17",
};

/** The fingerprints were taken at this version: a new version needs new ones. */
const FINGERPRINTS_VERSION = 5;

/** A document as text with nothing in it that differs from one making to the next. */
const fingerprintOf = (picture: IPatternPicture) => {
	const doc = docOfPicture(picture);
	// Ids are random: each becomes the order it's first met in.
	const ids = new Map<string, string>();
	const collect = (value: unknown) => {
		if (Array.isArray(value)) {
			value.forEach(collect);
		} else if (value && typeof value === "object") {
			for (const [key, inner] of Object.entries(value)) {
				// Nor are the ids in a group's settings (a heat map's hotspots): see below.
				if (key === "pattern") {
					continue;
				}
				if (key === "id" && typeof inner === "string" && !ids.has(inner)) {
					ids.set(inner, `#${ids.size}`);
				}
				collect(inner);
			}
		}
	};
	collect(doc);
	const plain = (text: string) => text.replace(/[\w-]+/g, (word) => ids.get(word) ?? word);
	const text = JSON.stringify(doc, (key, value) => {
		// A group's settings aren't what's drawn: a new setting whose default draws as before
		// shouldn't fail this.
		if (key === "pattern") {
			return undefined;
		}
		if (typeof value === "number") {
			return Math.round(value * 1000) / 1000;
		}
		if (typeof value === "string") {
			return plain(value);
		}
		if (value && typeof value === "object" && !Array.isArray(value)) {
			// A surface's key is its edges' ids sorted, which is another order each time: sorted
			// again once they're plain, and the surfaces in the order of their keys.
			return Object.fromEntries(
				Object.entries(value)
					.map(([k, v]): [string, unknown] => [plain(k).split("+").sort().join("+"), v])
					.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
			);
		}
		return value;
	});
	return createHash("sha256").update(text).digest("hex").slice(0, 16);
};

const COLORINGS = ["gradient", "palette", "tiled", "facets"] as const;
const GRADIENT_SHAPES = ["linear", "radial", "conic", "spiral"] as const;
const LINE_STYLES = ["solid", "dashed", "dotted"] as const;

/** One pattern across a small picture, named by what's set. */
const one = (name: string, patch: Partial<TPatternSettings>): [string, IPatternPicture] => [
	name,
	{
		settings: { ...DEFAULT_PATTERN, ...patch },
		grid: DEFAULT_GRID,
		width: 480,
		height: 360,
	},
];

/** A kind's settings with something for each of its own to work on. */
const withSomeOfAll = (kind: TPatternSettings["kind"]): TPatternSettings => ({
	...DEFAULT_PATTERN,
	kind,
	size: 16,
	heat: {
		...DEFAULT_PATTERN.heat,
		pathCount: 40,
		specks: [{ ...DEFAULT_PATTERN.heat.specks[0], count: 200 }],
		grounds: [{ ...DEFAULT_PATTERN.heat.grounds[0], style: "hexagons" }],
	},
	dither: { ...DEFAULT_PATTERN.dither, glowStrength: 1 },
	...(kind === "nuIndustrial" && {
		size: 70,
		nuIndustrial: {
			...DEFAULT_PATTERN.nuIndustrial,
			fullness: 0.3,
			accentShare: 0.3,
			markKinds: 8,
			cornerStyle: "cut" as const,
			heroes: [{ ...DEFAULT_PATTERN.nuIndustrial.heroes[0], subject: "ribs" as const }],
		},
	}),
	...(kind === "ridgelines" && {
		size: 60,
		count: 14,
		ridgelines: {
			...DEFAULT_PATTERN.ridgelines,
			colorsBy: "peaks" as const,
			crossLineCount: 12,
			winding: 0.3,
			glowStrength: 0.8,
		},
	}),
});

/** Those settings in a style that goes by the setting at a path. */
const withSomeFor = (kind: TPatternSettings["kind"], path: string): TPatternSettings => {
	const settings = withSomeOfAll(kind);
	if (/\.lights\.\*\.(tint|tone)$/.test(path)) {
		// Only a light that's on has a color.
		const [light] = settings.ridgelines.lights;
		const lights = [{ ...light, strength: 0.8, tint: 0.4, tone: 0.2 }];
		return { ...settings, ridgelines: { ...settings.ridgelines, landFill: "flat", lights } };
	}
	if (kind !== "nuIndustrial" || path.includes(".heroes.")) {
		return settings;
	}
	return { ...settings, variant: path === "nuIndustrial.composition" ? "poster" : "panels" };
};

const PLACED = [
	{ id: "p1", x: 0.3, y: 0.4, pull: 0.8 },
	{ id: "p2", x: 0.7, y: 0.6, pull: 0.4 },
];

/** Lines between placed hotspots, one of each route, each with settings of its own. */
const CONNECTIONS = [
	["straight", { fan: 0, pathCount: 1 }],
	["curved", { bend: -0.6, fan: 0.6, isInStep: true, pulseCount: 4 }],
	["wavy", { waveCount: 4.5, pulseSpeed: -2, sway: 0.5 }],
	["wandering", { bend: 0.9, pathCount: 40, pulseStrength: 0.2 }],
].map(([route, more]): [string, TPatternOptions["heat"]] => [
	route as string,
	HeatSchema.parse({
		pathCount: 6,
		specks: [{ id: "s1", count: 60 }],
		points: PLACED,
		connections: [{ id: "c1", pointIds: ["p1", "p2"], route, ...(more as object) }],
	}),
]);

/** A value of a kind's own number setting well away from where it starts. */
const ownFarOf = ({ min, max, step, by = 1 }: Pick<IOwnNumber, "min" | "max" | "step" | "by">) =>
	(min + Math.round(((max - min) * 0.7) / step) * step) / by;

/** Ridgelines with these suns and moons over it, each one that's there from the start but for these. */
const underOrbs = (...orbs: object[]): TPatternSettings => {
	const settings = withSomeOfAll("ridgelines");
	const [first] = settings.ridgelines.orbs;
	return {
		...settings,
		ridgelines: {
			...settings.ridgelines,
			orbs: orbs.map((orb, i) => ({ ...first, id: `o${i + 1}`, ...orb })),
		},
	};
};

/** Skies with several, where what's nearer cuts what's behind it. */
const SKIES: [string, object[]][] = [
	["none", []],
	["a moon on a planet of its color", [{ size: 0.6 }, { size: 0.12, x: 0.55, y: 0.2 }]],
	[
		"a moon on a planet of another",
		[
			{ size: 0.6, tone: 0.2 },
			{ size: 0.12, x: 0.55, y: 0.2 },
		],
	],
	[
		"each style behind a ring",
		[
			{ size: 0.4, x: 0.3 },
			{ size: 0.4, x: 0.45, style: "fading" },
			{ size: 0.4, x: 0.6, style: "lines" },
			{ size: 0.4, x: 0.75, style: "ring" },
			{ size: 0.3, x: 0.52, style: "ring" },
		],
	],
	[
		"two that light the slopes",
		[
			{ x: 0.15, tone: 0.5, slopeLight: 0.8, halo: 0.6 },
			{ x: 0.85, slopeLight: 0.6, shine: 1 },
		],
	],
];

/**
 * Every kind with each of its variants, mark shapes and colorings, each gradient shape, its
 * lines in each style, uneven shares, and its settings at their ends: whatever a link can say.
 */
const PICTURES: [string, IPatternPicture][] = [
	...PATTERN_KINDS.flatMap((kind) => {
		const base = { kind: kind.id, size: kind.picture.size * 2, count: kind.picture.count ?? 4 };
		const variants = kind.variants?.map((variant) => variant.value) ?? [""];
		const marks = kind.markShapes ?? ["mixed" as const];
		const colorings = kind.uses.includes("coloring") ? COLORINGS : (["gradient"] as const);
		const counts = kind.countRange ?? [3, 7];
		return [
			...[1, 4242].map((seed) => one(`${kind.id} seed ${seed}`, { ...base, seed })),
			...variants.flatMap((variant) =>
				colorings.map((coloring) =>
					one(`${kind.id} ${variant || "-"} ${coloring}`, { ...base, variant, coloring }),
				),
			),
			...marks.map((markShape) => one(`${kind.id} marks ${markShape}`, { ...base, markShape })),
			...GRADIENT_SHAPES.map((gradientShape) =>
				one(`${kind.id} gradient ${gradientShape}`, { ...base, gradientShape, angle: 30 }),
			),
			...LINE_STYLES.map((lineStyle) =>
				one(`${kind.id} lines ${lineStyle}`, { ...base, hasLines: true, lineWidth: 2, lineStyle }),
			),
			...colorings.map((coloring) =>
				one(`${kind.id} shares ${coloring}`, { ...base, coloring, colorShares: [3, 0.5, 1, 2] }),
			),
			one(`${kind.id} ends low`, {
				...base,
				stray: 0,
				height: 0.1,
				count: counts[0],
				cellGap: 0,
				twist: -1,
				center: [0.2, 0.7],
			}),
			one(`${kind.id} ends high`, {
				...base,
				stray: 1,
				height: 1,
				count: counts[1],
				cellGap: 0.3,
				twist: 1.5,
				angle: 135,
				shadeStrength: 2,
				colors: ["#101010", "#ff0000", "#00ff00", "#0000ff", "#ffffff", "#888888"],
			}),
		];
	}),
	// Every setting only one kind goes by, each at another value than it starts at.
	...PATTERN_KINDS.flatMap(({ id }) =>
		ownSettingsOf(id).flatMap((setting) => {
			const base = withSomeFor(id, setting.path);
			const values =
				setting.type === "number"
					? [ownFarOf(setting)]
					: setting.type === "choice"
						? setting.options.map((option) => option.value)
						: [true];
			return values.map((value) =>
				one(`${setting.path} ${value}`, { ...base, ...ownPatch(base, setting.path, value) }),
			);
		}),
	),
	// Hotspots placed by hand, among thrown ones and alone.
	...["trails", "arcs", "orbits", "streets"].flatMap((variant) =>
		[2, 5].map((count) =>
			one(`heatmap ${variant} placed of ${count}`, {
				...withSomeOfAll("heatmap"),
				variant,
				count,
				heat: { ...withSomeOfAll("heatmap").heat, points: PLACED },
			}),
		),
	),
	...CONNECTIONS.map(([name, heat]) =>
		one(`heatmap connection ${name}`, { ...withSomeOfAll("heatmap"), heat }),
	),
	...ORB_SETTINGS.flatMap((setting) =>
		(setting.type === "choice"
			? setting.options.map((option) => option.value)
			: setting.type === "number"
				? [ownFarOf(setting)]
				: []
		).map((value) =>
			one(`ridgelines.orbs ${setting.path} ${value}`, underOrbs({ [setting.path]: value })),
		),
	),
	...SKIES.map(([name, orbs]) => one(`ridgelines sky, ${name}`, underOrbs(...orbs))),
	one("ridgelines two side lights", {
		...withSomeOfAll("ridgelines"),
		ridgelines: RidgelinesSchema.parse({
			landFill: "flat",
			lights: [
				{ id: "l1", strength: -0.7 },
				{ id: "l2", strength: 0.5, tint: 1, tone: 0 },
			],
		}),
	}),
	// Each style of Nu Industrial with other sheets, and each way a poster is composed.
	...["sheet", "poster", "panels", "icons", "tape"].flatMap((variant) =>
		[2, 77].map((seed) =>
			one(`nuIndustrial ${variant} full ${seed}`, {
				...withSomeOfAll("nuIndustrial"),
				variant,
				seed,
			}),
		),
	),
	...["corner", "band", "crop", "split", "row", "block", "middle", "stripe"].map((composition) =>
		one(`nuIndustrial poster ${composition}`, {
			...withSomeOfAll("nuIndustrial"),
			variant: "poster",
			nuIndustrial: NuIndustrialSchema.parse({ composition, fullness: 1 }),
		}),
	),
	...[1, 7, 99].map((seed): [string, IPatternPicture] => [
		`grid seed ${seed}`,
		{
			settings: DEFAULT_PATTERN,
			grid: { ...DEFAULT_GRID, enabled: true, seed },
			width: 800,
			height: 600,
		},
	]),
	...[3, 1234, 777, 31337].map((seed): [string, IPatternPicture] => [
		`random seed ${seed}`,
		{ settings: randomPattern(seed), grid: DEFAULT_GRID, width: 640, height: 480 },
	]),
];

/**
 * Links made for version 1, as they drew then (fingerprints taken with that version's code), for
 * what version 2 changed: Contours' Map and Outlines, and Line color on kinds drawn in lines. Each
 * alone and as a grid's own tile. They must draw the same however the generator changes.
 */
const VERSION_1_COLORS = ["#18062a", "#0c33aa", "#49ecec", "#a5f8ba"];
const VERSION_1_BASE = {
	colorShares: [],
	colors: VERSION_1_COLORS,
	size: 60,
	count: 9,
	seed: 5,
	lineWidth: 3,
};
const VERSION_1_LINKS: [string, object, string, string][] = [
	[
		"mapPlain",
		{ ...VERSION_1_BASE, kind: "contours", variant: "map" },
		"f6461f93b5275791",
		"6bc6af11c4cbd67b",
	],
	[
		"mapPlainColor",
		{ ...VERSION_1_BASE, kind: "contours", variant: "map", lineColor: "#ff0000" },
		"f6461f93b5275791",
		"6bc6af11c4cbd67b",
	],
	[
		"mapOutlined",
		{
			...VERSION_1_BASE,
			kind: "contours",
			variant: "map",
			hasLines: true,
			lineColor: "#ff0000",
			lineStyle: "dotted",
		},
		"ab3929202655e612",
		"d9f79c9da9710a73",
	],
	[
		"bandsOutlined",
		{ ...VERSION_1_BASE, kind: "contours", variant: "bands", hasLines: true },
		"d11e5726759de2af",
		"0730ed5ef99b2fc8",
	],
	[
		"bandsOutlinedColor",
		{ ...VERSION_1_BASE, kind: "contours", variant: "bands", hasLines: true, lineColor: "#00ff00" },
		"e63f0c76b85cee57",
		"0a92d999861cc105",
	],
	[
		"bandsPlain",
		{ ...VERSION_1_BASE, kind: "contours", variant: "bands", lineColor: "#00ff00" },
		"66e67ad5161e9edc",
		"d749b9863a983e5f",
	],
	[
		"linesColor",
		{ ...VERSION_1_BASE, kind: "contours", variant: "lines", lineColor: "#ff0000" },
		"a82ea1be5513bf21",
		"bb6072f2efa61a9b",
	],
	[
		"linesDefault",
		{ ...VERSION_1_BASE, kind: "contours", lineColor: "#ff0000" },
		"a82ea1be5513bf21",
		"bb6072f2efa61a9b",
	],
	[
		"truchetColor",
		{ ...VERSION_1_BASE, kind: "truchet", variant: "arcs", lineColor: "#ff0000" },
		"93c1ba2e04560bfa",
		"ad0c631e53eb05f6",
	],
	// Taken again when Halves stopped filling the gaps between its triangles, a fix every link got.
	[
		"truchetHalvesColor",
		{
			...VERSION_1_BASE,
			kind: "truchet",
			variant: "triangles",
			hasLines: true,
			lineColor: "#ff0000",
		},
		"7a2d2040116a78f6",
		"62d75fd7b51d2292",
	],
	[
		"flowColor",
		{ ...VERSION_1_BASE, kind: "flow", variant: "tapered", lineColor: "#ff0000" },
		"cfbf6f6c84899886",
		"ffbc080823f0a9d4",
	],
	[
		"wavesLinesColor",
		{ ...VERSION_1_BASE, kind: "waves", variant: "lines", lineColor: "#ff0000" },
		"7c1d2e018a361d8a",
		"2d3672a8d5e999de",
	],
	[
		"wavesBandsOutlined",
		{ ...VERSION_1_BASE, kind: "waves", variant: "bands", hasLines: true, lineColor: "#ff0000" },
		"62aea92facef6bb5",
		"a9e4b5566f7f3f5b",
	],
	[
		"squaresLines",
		{ ...VERSION_1_BASE, kind: "squares", hasLines: true, lineColor: "#ff0000" },
		"02c0cd9d19245857",
		"f76b253d8eb9b754",
	],
];

/** Grids of version 2 links by their seeds, as they drew then: before Heat map and Dither. */
const VERSION_2_GRIDS: [number, string][] = [
	[1, "66acb78f74877561"],
	[7, "04a33284b496d2a7"],
	[99, "8f19f2e6ccf684d6"],
];

/** Grids of version 3 links, as they drew then: before Nu Industrial. */
const VERSION_3_GRIDS: [number, string][] = [
	[1, "54e289e464b48cd4"],
	[7, "24c4f3485f89b5c4"],
	[99, "9b7b2e042ef78ab5"],
];

/** Grids of version 4 links, as they drew then: before the kinds of version 5. */
const VERSION_4_GRIDS: [number, string][] = [
	[1, "a0076cf7cc9430de"],
	[7, "b3e029a50b91d699"],
	[99, "1934bd6f070845ea"],
	[123, "fd2b471c08365ee5"],
];

/** A version 1 link of a pattern, alone or as the first of a grid's two tiles, as opened now. */
const openedVersion1 = (pattern: object, isTile: boolean) => {
	const held = isTile
		? {
				v: 1,
				pattern: { kind: "squares" },
				grid: { enabled: true, columns: 2, rows: 1, ownTiles: { 0: pattern } },
			}
		: { v: 1, pattern };
	const link = Buffer.from(JSON.stringify({ ...held, width: 400, height: 300 })).toString(
		"base64url",
	);
	const fallback: IPatternPicture = {
		settings: DEFAULT_PATTERN,
		grid: DEFAULT_GRID,
		width: 400,
		height: 300,
	};
	const picture = patternFromLink(link, fallback);
	if (!picture) {
		throw new Error("the link didn't open");
	}
	return picture;
};

/** What moving links draw at a few moments of their loop, by their recipe in `MOVING`. */
const MOVING_FINGERPRINTS: Record<string, string> = {
	"setting size at 0.15": "8aa169bd98dc58d2",
	"setting size at 0.4": "550a344efe858ade",
	"setting size at 0.85": "8aa169bd98dc58d2",
	"setting stray at 0.15": "07157db865d0f9c7",
	"setting stray at 0.4": "95693a820747b6ea",
	"setting stray at 0.85": "07157db865d0f9c7",
	"setting count at 0.15": "609ae6fb409378b4",
	"setting count at 0.4": "ea1afed35aa4701e",
	"setting count at 0.85": "609ae6fb409378b4",
	"setting height at 0.15": "1aa9f06069ab0dcd",
	"setting height at 0.4": "dabb5578cef9fbf7",
	"setting height at 0.85": "1aa9f06069ab0dcd",
	"setting angle at 0.15": "26174af44c9a699b",
	"setting angle at 0.4": "2640265ed1ed92ef",
	"setting angle at 0.85": "26174af44c9a699b",
	"setting twist at 0.15": "2d56225770a91ed0",
	"setting twist at 0.4": "6c417a96dcc242ed",
	"setting twist at 0.85": "2d56225770a91ed0",
	"setting cellGap at 0.15": "ad96ffb3d6a9d0c3",
	"setting cellGap at 0.4": "bf020e4535d31014",
	"setting cellGap at 0.85": "ad96ffb3d6a9d0c3",
	"setting shadeStrength at 0.15": "d24608eaee854ac5",
	"setting shadeStrength at 0.4": "f2085946b73a9c76",
	"setting shadeStrength at 0.85": "d24608eaee854ac5",
	"setting center at 0.15": "eecc029ebc4a14e3",
	"setting center at 0.4": "4edf0f33ab72f160",
	"setting center at 0.85": "eecc029ebc4a14e3",
	"setting margin at 0.15": "91e807d1ecda612a",
	"setting margin at 0.4": "952c91a7a53c0fd2",
	"setting margin at 0.85": "91e807d1ecda612a",
	"setting marginPaint at 0.15": "618195b73b4eaa02",
	"setting marginPaint at 0.4": "a469b558394d001d",
	"setting marginPaint at 0.85": "618195b73b4eaa02",
	"setting lineWidth at 0.15": "f9cbc51d464a5f48",
	"setting lineWidth at 0.4": "3ae5813b09ee0bd0",
	"setting lineWidth at 0.85": "f9cbc51d464a5f48",
	"setting lineColor at 0.15": "cbe52d40bff3b993",
	"setting lineColor at 0.4": "faec8a7d0e7a3b53",
	"setting lineColor at 0.85": "cbe52d40bff3b993",
	"setting lineOpacity at 0.15": "4d8222bfd2e0f04f",
	"setting lineOpacity at 0.4": "0c86ed66ae6087cc",
	"setting lineOpacity at 0.85": "4d8222bfd2e0f04f",
	"setting lineGapScale at 0.15": "c12a030c5da406b3",
	"setting lineGapScale at 0.4": "844f00e525e07594",
	"setting lineGapScale at 0.85": "c12a030c5da406b3",
	"setting lineDashScale at 0.15": "c4e16a6344d6320b",
	"setting lineDashScale at 0.4": "057694e63f8833ad",
	"setting lineDashScale at 0.85": "c4e16a6344d6320b",
	"setting lineDashOffset at 0.15": "9f2979546c2e5aae",
	"setting lineDashOffset at 0.4": "4d563ab50e481ad1",
	"setting lineDashOffset at 0.85": "9f2979546c2e5aae",
	"setting heavyLineEvery at 0.15": "a12352ce1f458cca",
	"setting heavyLineEvery at 0.4": "d7300db43a7cfb54",
	"setting heavyLineEvery at 0.85": "a12352ce1f458cca",
	"setting colorOffset at 0.15": "37d5d90522aec9f4",
	"setting colorOffset at 0.4": "5e823db6957dfb64",
	"setting colorOffset at 0.85": "37d5d90522aec9f4",
	"setting fieldShift at 0.15": "30d9d599674dfb0e",
	"setting fieldShift at 0.4": "f0d03897d8c0742e",
	"setting fieldShift at 0.85": "30d9d599674dfb0e",
	"setting fieldShiftReach at 0.15": "7f5977ae7b69cae9",
	"setting fieldShiftReach at 0.4": "695c93f94a64c8cf",
	"setting fieldShiftReach at 0.85": "7f5977ae7b69cae9",
	"setting colors at 0.15": "b33b4a56c9159471",
	"setting colors at 0.4": "4b74ad8748403c43",
	"setting colors at 0.85": "b33b4a56c9159471",
	"ease linear at 0.15": "7440cd31ae3f6bd8",
	"ease linear at 0.4": "7e7badc102377ceb",
	"ease linear at 0.85": "7440cd31ae3f6bd8",
	"ease easeIn at 0.15": "2524475ebbfb5c07",
	"ease easeIn at 0.4": "02b6ffb63f12552f",
	"ease easeIn at 0.85": "fa55e9e55cfd0505",
	"ease easeOut at 0.15": "fa55e9e55cfd0505",
	"ease easeOut at 0.4": "84a368bbcd37ec88",
	"ease easeOut at 0.85": "2524475ebbfb5c07",
	"ease easeInOut at 0.15": "c01f916c99710fe0",
	"ease easeInOut at 0.4": "0452f4d12950a32d",
	"ease easeInOut at 0.85": "c01f916c99710fe0",
	"ease backOut at 0.15": "2c4cf0a796ac5dda",
	"ease backOut at 0.4": "0665e0358b5a95c0",
	"ease backOut at 0.85": "bd8ed05f8a465485",
	"ease elasticOut at 0.15": "c854d161d58af46b",
	"ease elasticOut at 0.4": "73855bfefb39104c",
	"ease elasticOut at 0.85": "13267598ff75b0af",
	"ease bounceOut at 0.15": "f1dfd4bb40deb31b",
	"ease bounceOut at 0.4": "677aceb899488147",
	"ease bounceOut at 0.85": "71da864d0a1a1107",
	"ease hold at 0.15": "6c3de49d39b2c717",
	"ease hold at 0.4": "6c3de49d39b2c717",
	"ease hold at 0.85": "f7f57b707fb26b79",
	"ease custom at 0.15": "05ab17c5e11b283b",
	"ease custom at 0.4": "0dc4a89b2f6a9435",
	"ease custom at 0.85": "34b256bf790074d2",
	"kind triangles at 0.15": "3784969647799009",
	"kind triangles at 0.4": "80717e8f8553ac67",
	"kind triangles at 0.85": "3784969647799009",
	"kind shards at 0.15": "c6e455fc5ce0a63a",
	"kind shards at 0.4": "f3c21d8863ad81e7",
	"kind shards at 0.85": "c6e455fc5ce0a63a",
	"kind splinters at 0.15": "b37abd97d3db84f6",
	"kind splinters at 0.4": "c26bae69a5d6a35a",
	"kind splinters at 0.85": "b37abd97d3db84f6",
	"kind cells at 0.15": "f3753c4f8f2dff0c",
	"kind cells at 0.4": "40f32744f64fee49",
	"kind cells at 0.85": "f3753c4f8f2dff0c",
	"kind squares at 0.15": "813b7b0f41f76408",
	"kind squares at 0.4": "7a67ef16a9369b90",
	"kind squares at 0.85": "813b7b0f41f76408",
	"kind hexagons at 0.15": "58ce0abf19177f1c",
	"kind hexagons at 0.4": "07f652677908743a",
	"kind hexagons at 0.85": "58ce0abf19177f1c",
	"kind cubes at 0.15": "4a29a79bbe6435f3",
	"kind cubes at 0.4": "da56da183660384e",
	"kind cubes at 0.85": "4a29a79bbe6435f3",
	"kind bricks at 0.15": "874f49a4f66b57b1",
	"kind bricks at 0.4": "517d2912800684d7",
	"kind bricks at 0.85": "874f49a4f66b57b1",
	"kind herringbone at 0.15": "5ddb71aa496dbef8",
	"kind herringbone at 0.4": "4f53a5bbd68316b5",
	"kind herringbone at 0.85": "5ddb71aa496dbef8",
	"kind chevrons at 0.15": "cb7b0fa2f391ec48",
	"kind chevrons at 0.4": "6dbe18aa166c5008",
	"kind chevrons at 0.85": "cb7b0fa2f391ec48",
	"kind quilt at 0.15": "8215057a409f8cec",
	"kind quilt at 0.4": "3c94deeb40755e56",
	"kind quilt at 0.85": "8215057a409f8cec",
	"kind penrose at 0.15": "ac48c580eec3d60c",
	"kind penrose at 0.4": "a0630a2defa7fd84",
	"kind penrose at 0.85": "ac48c580eec3d60c",
	"kind stripes at 0.15": "09f8b184c0f19881",
	"kind stripes at 0.4": "bc4731a4a5cb72e4",
	"kind stripes at 0.85": "09f8b184c0f19881",
	"kind rays at 0.15": "898f04eac9cb2d2b",
	"kind rays at 0.4": "cb6d816154356ab7",
	"kind rays at 0.85": "898f04eac9cb2d2b",
	"kind waves at 0.15": "01a05b3b8640979d",
	"kind waves at 0.4": "644820105e19d6b3",
	"kind waves at 0.85": "01a05b3b8640979d",
	"kind peaks at 0.15": "1cebf4cdd1f64707",
	"kind peaks at 0.4": "d63805ea9c941dea",
	"kind peaks at 0.85": "1cebf4cdd1f64707",
	"kind steps at 0.15": "83cf050553ae6d53",
	"kind steps at 0.4": "78ec26bd7a6f7041",
	"kind steps at 0.85": "83cf050553ae6d53",
	"kind rings at 0.15": "3eb12ae2cfe65d6e",
	"kind rings at 0.4": "4d4b836f2c2c40c6",
	"kind rings at 0.85": "3eb12ae2cfe65d6e",
	"kind plaid at 0.15": "163dfc34bd31be4a",
	"kind plaid at 0.4": "ed46df5a5a66b822",
	"kind plaid at 0.85": "163dfc34bd31be4a",
	"kind scales at 0.15": "aa2d6cd8bed8daa6",
	"kind scales at 0.4": "4f30d468b380c757",
	"kind scales at 0.85": "aa2d6cd8bed8daa6",
	"kind arches at 0.15": "d1dd1a038f7e0264",
	"kind arches at 0.4": "8cd33edcc49a805f",
	"kind arches at 0.85": "d1dd1a038f7e0264",
	"kind wash at 0.15": "2105396272aa44f8",
	"kind wash at 0.4": "20498a9d9c2c0c2b",
	"kind wash at 0.85": "2105396272aa44f8",
	"kind bubbles at 0.15": "c83fd870de997a30",
	"kind bubbles at 0.4": "eb7bd44ee162d46c",
	"kind bubbles at 0.85": "c83fd870de997a30",
	"kind dots at 0.15": "10994ca035ea4420",
	"kind dots at 0.4": "20001c21dc2d6757",
	"kind dots at 0.85": "10994ca035ea4420",
	"kind blobs at 0.15": "7628c476e58fbcaa",
	"kind blobs at 0.4": "2041d8fd41384a2b",
	"kind blobs at 0.85": "7628c476e58fbcaa",
	"kind confetti at 0.15": "1b594118b3490667",
	"kind confetti at 0.4": "fc68bc98183c5b9d",
	"kind confetti at 0.85": "1b594118b3490667",
	"kind contours at 0.15": "d37b9095271d6fde",
	"kind contours at 0.4": "0ef0b020b8ba7968",
	"kind contours at 0.85": "d37b9095271d6fde",
	"kind truchet at 0.15": "b53ab55bf6664a04",
	"kind truchet at 0.4": "6d370a635c11733e",
	"kind truchet at 0.85": "b53ab55bf6664a04",
	"kind flow at 0.15": "ffc1e10550ea143a",
	"kind flow at 0.4": "1d94d55cb4062359",
	"kind flow at 0.85": "ffc1e10550ea143a",
	"kind heatmap at 0.15": "76f048424c3cacc1",
	"kind heatmap at 0.4": "a22a59764ea9000e",
	"kind heatmap at 0.85": "76f048424c3cacc1",
	"kind dither at 0.15": "ebc2e1c0ed532002",
	"kind dither at 0.4": "42c55dbeee76acb3",
	"kind dither at 0.85": "ebc2e1c0ed532002",
	"setting flowShift at 0.15": "325833445c6a7750",
	"setting flowShift at 0.4": "5674921ff2251a1b",
	"setting flowShift at 0.85": "325833445c6a7750",
	"setting flowShift dither at 0.15": "ebc848d15bfa7bb1",
	"setting flowShift dither at 0.4": "9ad6fa555710be1c",
	"setting flowShift dither at 0.85": "ebc848d15bfa7bb1",
	"setting heat.pathCount at 0.15": "56a2514670256966",
	"setting heat.pathCount at 0.4": "f9687cfa2df6a76b",
	"setting heat.pathCount at 0.85": "56a2514670256966",
	"setting heat.bundling at 0.15": "62f28c47ab1e6a58",
	"setting heat.bundling at 0.4": "0fd46247097bfc08",
	"setting heat.bundling at 0.85": "62f28c47ab1e6a58",
	"setting heat.linger at 0.15": "d4245872cc403926",
	"setting heat.linger at 0.4": "1df950c6c4e0ba5a",
	"setting heat.linger at 0.85": "d4245872cc403926",
	"setting heat.strayShare at 0.15": "51a477422117159b",
	"setting heat.strayShare at 0.4": "4244594d606a6cf9",
	"setting heat.strayShare at 0.85": "51a477422117159b",
	"setting heat.swell at 0.15": "ffb9a85462cbf5c4",
	"setting heat.swell at 0.4": "c87f325b83189266",
	"setting heat.swell at 0.85": "ffb9a85462cbf5c4",
	"setting heat.pulseStrength at 0.15": "45887eec38fdefa5",
	"setting heat.pulseStrength at 0.4": "1aa8ebe9e5f4fe17",
	"setting heat.pulseStrength at 0.85": "45887eec38fdefa5",
	"setting heat.pulseCount at 0.15": "4eb97f8f6453dc8e",
	"setting heat.pulseCount at 0.4": "b2452671a87ad030",
	"setting heat.pulseCount at 0.85": "4eb97f8f6453dc8e",
	"setting heat.reach at 0.15": "c8d01b46e72ef962",
	"setting heat.reach at 0.4": "223b74fc9d7aea64",
	"setting heat.reach at 0.85": "c8d01b46e72ef962",
	"setting heat.exposure at 0.15": "a04238e4968b42ad",
	"setting heat.exposure at 0.4": "cca8a9ae6c897b7d",
	"setting heat.exposure at 0.85": "a04238e4968b42ad",
	"setting heat.contrast at 0.15": "b8552bc1abf68c1d",
	"setting heat.contrast at 0.4": "02ea5900e160cc73",
	"setting heat.contrast at 0.85": "b8552bc1abf68c1d",
	"setting heat.glowStrength at 0.15": "9742d9a2dcea6bf4",
	"setting heat.glowStrength at 0.4": "ee0c4175a884eb35",
	"setting heat.glowStrength at 0.85": "9742d9a2dcea6bf4",
	"setting heat.glowReach at 0.15": "2ad6c03546bbc0cd",
	"setting heat.glowReach at 0.4": "f6f0bb7264d28fc0",
	"setting heat.glowReach at 0.85": "2ad6c03546bbc0cd",
	"setting heat.grounds.*.strength at 0.15": "b2673e5b125ecd0d",
	"setting heat.grounds.*.strength at 0.4": "23ed78c712d74c23",
	"setting heat.grounds.*.strength at 0.85": "b2673e5b125ecd0d",
	"setting heat.grounds.*.steps at 0.15": "4aad2ad1b13be85b",
	"setting heat.grounds.*.steps at 0.4": "b1b60bfe974e5970",
	"setting heat.grounds.*.steps at 0.85": "4aad2ad1b13be85b",
	"setting heat.grounds.*.cellSize at 0.15": "1d5dde72561c3651",
	"setting heat.grounds.*.cellSize at 0.4": "204e505fbe3d4507",
	"setting heat.grounds.*.cellSize at 0.85": "1d5dde72561c3651",
	"setting heat.grounds.*.cellGap at 0.15": "6ed985432c07fe00",
	"setting heat.grounds.*.cellGap at 0.4": "8fbd9699c0776e1f",
	"setting heat.grounds.*.cellGap at 0.85": "6ed985432c07fe00",
	"setting heat.specks.*.count at 0.15": "443c350be88670e3",
	"setting heat.specks.*.count at 0.4": "e52651db65935192",
	"setting heat.specks.*.count at 0.85": "443c350be88670e3",
	"setting heat.specks.*.size at 0.15": "de031840fc611fab",
	"setting heat.specks.*.size at 0.4": "685c922e6dcb5465",
	"setting heat.specks.*.size at 0.85": "de031840fc611fab",
	"setting heat.specks.*.variation at 0.15": "4397c5a596139543",
	"setting heat.specks.*.variation at 0.4": "5bfc10aacc548b20",
	"setting heat.specks.*.variation at 0.85": "4397c5a596139543",
	"setting heat.specks.*.spread at 0.15": "35c8fc08f40bae78",
	"setting heat.specks.*.spread at 0.4": "e903b78c8136a766",
	"setting heat.specks.*.spread at 0.85": "35c8fc08f40bae78",
	"setting heat.specks.*.twinkle at 0.15": "2f9844bb8f4381bd",
	"setting heat.specks.*.twinkle at 0.4": "73d7cc4ace9f869d",
	"setting heat.specks.*.twinkle at 0.85": "2f9844bb8f4381bd",
	"setting dither.strength at 0.15": "7afe266d9329c292",
	"setting dither.strength at 0.4": "9f5132dda6bf5eee",
	"setting dither.strength at 0.85": "7afe266d9329c292",
	"setting dither.shrink at 0.15": "05e7e449d41bc093",
	"setting dither.shrink at 0.4": "217a1e3343ff109c",
	"setting dither.shrink at 0.85": "05e7e449d41bc093",
	"setting dither.glitch at 0.15": "f249e05593e2ded0",
	"setting dither.glitch at 0.4": "c386fcbb701e8cb1",
	"setting dither.glitch at 0.85": "f249e05593e2ded0",
	"setting dither.scale at 0.15": "4ea86f4841c117b9",
	"setting dither.scale at 0.4": "23524ce1a25bed3b",
	"setting dither.scale at 0.85": "4ea86f4841c117b9",
	"setting dither.brightness at 0.15": "c758e15160489004",
	"setting dither.brightness at 0.4": "c0fa2f7d2fd6ee77",
	"setting dither.brightness at 0.85": "c758e15160489004",
	"setting dither.contrast at 0.15": "834dcde9c4d4b199",
	"setting dither.contrast at 0.4": "3775e52cf8eeae01",
	"setting dither.contrast at 0.85": "834dcde9c4d4b199",
	"setting dither.warp at 0.15": "8facd1d800da6e78",
	"setting dither.warp at 0.4": "6b6f127398e4c058",
	"setting dither.warp at 0.85": "8facd1d800da6e78",
	"setting dither.edgeFade at 0.15": "da8a82cc69fc5156",
	"setting dither.edgeFade at 0.4": "72af5e7fccb2d3f3",
	"setting dither.edgeFade at 0.85": "da8a82cc69fc5156",
	"setting dither.glowStrength at 0.15": "a2613a0878a68bec",
	"setting dither.glowStrength at 0.4": "f7c3f5d055bff5fc",
	"setting dither.glowStrength at 0.85": "a2613a0878a68bec",
	"setting dither.glowReach at 0.15": "9b7e46fd0d6669a1",
	"setting dither.glowReach at 0.4": "048d7b43d31de828",
	"setting dither.glowReach at 0.85": "9b7e46fd0d6669a1",
	"setting heat.points x at 0.15": "8c4e4810e9caa0bd",
	"setting heat.points x at 0.4": "65473268566e7452",
	"setting heat.points x at 0.85": "8c4e4810e9caa0bd",
	"setting heat.points y at 0.15": "82bec3f6521240e4",
	"setting heat.points y at 0.4": "59a563961def3f7c",
	"setting heat.points y at 0.85": "82bec3f6521240e4",
	"setting heat.points pull at 0.15": "54f3be52ca776a46",
	"setting heat.points pull at 0.4": "1ee735caa8be1a49",
	"setting heat.points pull at 0.85": "54f3be52ca776a46",
	"connection straight flowing at 0.15": "4a2cb431928daeed",
	"connection straight flowing at 0.4": "b96629f8f0573fd8",
	"connection straight flowing at 0.85": "4a2cb431928daeed",
	"connection curved flowing at 0.15": "c4c2452d085d58ed",
	"connection curved flowing at 0.4": "c7345b83c3422da0",
	"connection curved flowing at 0.85": "c4c2452d085d58ed",
	"connection wavy flowing at 0.15": "cd1fe5a768ed4e9f",
	"connection wavy flowing at 0.4": "f4bfbab90c052870",
	"connection wavy flowing at 0.85": "cd1fe5a768ed4e9f",
	"connection wandering flowing at 0.15": "fc947ccb7200f21b",
	"connection wandering flowing at 0.4": "2ad8aa5657d722be",
	"connection wandering flowing at 0.85": "fc947ccb7200f21b",
	"setting heat.connections bend at 0.15": "0b188b215a022555",
	"setting heat.connections bend at 0.4": "6202afd0888e03ad",
	"setting heat.connections bend at 0.85": "0b188b215a022555",
	"setting heat.connections waveCount at 0.15": "f377d9b171f8a68b",
	"setting heat.connections waveCount at 0.4": "1e9acbc8b8cd68f1",
	"setting heat.connections waveCount at 0.85": "f377d9b171f8a68b",
	"setting heat.connections pathCount at 0.15": "af0bd6b97f6bed89",
	"setting heat.connections pathCount at 0.4": "48b5dfce483281ca",
	"setting heat.connections pathCount at 0.85": "af0bd6b97f6bed89",
	"setting heat.connections fan at 0.15": "051c052f984ce8ac",
	"setting heat.connections fan at 0.4": "e1c9f924926d5f51",
	"setting heat.connections fan at 0.85": "051c052f984ce8ac",
	"setting heat.connections pulseStrength at 0.15": "1334738859287d5f",
	"setting heat.connections pulseStrength at 0.4": "c144f4de9793330f",
	"setting heat.connections pulseStrength at 0.85": "1334738859287d5f",
	"setting heat.connections pulseCount at 0.15": "12a2595668e4a0f1",
	"setting heat.connections pulseCount at 0.4": "9f227b2a02de230a",
	"setting heat.connections pulseCount at 0.85": "12a2595668e4a0f1",
	"setting heat.connections sway at 0.15": "c01cfa2078a0a0c4",
	"setting heat.connections sway at 0.4": "2853968a6b64c298",
	"setting heat.connections sway at 0.85": "c01cfa2078a0a0c4",
	"example dust at 0.15": "be3c53204f4bce2b",
	"example dust at 0.4": "47bb27f064fcc25a",
	"example dust at 0.85": "0ccb9d5184e6a55b",
	"example prism at 0.15": "e68714c504b854ee",
	"example prism at 0.4": "1d6eedabe5a337db",
	"example prism at 0.85": "b6df990f3165e3ec",
	"example portal at 0.15": "13e5629ddd88d019",
	"example portal at 0.4": "541d977108447dcd",
	"example portal at 0.85": "8f314e00bace3609",
	"example vortex at 0.15": "7d5201a31e9f2b8e",
	"example vortex at 0.4": "44bd95de25038c96",
	"example vortex at 0.85": "deac9209a61ab7b0",
	"example circuit at 0.15": "89b4dc45ad923d33",
	"example circuit at 0.4": "0142295f841e18e4",
	"example circuit at 0.85": "e2da1c41fe7b7bd7",
	"example swell at 0.15": "73d82da941f3d3c7",
	"example swell at 0.4": "69513b79cf5421d3",
	"example swell at 0.85": "73d82da941f3d3c7",
	"example ember at 0.15": "a33dffc914ca8895",
	"example ember at 0.4": "d9a6b7a961dd7040",
	"example ember at 0.85": "2efa0ab43b96858a",
	"example silk at 0.15": "40de09fa9345e7bb",
	"example silk at 0.4": "6e2171179fe2dd52",
	"example silk at 0.85": "d65f6a08a1d73191",
	"example wildfire at 0.15": "0f2d7e434edc5140",
	"example wildfire at 0.4": "4dbb6465809e27bc",
	"example wildfire at 0.85": "e5657f2261ed4548",
	"example planets at 0.15": "f392bb00dfa0aaee",
	"example planets at 0.4": "9e37aa86e473cd1a",
	"example planets at 0.85": "874235f69d456446",
	"example ripples at 0.15": "98805f42925a5e61",
	"example ripples at 0.4": "20e798897ab8569d",
	"example ripples at 0.85": "e429178eaabae8a1",
	"example spiral at 0.15": "cb0bbf449c08216b",
	"example spiral at 0.4": "ca017a4ab0373037",
	"example spiral at 0.85": "dda0457cb69f9389",
	"kind nuIndustrial at 0.15": "e2d5111a527847ee",
	"kind nuIndustrial at 0.4": "325ac81a1438e27b",
	"kind nuIndustrial at 0.85": "e2d5111a527847ee",
	"setting flowShift nuIndustrial sheet at 0.15": "40edf1edc18b739c",
	"setting flowShift nuIndustrial sheet at 0.4": "92d3871a07a5c8a8",
	"setting flowShift nuIndustrial sheet at 0.85": "40edf1edc18b739c",
	"setting flowShift nuIndustrial poster at 0.15": "070a27648c647535",
	"setting flowShift nuIndustrial poster at 0.4": "c3f8149c5bdad759",
	"setting flowShift nuIndustrial poster at 0.85": "070a27648c647535",
	"setting flowShift nuIndustrial panels at 0.15": "a06e8eefeb6ecf02",
	"setting flowShift nuIndustrial panels at 0.4": "4f03750bdf4cf608",
	"setting flowShift nuIndustrial panels at 0.85": "a06e8eefeb6ecf02",
	"setting flowShift nuIndustrial icons at 0.15": "dbb88b3fe06e0257",
	"setting flowShift nuIndustrial icons at 0.4": "63910ff4395603f8",
	"setting flowShift nuIndustrial icons at 0.85": "dbb88b3fe06e0257",
	"setting flowShift nuIndustrial tape at 0.15": "4882f896d99da0f4",
	"setting flowShift nuIndustrial tape at 0.4": "7e00d8095928962c",
	"setting flowShift nuIndustrial tape at 0.85": "4882f896d99da0f4",
	"setting nuIndustrial.fullness at 0.15": "05c4ea95959ab152",
	"setting nuIndustrial.fullness at 0.4": "589efd9a96573274",
	"setting nuIndustrial.fullness at 0.85": "05c4ea95959ab152",
	"setting nuIndustrial.markKinds at 0.15": "05c4ea95959ab152",
	"setting nuIndustrial.markKinds at 0.4": "30317ee23c614cc9",
	"setting nuIndustrial.markKinds at 0.85": "05c4ea95959ab152",
	"setting nuIndustrial.accentShare at 0.15": "05c4ea95959ab152",
	"setting nuIndustrial.accentShare at 0.4": "89d8dff84cd7ae64",
	"setting nuIndustrial.accentShare at 0.85": "05c4ea95959ab152",
	"setting nuIndustrial.finePrint at 0.15": "fb06ca3eabf49583",
	"setting nuIndustrial.finePrint at 0.4": "f054b047ff891da8",
	"setting nuIndustrial.finePrint at 0.85": "fb06ca3eabf49583",
	"setting nuIndustrial.cornerSize at 0.15": "0b8222c538438f75",
	"setting nuIndustrial.cornerSize at 0.4": "1eb4a1eb6d3ab2ca",
	"setting nuIndustrial.cornerSize at 0.85": "0b8222c538438f75",
	"setting nuIndustrial.iconShare at 0.15": "05c4ea95959ab152",
	"setting nuIndustrial.iconShare at 0.4": "81a7a7aca1f4ae8e",
	"setting nuIndustrial.iconShare at 0.85": "05c4ea95959ab152",
	"setting nuIndustrial.codeShare at 0.15": "3663a0c5f5c157db",
	"setting nuIndustrial.codeShare at 0.4": "656ea8980b1216db",
	"setting nuIndustrial.codeShare at 0.85": "3663a0c5f5c157db",
	"setting nuIndustrial.gaugeShare at 0.15": "b7ef3411f293ee80",
	"setting nuIndustrial.gaugeShare at 0.4": "f0145cbb34bb8c19",
	"setting nuIndustrial.gaugeShare at 0.85": "b7ef3411f293ee80",
	"setting nuIndustrial.textureShare at 0.15": "05c4ea95959ab152",
	"setting nuIndustrial.textureShare at 0.4": "eacf0dbdff7dcc6b",
	"setting nuIndustrial.textureShare at 0.85": "05c4ea95959ab152",
	"setting nuIndustrial.letteringShare at 0.15": "05c4ea95959ab152",
	"setting nuIndustrial.letteringShare at 0.4": "a4eaca3b0aa67d5f",
	"setting nuIndustrial.letteringShare at 0.85": "05c4ea95959ab152",
	"setting nuIndustrial.heroes.*.take at 0.15": "cd9700b3ce84477b",
	"setting nuIndustrial.heroes.*.take at 0.4": "26ef89503740b27e",
	"setting nuIndustrial.heroes.*.take at 0.85": "cd9700b3ce84477b",
	"setting nuIndustrial.heroes.*.size at 0.15": "c8eaca6b8413c818",
	"setting nuIndustrial.heroes.*.size at 0.4": "7d88c313820634ab",
	"setting nuIndustrial.heroes.*.size at 0.85": "c8eaca6b8413c818",
	"setting nuIndustrial.heroes.*.x at 0.15": "c6ef1176cef0749d",
	"setting nuIndustrial.heroes.*.x at 0.4": "0312b7da4abd95d0",
	"setting nuIndustrial.heroes.*.x at 0.85": "c6ef1176cef0749d",
	"setting nuIndustrial.heroes.*.y at 0.15": "ebd2db39d2826047",
	"setting nuIndustrial.heroes.*.y at 0.4": "509ab29b23245b18",
	"setting nuIndustrial.heroes.*.y at 0.85": "ebd2db39d2826047",
	"setting nuIndustrial.heroes.*.turn at 0.15": "083e1fe2a35cc867",
	"setting nuIndustrial.heroes.*.turn at 0.4": "26e2115297502cfb",
	"setting nuIndustrial.heroes.*.turn at 0.85": "083e1fe2a35cc867",
	"setting nuIndustrial.heroes.*.grooveDepth at 0.15": "5d8146caf1003d61",
	"setting nuIndustrial.heroes.*.grooveDepth at 0.4": "a4f6fe7ab92b9615",
	"setting nuIndustrial.heroes.*.grooveDepth at 0.85": "5d8146caf1003d61",
	"setting nuIndustrial.grids.*.step at 0.15": "0c38fe5e45489aea",
	"setting nuIndustrial.grids.*.step at 0.4": "a332e7c72fd8d0e2",
	"setting nuIndustrial.grids.*.step at 0.85": "0c38fe5e45489aea",
	"setting nuIndustrial.grids.*.size at 0.15": "3ff5adfc773ee48e",
	"setting nuIndustrial.grids.*.size at 0.4": "709990db001f5f1a",
	"setting nuIndustrial.grids.*.size at 0.85": "3ff5adfc773ee48e",
	"setting nuIndustrial.grids.*.strength at 0.15": "301417446e70c720",
	"setting nuIndustrial.grids.*.strength at 0.4": "c6b2000fd9412c8f",
	"setting nuIndustrial.grids.*.strength at 0.85": "301417446e70c720",
	"example dial at 0.15": "81bb3ec5c64e23ef",
	"example dial at 0.4": "862637c3ae413620",
	"example dial at 0.85": "4e53ef40cb8be13d",
	"example conveyor at 0.15": "51918bd0694bf3f4",
	"example conveyor at 0.4": "4bec2595cbfaea9c",
	"example conveyor at 0.85": "c6e4ba48b12e05e6",
	"example rotor at 0.15": "a63544315754db14",
	"example rotor at 0.4": "f93988a17d50533b",
	"example rotor at 0.85": "eb6974fa6aa8406f",
	"setting colorOffset nuIndustrial at 0.15": "758523bf1988086d",
	"setting colorOffset nuIndustrial at 0.4": "524a31c3321448e9",
	"setting colorOffset nuIndustrial at 0.85": "758523bf1988086d",
	"kind ridgelines at 0.15": "e9d51af631e49850",
	"kind ridgelines at 0.4": "06b129e790a8fb5d",
	"kind ridgelines at 0.85": "e9d51af631e49850",
	"setting flowShift ridgelines massif at 0.15": "7c69049e45c27381",
	"setting flowShift ridgelines massif at 0.4": "c4e0b7903c4b88ec",
	"setting flowShift ridgelines massif at 0.85": "7c69049e45c27381",
	"setting flowShift ridgelines range at 0.15": "17ce1dab9f757ef0",
	"setting flowShift ridgelines range at 0.4": "e2f927f5f324d291",
	"setting flowShift ridgelines range at 0.85": "17ce1dab9f757ef0",
	"setting flowShift ridgelines islands at 0.15": "689b64f810e919e6",
	"setting flowShift ridgelines islands at 0.4": "ad294c994974c3a3",
	"setting flowShift ridgelines islands at 0.85": "689b64f810e919e6",
	"setting flowShift ridgelines dunes at 0.15": "fc336cdefec326a7",
	"setting flowShift ridgelines dunes at 0.4": "a59c2d491e6b0767",
	"setting flowShift ridgelines dunes at 0.85": "fc336cdefec326a7",
	"setting flowShift ridgelines crater at 0.15": "d7e1c046c67dcd1e",
	"setting flowShift ridgelines crater at 0.4": "8b0ff1f5b6481e1d",
	"setting flowShift ridgelines crater at 0.85": "d7e1c046c67dcd1e",
	"setting flowShift ridgelines valley at 0.15": "381ea8aee80be46a",
	"setting flowShift ridgelines valley at 0.4": "436092d1d876a9b3",
	"setting flowShift ridgelines valley at 0.85": "381ea8aee80be46a",
	"setting ridgelines.spread at 0.15": "2d3d9da1b99754ba",
	"setting ridgelines.spread at 0.4": "5dff69cc59c40de9",
	"setting ridgelines.spread at 0.85": "2d3d9da1b99754ba",
	"setting ridgelines.likeness at 0.15": "555873bfafbb3d31",
	"setting ridgelines.likeness at 0.4": "5da6b571bc376ad9",
	"setting ridgelines.likeness at 0.85": "555873bfafbb3d31",
	"setting ridgelines.sharpness at 0.15": "ade43c46b2f36c27",
	"setting ridgelines.sharpness at 0.4": "b3c735a5fcf8948e",
	"setting ridgelines.sharpness at 0.85": "ade43c46b2f36c27",
	"setting ridgelines.winding at 0.15": "9c2d2ab3584a8325",
	"setting ridgelines.winding at 0.4": "213b4ff3ac0ded5d",
	"setting ridgelines.winding at 0.85": "9c2d2ab3584a8325",
	"setting ridgelines.tremble at 0.15": "182954135fa84461",
	"setting ridgelines.tremble at 0.4": "8c5331b71429c365",
	"setting ridgelines.tremble at 0.85": "182954135fa84461",
	"setting ridgelines.depth at 0.15": "59ef206788e89f4e",
	"setting ridgelines.depth at 0.4": "a31e62817827b38f",
	"setting ridgelines.depth at 0.85": "59ef206788e89f4e",
	"setting ridgelines.horizonCurve at 0.15": "e9bba314e1ea6a7d",
	"setting ridgelines.horizonCurve at 0.4": "d6f9ff0fd062eb2c",
	"setting ridgelines.horizonCurve at 0.85": "e9bba314e1ea6a7d",
	"setting ridgelines.roomAbove at 0.15": "b26a87d276113d30",
	"setting ridgelines.roomAbove at 0.4": "4cef441201fdedab",
	"setting ridgelines.roomAbove at 0.85": "b26a87d276113d30",
	"setting ridgelines.roomBelow at 0.15": "f966b3066fdeed91",
	"setting ridgelines.roomBelow at 0.4": "5d0742a9cb1aa87f",
	"setting ridgelines.roomBelow at 0.85": "f966b3066fdeed91",
	"setting ridgelines.roomBeside at 0.15": "564bdf8b1211ce73",
	"setting ridgelines.roomBeside at 0.4": "f2c84cc93569aaf5",
	"setting ridgelines.roomBeside at 0.85": "564bdf8b1211ce73",
	"setting ridgelines.peakLine at 0.15": "1901a6bfcb9cc81a",
	"setting ridgelines.peakLine at 0.4": "36e0789625e8bb70",
	"setting ridgelines.peakLine at 0.85": "1901a6bfcb9cc81a",
	"setting ridgelines.haze at 0.15": "48a989ee2f20deac",
	"setting ridgelines.haze at 0.4": "35b65aefb6ea0934",
	"setting ridgelines.haze at 0.85": "48a989ee2f20deac",
	"setting ridgelines.skyLight at 0.15": "96ef72455c1703c3",
	"setting ridgelines.skyLight at 0.4": "9cb0e53c53f9e61d",
	"setting ridgelines.skyLight at 0.85": "96ef72455c1703c3",
	"setting ridgelines.widthGrowth at 0.15": "b6eda7206e08de3f",
	"setting ridgelines.widthGrowth at 0.4": "3e5a0c8bbf9139ac",
	"setting ridgelines.widthGrowth at 0.85": "b6eda7206e08de3f",
	"setting ridgelines.crossLineCount at 0.15": "5560cc0882db883d",
	"setting ridgelines.crossLineCount at 0.4": "a963e54f05e43b17",
	"setting ridgelines.crossLineCount at 0.85": "5560cc0882db883d",
	"setting ridgelines.glowStrength at 0.15": "7e9a53abd2a03dc1",
	"setting ridgelines.glowStrength at 0.4": "0b7157f285235599",
	"setting ridgelines.glowStrength at 0.85": "7e9a53abd2a03dc1",
	"setting ridgelines.glowReach at 0.15": "874746d9ed1a3f42",
	"setting ridgelines.glowReach at 0.4": "9825054f02f687a4",
	"setting ridgelines.glowReach at 0.85": "874746d9ed1a3f42",
	"example canyon at 0.15": "3846bd7b8c044173",
	"example canyon at 0.4": "69b262570765c61a",
	"example canyon at 0.85": "93e8c7e3309aa530",
	"example moonrise at 0.15": "0c653eaa9b60443f",
	"example moonrise at 0.4": "6eb522caca094730",
	"example moonrise at 0.85": "5c17dccb4c2adb23",
	"example highlands at 0.15": "b831170b13d83677",
	"example highlands at 0.4": "2d1c634ac1488770",
	"example highlands at 0.85": "89c66003f60b9454",
	"setting ridgelines.lights.*.strength at 0.15": "3e0ad207b58f0d17",
	"setting ridgelines.lights.*.strength at 0.4": "223f4ea5f52b8391",
	"setting ridgelines.lights.*.strength at 0.85": "3e0ad207b58f0d17",
	"setting ridgelines.lights.*.tint at 0.15": "fe8b320e8b77c4a0",
	"setting ridgelines.lights.*.tint at 0.4": "2ef56aaef8272de5",
	"setting ridgelines.lights.*.tint at 0.85": "fe8b320e8b77c4a0",
	"setting ridgelines.lights.*.tone at 0.15": "9d25f101ff4695e0",
	"setting ridgelines.lights.*.tone at 0.4": "133568c844dfd3fd",
	"setting ridgelines.lights.*.tone at 0.85": "9d25f101ff4695e0",
	"setting ridgelines.orbs size at 0.15": "d2861980bc16429b",
	"setting ridgelines.orbs size at 0.4": "fa27d834bf4a1845",
	"setting ridgelines.orbs size at 0.85": "d2861980bc16429b",
	"setting ridgelines.orbs x at 0.15": "a4177670d1813992",
	"setting ridgelines.orbs x at 0.4": "2be3ff67b43ae25d",
	"setting ridgelines.orbs x at 0.85": "a4177670d1813992",
	"setting ridgelines.orbs y at 0.15": "f2828a66d4194927",
	"setting ridgelines.orbs y at 0.4": "d60131e5e01249e4",
	"setting ridgelines.orbs y at 0.85": "f2828a66d4194927",
	"setting ridgelines.orbs tone at 0.15": "41c320fb0e156b38",
	"setting ridgelines.orbs tone at 0.4": "aae92ddea88a0dc0",
	"setting ridgelines.orbs tone at 0.85": "41c320fb0e156b38",
	"setting ridgelines.orbs halo at 0.15": "24501f47f0cf1c3e",
	"setting ridgelines.orbs halo at 0.4": "7587e704ea9eb6bd",
	"setting ridgelines.orbs halo at 0.85": "24501f47f0cf1c3e",
	"setting ridgelines.orbs shine at 0.15": "f42d99abca69af27",
	"setting ridgelines.orbs shine at 0.4": "0e6bf0e420041e61",
	"setting ridgelines.orbs shine at 0.85": "f42d99abca69af27",
	"setting ridgelines.orbs slopeLight at 0.15": "fca191682ae97521",
	"setting ridgelines.orbs slopeLight at 0.4": "43ac8f2ac75bc196",
	"setting ridgelines.orbs slopeLight at 0.85": "fca191682ae97521",
	"example transit at 0.15": "771f2dbf334852db",
	"example transit at 0.4": "65dfba91f285070e",
	"example transit at 0.85": "58d62f9863f4b7b5",
};

/** How far through the loop a moving link is looked at: on no keyframe, so eases show too. */
const MOMENTS = [0.15, 0.4, 0.85];

/** A link's tracks: each setting from one value to another and back, by an ease. */
const outAndBack = (
	moves: Record<string, [unknown, unknown]>,
	ease: TEase = "easeInOut",
	extra: object = {},
) => ({
	duration: 4,
	tracks: Object.entries(moves).map(([property, [from, to]]) => ({
		property,
		keys: [from, to, from].map((value, i) => ({
			id: `${property}${i}`,
			time: i * 2,
			value,
			ease,
			...extra,
		})),
	})),
});

const EASES: TEase[] = [
	"linear",
	"easeIn",
	"easeOut",
	"easeInOut",
	"backOut",
	"elasticOut",
	"bounceOut",
	"hold",
];

const SOLID_RED = PaintSchema.parse({ kind: "solid", color: "#ff0000" });

const DASHED = { hasLines: true, lineStyle: "dashed", lineWidth: 3 } as const;

/**
 * Moving links as they're out there: the keyframes written out, never made by a preset, since a
 * link holds those and not the preset's name (a preset can change; what it once wrote can't).
 * Every setting that takes keyframes, every ease, and every kind with what the presets move.
 */
const MOVING: [string, { pattern: Partial<TPatternSettings>; motion: object }][] = [
	...(
		[
			["size", "hexagons", { size: [40, 70] }],
			["stray", "triangles", { stray: [0.1, 0.8] }],
			["count", "waves", { count: [4, 9] }],
			["height", "peaks", { height: [0.2, 0.7] }],
			["angle", "stripes", { angle: [0, 160] }],
			["twist", "rays", { twist: [0, 1] }],
			["cellGap", "arches", { cellGap: [0, 0.3] }],
			["shadeStrength", "cubes", { shadeStrength: [0.4, 1.6] }],
			[
				"center",
				"rays",
				{
					center: [
						[0.3, 0.6],
						[0.7, 0.4],
					],
				},
			],
			["margin", "squares", { margin: [0, 40] }],
			[
				"marginPaint",
				"squares",
				{
					margin: [30, 40],
					marginPaint: [SOLID_RED, { kind: "solid", color: "#0000ff" }],
				},
			],
			["lineWidth", "contours", { lineWidth: [1, 6] }],
			["lineColor", "hexagons", { lineColor: ["#ff0000", "#0000ff"] }],
			["lineOpacity", "hexagons", { lineOpacity: [0.2, 1] }],
			["lineGapScale", "truchet", { lineGapScale: [1, 3] }],
			["lineDashScale", "truchet", { lineDashScale: [1, 3] }],
			["lineDashOffset", "truchet", { lineDashOffset: [0, 2.5] }],
			["heavyLineEvery", "contours", { heavyLineEvery: [2, 6] }],
			["colorOffset", "waves", { colorOffset: [0, 0.7] }],
			["fieldShift", "flow", { fieldShift: [0, 0.6] }],
			["fieldShiftReach", "contours", { fieldShift: [0.2, 0.7], fieldShiftReach: [0.1, 0.9] }],
			[
				"colors",
				"waves",
				{ "colors.0": ["#000000", "#ff8800"], "colors.2": ["#00ff88", "#220044"] },
			],
		] as [string, TPatternSettings["kind"], Parameters<typeof outAndBack>[0]][]
	).map(([name, kind, moves]): (typeof MOVING)[number] => [
		`setting ${name}`,
		{
			pattern: {
				kind,
				...DASHED,
				...(name === "lineColor" && { lineColor: "#ff0000" }),
				...(name === "marginPaint" && { marginPaint: SOLID_RED }),
			},
			motion: outAndBack(moves),
		},
	]),
	// A line's width follows its ease exactly, where a size is fitted to whole columns and rows.
	...EASES.map((ease): (typeof MOVING)[number] => [
		`ease ${ease}`,
		{ pattern: { kind: "squares", ...DASHED }, motion: outAndBack({ lineWidth: [2, 12] }, ease) },
	]),
	[
		"ease custom",
		{
			pattern: { kind: "squares", ...DASHED },
			motion: outAndBack({ lineWidth: [2, 12] }, "custom", { easeCurve: [0.8, 0.1, 0.3, 1.2] }),
		},
	],
	...PATTERN_KINDS.map(({ id, picture }): (typeof MOVING)[number] => [
		`kind ${id}`,
		{
			pattern: { kind: id, ...DASHED, size: picture.size * 2, count: picture.count ?? 4 },
			motion: outAndBack({
				size: [picture.size * 2, picture.size * 2.5],
				angle: [0, 200],
				lineWidth: [2, 5],
				lineDashOffset: [0, 3],
				colorOffset: [0, 0.6],
				fieldShift: [0, 0.8],
			}),
		},
	]),
	[
		"setting flowShift",
		{ pattern: { kind: "heatmap" }, motion: outAndBack({ flowShift: [0, 0.7] }) },
	],
	[
		"setting flowShift dither",
		{
			pattern: { kind: "dither", variant: "ripples" },
			motion: outAndBack({ flowShift: [0, 0.7] }),
		},
	],
	...["sheet", "poster", "panels", "icons", "tape"].map((variant): (typeof MOVING)[number] => [
		`setting flowShift nuIndustrial ${variant}`,
		{
			pattern: { ...withSomeOfAll("nuIndustrial"), variant },
			motion: outAndBack({ flowShift: [0, 0.7] }),
		},
	]),
	...["massif", "range", "islands", "dunes", "crater", "valley"].map(
		(variant): (typeof MOVING)[number] => [
			`setting flowShift ridgelines ${variant}`,
			{
				pattern: { kind: "ridgelines", variant, size: 60, count: 14 },
				motion: outAndBack({ flowShift: [0, 0.7] }),
			},
		],
	),
	[
		"setting colorOffset nuIndustrial",
		{ pattern: withSomeOfAll("nuIndustrial"), motion: outAndBack({ colorOffset: [0, 0.7] }) },
	],
	...PATTERN_KINDS.flatMap(({ id }) =>
		ownSettingsOf(id).flatMap((setting): (typeof MOVING)[number][] => {
			if (setting.type !== "number") {
				return [];
			}
			const pattern = withSomeFor(id, setting.path);
			const from = ownValueOf(pattern, setting.path);
			return [
				[
					`setting ${setting.path}`,
					{
						pattern,
						motion: outAndBack({ [ownPathIn(pattern, setting.path)]: [from, ownFarOf(setting)] }),
					},
				],
			];
		}),
	),
	...["x", "y", "pull"].map((part): (typeof MOVING)[number] => [
		`setting heat.points ${part}`,
		{
			pattern: {
				...withSomeOfAll("heatmap"),
				heat: { ...withSomeOfAll("heatmap").heat, points: PLACED },
			},
			motion: outAndBack({ [`heat.points.p1.${part}`]: [0.3, 0.9] }),
		},
	]),
	...ORB_SETTINGS.flatMap((setting): (typeof MOVING)[number][] =>
		setting.type === "number"
			? [
					[
						`setting ridgelines.orbs ${setting.path}`,
						{
							pattern: underOrbs({ size: 0.4 }, {}),
							motion: outAndBack({
								[`ridgelines.orbs.o2.${setting.path}`]: [
									DEFAULT_PATTERN.ridgelines.orbs[0][setting.path as "x"],
									ownFarOf(setting),
								],
							}),
						},
					],
				]
			: [],
	),
	...CONNECTIONS.map(([name, heat]): (typeof MOVING)[number] => [
		`connection ${name} flowing`,
		{
			pattern: { ...withSomeOfAll("heatmap"), heat },
			motion: outAndBack({ flowShift: [0, 1], fieldShift: [0, 1] }),
		},
	]),
	...[
		["bend", -0.5, 0.8],
		["waveCount", 1, 6],
		["pathCount", 3, 30],
		["fan", 0, 0.7],
		["pulseStrength", 0.1, 1],
		["pulseCount", 1, 5],
		["sway", 0, 0.8],
	].map(([part, from, to]): (typeof MOVING)[number] => [
		`setting heat.connections ${part}`,
		{
			pattern: { ...withSomeOfAll("heatmap"), flowShift: 0.3, heat: CONNECTIONS[2][1] },
			motion: outAndBack({ [`heat.connections.c1.${part}`]: [from, to] }),
		},
	]),
	...PATTERN_EXAMPLES.map(({ id, settings, motion }): (typeof MOVING)[number] => [
		`example ${id}`,
		{ pattern: settings, motion },
	]),
];

/** A moving link opened as the page opens it, and its picture at a share of its loop. */
const movingAt = (held: (typeof MOVING)[number][1], share: number): IPatternPicture => {
	const link = Buffer.from(
		JSON.stringify({ v: FINGERPRINTS_VERSION, ...held, width: 480, height: 360 }),
	).toString("base64url");
	const picture = patternFromLink(link, one("", {})[1]);
	if (!picture?.motion) {
		throw new Error("the link didn't open moving");
	}
	const { motion, ...still } = picture;
	return { ...still, settings: settingsAt(picture.settings, motion, share * motion.duration) };
};

/** Each kind that can repeat as a tile, laid each way, in its styles and colorings by turns. */
const REPEATING: [string, IPatternPicture][] = PATTERN_KINDS.flatMap(({ id, variants }) => {
	const styles = (variants?.map(({ value }) => value) ?? ["default"]).filter(
		(variant) => whyNoRepeat({ kind: id, variant }) === null,
	);
	return styles.flatMap((variant, style) =>
		(["straight", "halfDrop", "brick"] as const)
			// The first style every way, the others one way each.
			.filter((_, i) => style === 0 || i === style % 3)
			.map((repeatLayout, i) =>
				one(`${id} ${variant} ${repeatLayout}`, {
					kind: id,
					variant,
					size: 40,
					stray: 0.4,
					coloring: COLORINGS[(style + i) % COLORINGS.length],
					hasLines: i % 2 === 0,
					lineStyle: LINE_STYLES[(style + i) % LINE_STYLES.length],
					repeats: true,
					repeatLayout,
				}),
			),
	);
});

const REPEATING_FINGERPRINTS: Record<string, string> = {
	"triangles default straight": "291f52ab39aa02de",
	"triangles default halfDrop": "f13003ef2e85c85a",
	"triangles default brick": "2223f27a0fbda15c",
	"shards default straight": "6335820119b533ad",
	"shards default halfDrop": "2a7dd5283fb14a06",
	"shards default brick": "ccb2fd5453acf229",
	"splinters default straight": "63e1a9d9eda8eda6",
	"splinters default halfDrop": "53ee2bd589608826",
	"splinters default brick": "d0a5b3f001d560f4",
	"cells default straight": "97ef9d9b963b7e08",
	"cells default halfDrop": "f2de6c825a292d50",
	"cells default brick": "f7635e579c76a582",
	"squares default straight": "efde45d507ed42fa",
	"squares default halfDrop": "110c5f8e34e59ed5",
	"squares default brick": "c5a21970b3dade64",
	"hexagons default straight": "e814e6f62fd35216",
	"hexagons default halfDrop": "1beac1dc90033437",
	"hexagons default brick": "3dc7cc65872bd039",
	"cubes default straight": "588336c7ec98c2ab",
	"cubes default halfDrop": "5db6f61fa303958e",
	"cubes default brick": "754308486859a68d",
	"bricks running straight": "b69e393eaa484c48",
	"bricks running halfDrop": "a32907b1c429b8c0",
	"bricks running brick": "c3caa18865cb009f",
	"bricks stacked halfDrop": "ed0aad40161c42e9",
	"bricks basket brick": "c5d4e90c58300176",
	"herringbone default straight": "435f0690109e26a4",
	"herringbone default halfDrop": "123c8aaca2bfb7ed",
	"herringbone default brick": "c3b0a93f15e4a5d8",
	"chevrons up straight": "8efb93deca23efbb",
	"chevrons up halfDrop": "1b5d164b69f2c89d",
	"chevrons up brick": "bbe9340892296455",
	"chevrons down halfDrop": "cd1d81463749f217",
	"chevrons classic brick": "03c204613938b460",
	"quilt default straight": "60dd2856a97b1e5d",
	"quilt default halfDrop": "18feaaad7d730d94",
	"quilt default brick": "abf6af2a72736538",
	"stripes default straight": "e9bda6cb6f42b4e4",
	"stripes default halfDrop": "260d56b5cb97f3d9",
	"stripes default brick": "9ba0e54bce0a3bd9",
	"waves bands straight": "072f976ba5be1995",
	"waves bands halfDrop": "9e780fb951263e3f",
	"waves bands brick": "e0cf23c855d02297",
	"waves lines halfDrop": "e4418359b652cd71",
	"peaks bands straight": "af771664eaee73ca",
	"peaks bands halfDrop": "d378d4c906657293",
	"peaks bands brick": "942697b5eeffff75",
	"peaks lines halfDrop": "62bbcc5966d044bb",
	"steps bands straight": "27ff981a0f06cfb8",
	"steps bands halfDrop": "5a90a8811d9690d5",
	"steps bands brick": "80a9008ff3762a68",
	"steps lines halfDrop": "d84e2f410fa71ec9",
	"plaid gingham straight": "a5f69de768fbc326",
	"plaid gingham halfDrop": "89e493cf2c57a1a1",
	"plaid gingham brick": "b79f2e8ea2fd69c9",
	"plaid tartan halfDrop": "addf2e048a11d711",
	"scales rings straight": "85fb3dbedd14fd58",
	"scales rings halfDrop": "d619855d27376c63",
	"scales rings brick": "405b77e8df8c5ab6",
	"scales flat halfDrop": "51970dd51549612f",
	"arches corners straight": "0ed037627c48bf4f",
	"arches corners halfDrop": "89499d4d5f0b12c3",
	"arches corners brick": "189e780b92b5a818",
	"arches rainbows halfDrop": "49fb94ef6023b0d5",
	"arches rings brick": "f7861b47824b48a4",
	"wash default straight": "0d536d6d2edeb0b7",
	"wash default halfDrop": "92b91d987342772f",
	"wash default brick": "707412b44bfe5d56",
	"bubbles default straight": "a1c19290e0a29c28",
	"bubbles default halfDrop": "4d961064ad7b3c45",
	"bubbles default brick": "053dfa02ac3d4e9f",
	"dots default straight": "f9bdd5936776c2b9",
	"dots default halfDrop": "3ceb2512c9536dfb",
	"dots default brick": "7b790a92213cb3a4",
	"blobs default straight": "43340f36caf897de",
	"blobs default halfDrop": "a7f0b06abb9654f1",
	"blobs default brick": "802e1d57a80f7f69",
	"confetti default straight": "5f5a40a11aec74e2",
	"confetti default halfDrop": "81e75dcc85cb7fb4",
	"confetti default brick": "93f6b8fe7866706c",
	"contours lines straight": "43479a7d23c0379a",
	"contours lines halfDrop": "a48c09b569b07329",
	"contours lines brick": "476c443bc8dcaae3",
	"contours bands halfDrop": "a7593795a41d4f6a",
	"truchet arcs straight": "16c2e4ceded17c1e",
	"truchet arcs halfDrop": "6524eec9a523cd3f",
	"truchet arcs brick": "0b7268e08a84317c",
	"truchet lines halfDrop": "215949055168ea8a",
	"truchet triangles brick": "63c286a42cce9ece",
	"flow even straight": "ce6cc9495fe15083",
	"flow even halfDrop": "273da2f4d178e29a",
	"flow even brick": "1bac2db4d46a511b",
	"flow tapered halfDrop": "7a4a899615db8fd6",
};

describe("what links draw", () => {
	it("is taken again the same way each time", () => {
		const [, picture] = PICTURES[0];
		expect(fingerprintOf(picture)).toBe(fingerprintOf(picture));
	});

	// The fingerprints can't see this: they take ids by order, and Facets strays a surface by its
	// name, made of its edges' ids, when it's drawn.
	it("shades a Facets pattern the same each time it's made", () => {
		const picture: IPatternPicture = {
			settings: { ...DEFAULT_PATTERN, kind: "triangles", coloring: "facets", seed: 4242 },
			grid: DEFAULT_GRID,
			width: 800,
			height: 600,
		};
		const colorsOf = () =>
			JSON.stringify(buildDisplayList(docOfPicture(picture), 0)).match(/#[0-9a-f]{6}/g);
		const first = colorsOf();
		expect(new Set(first).size, "its surfaces stray from each other").toBeGreaterThan(10);
		expect(colorsOf()).toEqual(first);
		// Another throw strays otherwise.
		picture.settings = { ...picture.settings, seed: 4243 };
		expect(colorsOf()).not.toEqual(first);
	});

	it("from version 1 draw as they did, alone and as a grid's tiles", () => {
		for (const [name, pattern, alone, asTile] of VERSION_1_LINKS) {
			expect(fingerprintOf(openedVersion1(pattern, false)), name).toBe(alone);
			expect(fingerprintOf(openedVersion1(pattern, true)), `${name} as a tile`).toBe(asTile);
		}
	});

	it.each([
		[2, VERSION_2_GRIDS],
		[3, VERSION_3_GRIDS],
		[4, VERSION_4_GRIDS],
	])("from version %i keep what their grids throw, from the kinds there were then", (v, grids) => {
		for (const [seed, fingerprint] of grids) {
			const link = Buffer.from(
				JSON.stringify({
					v,
					pattern: { kind: "squares" },
					// A grid that doesn't say which version's kinds it throws throws its own version's.
					grid: { enabled: true, seed },
					width: 800,
					height: 600,
				}),
			).toString("base64url");
			const opened = patternFromLink(link, one("", {})[1]);
			if (!opened) {
				throw new Error("the link didn't open");
			}
			expect(fingerprintOf(opened), `seed ${seed}`).toBe(fingerprint);
			// Copied again, a link of this version, it's still the same grid.
			const again = patternFromLink(patternToLink(opened), one("", {})[1]);
			expect(again && fingerprintOf(again), `seed ${seed} copied`).toBe(fingerprint);
		}
	});

	// Hundreds of pictures: a few seconds here, longer on a slower machine.
	it("stays as it was for this version of the generator", { timeout: 180_000 }, () => {
		const now = Object.fromEntries(
			PICTURES.map(([name, picture]) => [name, fingerprintOf(picture)]),
		);
		if (process.env.FINGERPRINTS) {
			console.log(JSON.stringify(now, null, "\t"));
		}
		expect(
			PATTERN_LINK_VERSION,
			"PATTERN_LINK_VERSION went up: take the fingerprints again for the new version",
		).toBe(FINGERPRINTS_VERSION);
		for (const [name, fingerprint] of Object.entries(now)) {
			expect(
				fingerprint,
				`${name} draws something else now, so links that hold it change: undo that, or raise PATTERN_LINK_VERSION and turn older links' settings into ones that draw as before (see the comment at the top of this file)`,
			).toBe(FINGERPRINTS[name]);
		}
	});

	it("repeats as it did, for each kind that can", { timeout: 60_000 }, () => {
		const now = Object.fromEntries(
			REPEATING.map(([name, picture]) => [name, fingerprintOf(picture)]),
		);
		if (process.env.FINGERPRINTS) {
			console.log(JSON.stringify(now, null, "\t"));
		}
		for (const [name, fingerprint] of Object.entries(now)) {
			expect(
				fingerprint,
				`${name}: links to tiles that repeat draw something else now (see the comment at the top of this file)`,
			).toBe(REPEATING_FINGERPRINTS[name]);
		}
	});

	it("moves as it did, at moments through each moving link's loop", { timeout: 180_000 }, () => {
		const now: Record<string, string> = {};
		for (const [name, held] of MOVING) {
			for (const share of MOMENTS) {
				now[`${name} at ${share}`] = fingerprintOf(movingAt(held, share));
			}
			expect(
				new Set(MOMENTS.map((share) => now[`${name} at ${share}`])).size,
				`${name} doesn't move, so this would see no change to it`,
			).toBeGreaterThan(1);
		}
		if (process.env.FINGERPRINTS) {
			console.log(JSON.stringify(now, null, "\t"));
		}
		for (const [name, fingerprint] of Object.entries(now)) {
			expect(
				fingerprint,
				`${name}: moving links that hold this move or draw otherwise now. Undo that, or raise PATTERN_LINK_VERSION and turn older links into ones that move as before (see the comment at the top of this file)`,
			).toBe(MOVING_FINGERPRINTS[name]);
		}
	});

	it("has a moving link for every setting that takes keyframes", () => {
		const moved = new Set(
			MOVING.flatMap(([, { motion }]) =>
				(motion as { tracks: { property: string }[] }).tracks.map((track) =>
					track.property.startsWith("colors.") ? "colors" : track.property,
				),
			),
		);
		const settings = { ...DEFAULT_PATTERN, lineColor: "#ff0000" };
		const movable = Object.entries(settings)
			.flatMap(([key, value]) =>
				(OWN_KEYS as readonly string[]).includes(key)
					? Object.keys(value as object).map((name) => `${key}.${name}`)
					: [key],
			)
			.filter((key) => [key, `${key}.0`].some((path) => isKeyframable(settings, path)));
		expect(movable.length).toBeGreaterThan(10);
		expect(movable.filter((key) => !moved.has(key))).toEqual([]);
	});
});
