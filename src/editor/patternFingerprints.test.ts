import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/displayList";
import { isKeyframable, settingsAt } from "#/doc/patternMotion";
import { DEFAULT_PATTERN, PATTERN_KINDS, randomPattern } from "#/doc/patterns";
import { PaintSchema, type TEase } from "#/doc/schema";

import { PATTERN_EXAMPLES } from "./patternExamples";
import {
	DEFAULT_GRID,
	docOfPicture,
	type IPatternPicture,
	PATTERN_LINK_VERSION,
	patternFromLink,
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
	"splinters seed 1": "5407b775651a932f",
	"splinters seed 4242": "7368c59bed226024",
	"splinters - gradient": "5407b775651a932f",
	"splinters - palette": "13cc8946cc42a950",
	"splinters - tiled": "9d03f07806255f9d",
	"splinters - facets": "893914c6716c9745",
	"splinters marks mixed": "5407b775651a932f",
	"splinters gradient linear": "550aec85d6671f71",
	"splinters gradient radial": "594da35c859daf28",
	"splinters gradient conic": "b7ef0fa890bf2a8e",
	"splinters gradient spiral": "31c80014ccdbd208",
	"splinters lines solid": "fe4e0c21c535947c",
	"splinters lines dashed": "1971477ae9b3a7b8",
	"splinters lines dotted": "29e2da306a6f5910",
	"splinters shares gradient": "4fd26312d9fe442e",
	"splinters shares palette": "fd2d64e8d66f1a7e",
	"splinters shares tiled": "9d03f07806255f9d",
	"splinters shares facets": "893914c6716c9745",
	"splinters ends low": "2ce9be099cd7e1eb",
	"splinters ends high": "b0d19f331f8b1f2f",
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
	"truchet triangles gradient": "d74f14608c65ff81",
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
	"grid seed 1": "66acb78f74877561",
	"grid seed 7": "356323bffebc4bb8",
	"grid seed 99": "60e2f27087d815be",
	"random seed 3": "48d40c917b9048c3",
	"random seed 1234": "8782b8b71f4045c3",
	"random seed 777": "fbed1625be67c9de",
	"random seed 31337": "d33d0dae72f769a1",
};

/** The fingerprints were taken at this version: a new version needs new ones. */
const FINGERPRINTS_VERSION = 2;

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
	[
		"truchetHalvesColor",
		{
			...VERSION_1_BASE,
			kind: "truchet",
			variant: "triangles",
			hasLines: true,
			lineColor: "#ff0000",
		},
		"ff9b775312a25a49",
		"df11aadb2af5076f",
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
	"kind splinters at 0.15": "0aadbfd82d1c8fdd",
	"kind splinters at 0.4": "4660a5405149267c",
	"kind splinters at 0.85": "0aadbfd82d1c8fdd",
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

	// Hundreds of pictures: a few seconds here, longer on a slower machine.
	it("stays as it was for this version of the generator", { timeout: 60_000 }, () => {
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

	it("moves as it did, at moments through each moving link's loop", { timeout: 60_000 }, () => {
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
				(motion as { tracks: { property: string }[] }).tracks.map(
					(track) => track.property.split(".")[0],
				),
			),
		);
		const settings = { ...DEFAULT_PATTERN, lineColor: "#ff0000" };
		const movable = Object.keys(settings).filter((key) =>
			[key, `${key}.0`].some((path) => isKeyframable(settings, path)),
		);
		expect(movable.length).toBeGreaterThan(10);
		expect(movable.filter((key) => !moved.has(key))).toEqual([]);
	});
});
