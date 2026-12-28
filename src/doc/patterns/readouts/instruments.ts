import { type IInstrument, type TInstrument } from "./instrumentParts";
import { APERTURE } from "./instruments/aperture";
import { COIL } from "./instruments/coil";
import { CUBE } from "./instruments/cube";
import { DIAL } from "./instruments/dial";
import { DRUM } from "./instruments/drum";
import { FIELD } from "./instruments/field";
import { FIGURE } from "./instruments/figure";
import { GAUGES } from "./instruments/gauges";
import { GLOBE } from "./instruments/globe";
import { LATTICE } from "./instruments/lattice";
import { LENS } from "./instruments/lens";
import { MERGE } from "./instruments/merge";
import { ORBITS } from "./instruments/orbits";
import { PENDULUM } from "./instruments/pendulum";
import { PHASES } from "./instruments/phases";
import { PUNCH } from "./instruments/punch";
import { RELIEF } from "./instruments/relief";
import { SEEDHEAD } from "./instruments/seedhead";
import { SKY } from "./instruments/sky";
import { SPECTRUM } from "./instruments/spectrum";
import { STRATA } from "./instruments/strata";
import { SWEEP } from "./instruments/sweep";
import { TRACE } from "./instruments/trace";
import { WAKE } from "./instruments/wake";

export const INSTRUMENTS: Record<TInstrument, IInstrument> = {
	field: FIELD,
	trace: TRACE,
	sweep: SWEEP,
	merge: MERGE,
	lattice: LATTICE,
	punch: PUNCH,
	strata: STRATA,
	aperture: APERTURE,
	orbits: ORBITS,
	spectrum: SPECTRUM,
	globe: GLOBE,
	figure: FIGURE,
	drum: DRUM,
	phases: PHASES,
	sky: SKY,
	seedhead: SEEDHEAD,
	lens: LENS,
	pendulum: PENDULUM,
	dial: DIAL,
	wake: WAKE,
	coil: COIL,
	cube: CUBE,
	gauges: GAUGES,
	relief: RELIEF,
};
