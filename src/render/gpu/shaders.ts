import { MOST_STOPS, RAMP_SIZE, TOUCH } from "./encode";

/** What the graphics card runs. Colors go out times how much there is of them, as a canvas mixes them. */

/** Works out a paint at a place: its color, or a gradient's there, or grain's. */
const PAINT = `
uniform int uKind;
uniform float uOpacity;
uniform vec4 uAt;
uniform vec3 uInverse[2];
uniform int uStops;
uniform float uOffsets[${MOST_STOPS}];
uniform vec4 uColors[${MOST_STOPS}];
uniform sampler2D uTile;
uniform vec2 uTileSize;
uniform sampler2D uRamps;
uniform float uRamp;
in vec2 vPlace;

vec4 paint() {
	if (uKind == 0) {
		return vec4(uColors[0].rgb * uColors[0].a, uColors[0].a) * uOpacity;
	}
	vec2 p = vec2(dot(uInverse[0], vec3(vPlace, 1.0)), dot(uInverse[1], vec3(vPlace, 1.0)));
	if (uKind == 4) {
		return texture(uTile, p / uTileSize) * uOpacity;
	}
	float t;
	if (uKind == 1) {
		vec2 way = uAt.zw - uAt.xy;
		t = dot(p - uAt.xy, way) / max(dot(way, way), 1e-9);
	} else if (uKind == 2) {
		t = distance(p, uAt.xy) / uAt.z;
	} else {
		vec2 from = p - uAt.xy;
		t = fract((atan(from.y, from.x) - uAt.z) / 6.283185307179586);
	}
	if (uRamp >= 0.0) {
		float along = (clamp(t, 0.0, 1.0) * ${RAMP_SIZE - 1}.0 + 0.5) / ${RAMP_SIZE}.0;
		return texture(uRamps, vec2(along, uRamp)) * uOpacity;
	}
	vec4 color = uColors[0];
	for (int i = 1; i < uStops; i++) {
		if (t < uOffsets[i - 1]) {
			break;
		}
		float gap = uOffsets[i] - uOffsets[i - 1];
		color = mix(uColors[i - 1], uColors[i], gap > 0.0 ? clamp((t - uOffsets[i - 1]) / gap, 0.0, 1.0) : 1.0);
	}
	return vec4(color.rgb * color.a, color.a) * uOpacity;
}
`;

const HEAD = "#version 300 es\nprecision highp float;\nprecision highp int;\n";

/** Places as they are, in the document's px. */
export const PLACES = [
	`${HEAD}
uniform vec3 uView[2];
layout(location = 0) in vec2 aPlace;
out vec2 vPlace;
void main() {
	vPlace = aPlace;
	vec3 p = vec3(aPlace, 1.0);
	gl_Position = vec4(dot(uView[0], p), dot(uView[1], p), 0.0, 1.0);
}`,
	`${HEAD}${PAINT}
out vec4 color;
void main() {
	color = paint();
}`,
] as const;

/** A box from one corner to the other, with no numbers of its own. */
export const BOXES = [
	`${HEAD}
uniform vec3 uView[2];
uniform vec4 uBox;
out vec2 vPlace;
void main() {
	vPlace = mix(uBox.xy, uBox.zw, vec2(gl_VertexID & 1, gl_VertexID >> 1));
	vec3 p = vec3(vPlace, 1.0);
	gl_Position = vec4(dot(uView[0], p), dot(uView[1], p), 0.0, 1.0);
}`,
	PLACES[1],
] as const;

/** Level lines: each its two ends across and how far down. */
export const ROWS = [
	`${HEAD}
uniform vec3 uView[2];
uniform float uHalf;
layout(location = 0) in vec3 aRow;
out vec2 vPlace;
void main() {
	vPlace = vec2((gl_VertexID & 1) == 0 ? aRow.x : aRow.y, aRow.z + ((gl_VertexID >> 1) == 0 ? -uHalf : uHalf));
	vec3 p = vec3(vPlace, 1.0);
	gl_Position = vec4(dot(uView[0], p), dot(uView[1], p), 0.0, 1.0);
}`,
	PLACES[1],
] as const;

/**
 * Marks from the sheet they're drawn on once (`markSheet.ts`). Each is put on whole pixels, from
 * the one of its drawings that lies nearest to where it is within a pixel, read as far from that
 * as is left: rounded instead, marks a little apart would be darker here and lighter there.
 */
export const MARKS = [
	`${HEAD}
uniform vec3 uPixels[2];
uniform vec2 uSize;
uniform vec2 uCell;
uniform vec2 uCorner;
uniform float uSteps;
uniform vec2 uSheet;
layout(location = 0) in vec2 aPlace;
out vec2 vPlace;
out vec2 vSheet;
void main() {
	vec3 p = vec3(aPlace, 1.0);
	vec2 at = vec2(dot(uPixels[0], p), dot(uPixels[1], p)) - uCell * 0.5;
	vec2 stepped = floor(at * uSteps + 0.5);
	vec2 whole = floor(stepped / uSteps);
	vec2 part = stepped - whole * uSteps;
	vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * uCell;
	vPlace = aPlace;
	vSheet = (uCorner + part * uCell + corner - (at - stepped / uSteps)) / uSheet;
	gl_Position = vec4((whole + corner) / uSize * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`,
	`${HEAD}${PAINT}
uniform sampler2D uMarks;
in vec2 vSheet;
out vec4 color;
void main() {
	color = paint() * texture(uMarks, vSheet).a;
}`,
] as const;

/** Round marks and boxes, worked out for each pixel, as what grows from frame to frame needs. */
export const SHAPES = [
	`${HEAD}
uniform vec3 uPixels[2];
uniform vec2 uSize;
uniform vec2 uReach;
layout(location = 0) in vec2 aPlace;
out vec2 vPlace;
out vec2 vFrom;
void main() {
	vec3 p = vec3(aPlace, 1.0);
	vec2 at = vec2(dot(uPixels[0], p), dot(uPixels[1], p));
	vFrom = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0) * (uReach + 1.0);
	vPlace = aPlace;
	gl_Position = vec4((at + vFrom) / uSize * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`,
	`${HEAD}${PAINT}
uniform vec2 uReach;
uniform int uShape;
in vec2 vFrom;
out vec4 color;
void main() {
	float cover;
	if (uShape == 0) {
		cover = clamp(uReach.x + 0.5 - length(vFrom), 0.0, 1.0) * min(uReach.x * 2.0, 1.0);
	} else if (uShape == 1) {
		vec2 span = clamp(vFrom + 0.5, -uReach, uReach) - clamp(vFrom - 0.5, -uReach, uReach);
		cover = span.x * span.y;
	} else {
		cover = clamp((uReach.x - abs(vFrom.x) - abs(vFrom.y)) * 0.70710678 + 0.5, 0.0, 1.0);
	}
	color = paint() * cover;
}`,
] as const;

/**
 * Fine lines, how much of each pixel they cover worked out for it. Where two pieces meet, a pixel
 * is the one's or the other's by which side it's on of the line halfway between them, so none is
 * left out or covered twice.
 */
export const FINE_LINES = [
	`${HEAD}
uniform vec3 uPixels[2];
uniform vec2 uSize;
uniform float uHalf;
layout(location = 0) in vec3 aBefore;
layout(location = 1) in vec3 aFrom;
layout(location = 2) in vec3 aTo;
layout(location = 3) in vec3 aAfter;
out vec2 vPlace;
out vec2 vAt;
flat out float vLong;
flat out ivec2 vRounds;
flat out vec4 vSides;
vec2 onto(vec3 place) {
	return vec2(dot(uPixels[0], vec3(place.xy, 1.0)), dot(uPixels[1], vec3(place.xy, 1.0)));
}
/** The way halfway between this piece's (1, 0) and another's, both as this one lies. */
vec2 between(vec2 other, vec2 along) {
	float far = length(other);
	if (far < 1e-4) {
		return vec2(1.0, 0.0);
	}
	vec2 way = vec2(dot(other, along), dot(other, vec2(-along.y, along.x))) / far + vec2(1.0, 0.0);
	return dot(way, way) < 1e-4 ? vec2(1.0, 0.0) : way;
}
void main() {
	vec2 one = onto(aFrom);
	vec2 other = onto(aTo);
	vLong = distance(one, other);
	int from = int(aFrom.z);
	int to = int(aTo.z);
	int joins = ${TOUCH.line | TOUCH.comesFrom};
	if ((to & ${TOUCH.line}) == 0 || vLong < 1e-4) {
		gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
		return;
	}
	vec2 along = (other - one) / vLong;
	bool joinsBefore = (from & joins) != 0;
	bool joinsAfter = (int(aAfter.z) & joins) != 0;
	vSides = vec4(
		joinsBefore ? between(one - onto(aBefore), along) : vec2(0.0),
		joinsAfter ? between(onto(aAfter) - other, along) : vec2(0.0)
	);
	vRounds = ivec2(
		joinsBefore || (from & ${TOUCH.isRound}) != 0,
		joinsAfter || (to & ${TOUCH.isRound}) != 0
	);
	float past = uHalf + 1.0;
	vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
	vAt = vec2(mix(-past, vLong + past, corner.x), mix(-past, past, corner.y));
	vec2 p = one + along * vAt.x + vec2(-along.y, along.x) * vAt.y;
	vPlace = mix(aFrom.xy, aTo.xy, corner.x);
	gl_Position = vec4(p / uSize * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`,
	`${HEAD}${PAINT}
uniform float uHalf;
in vec2 vAt;
flat in float vLong;
flat in ivec2 vRounds;
flat in vec4 vSides;
out vec4 color;
void main() {
	vec2 past = vAt - vec2(vLong, 0.0);
	if (
		dot(vAt, vSides.xy) < 0.0 ||
		(vSides.zw != vec2(0.0) && dot(past, vSides.zw) >= 0.0) ||
		(vAt.x < 0.0 && vRounds.x == 0) ||
		(past.x >= 0.0 && vRounds.y == 0)
	) {
		discard;
	}
	float off = vAt.x < 0.0 ? length(vAt) : past.x > 0.0 ? length(past) : abs(vAt.y);
	color = paint() * (clamp(off + uHalf, -0.5, 0.5) - clamp(off - uHalf, -0.5, 0.5));
}`,
] as const;

/** A picture put down again: as it is, half the size, or tinted. */
export const PICTURES = [
	`${HEAD}
uniform vec4 uOnto;
uniform vec4 uFrom;
out vec2 vFrom;
void main() {
	vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
	vFrom = mix(uFrom.xy, uFrom.zw, corner);
	gl_Position = vec4(mix(uOnto.xy, uOnto.zw, corner), 0.0, 1.0);
}`,
	`${HEAD}
uniform sampler2D uPicture;
uniform float uOpacity;
uniform vec4 uTint;
in vec2 vFrom;
out vec4 color;
void main() {
	vec4 there = texture(uPicture, vFrom);
	color = (uTint.a > 0.0 ? vec4(uTint.rgb * uTint.a, uTint.a) * there.a : there) * uOpacity;
}`,
] as const;

/** A picture mixed in as overlay, which goes by what's under it (`uUnder`): in place of that. */
export const OVERLAY = [
	PICTURES[0],
	`${HEAD}
uniform sampler2D uPicture;
uniform sampler2D uUnder;
uniform float uOpacity;
in vec2 vFrom;
out vec4 color;
void main() {
	vec4 there = texture(uPicture, vFrom) * uOpacity;
	vec4 under = texture(uUnder, vFrom);
	vec3 dark = 2.0 * there.rgb * under.rgb;
	vec3 light = there.a * under.a - 2.0 * (under.a - under.rgb) * (there.a - there.rgb);
	vec3 mixed = mix(dark, light, step(under.a, 2.0 * under.rgb));
	color = vec4(
		mixed + there.rgb * (1.0 - under.a) + under.rgb * (1.0 - there.a),
		there.a + under.a * (1.0 - there.a)
	);
}`,
] as const;

/** A blur along one way; two of them, across and down, are a round one. */
export const BLUR = [
	PICTURES[0],
	`${HEAD}
uniform sampler2D uPicture;
uniform vec2 uWay;
uniform float uSpread;
uniform vec4 uWithin;
in vec2 vFrom;
out vec4 color;
void main() {
	int reach = int(ceil(uSpread * 3.0));
	float whole = 1.0;
	vec4 sum = texture(uPicture, vFrom);
	for (int i = 1; i <= reach; i++) {
		float much = exp(-0.5 * float(i * i) / (uSpread * uSpread));
		vec2 one = vFrom + uWay * float(i);
		vec2 other = vFrom - uWay * float(i);
		whole += much * 2.0;
		if (all(greaterThan(one, uWithin.xy)) && all(lessThan(one, uWithin.zw))) {
			sum += texture(uPicture, one) * much;
		}
		if (all(greaterThan(other, uWithin.xy)) && all(lessThan(other, uWithin.zw))) {
			sum += texture(uPicture, other) * much;
		}
	}
	color = sum / whole;
}`,
] as const;
