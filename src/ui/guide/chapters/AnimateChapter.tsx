import { Kbd } from "#/ui/kit";

import { Topic } from "./chapterParts";

export const AnimateChapter = () => (
	<>
		<Topic title="The loop">
			<p>
				Every document is one loop. Set its <b>Length</b> and <b>FPS</b> (frames per second) at the
				right end of the timeline's bar. <Kbd>Space</Kbd> plays the loop. Playback in the editor is
				as smooth as your screen allows. Turn on <b>Play in whole frames</b> (the film button) to
				preview the loop the way a sprite sheet shows it. GIF and video exports set their own frame
				rate.
			</p>

			<p>
				Changing <b>Length</b> moves every keyframe with it, so a longer loop plays everything
				slower and a shorter one faster. Turn off <b>Stretch keyframes with length</b> (the link
				button beside Length) to keep keyframes at their times and add room after them instead.
				<b>Speed</b>, beside Play, slows all of it down or speeds it up and leaves the keyframes as
				they are. To do that to only a file you export, set <b>Speed</b> in the Export dialog.
			</p>
		</Topic>

		<Topic title="Effects">
			<p>
				The inspector's <b>Effects</b> tab adds motion that loops automatically: pulse, breathe,
				spin, sway, float, wiggle, wave, flowing dashes, a line that draws itself, a hue cycle and
				more. Each effect repeats a whole number of times per loop, so the loop is seamless.
			</p>
		</Topic>

		<Topic title="Keyframes">
			<ol>
				<li>Select a shape and move the playhead to where the change should start.</li>

				<li>
					Press <Kbd>K</Kbd> to keyframe position, rotation and scale, or click the diamond next to
					any property in the inspector.
				</li>

				<li>
					Move the playhead, then change the shape. A property that already has keyframes gets a new
					one each time you change it.
				</li>
			</ol>

			<p>
				The background takes keyframes too. In the document's Background tab, the background color,
				pattern color, cell size and line width each have a diamond, and the timeline lists them
				under <b>Document</b>.
			</p>

			<p>
				The red dot in the timeline is <b>Auto-key</b>. When it is on, every change adds a keyframe,
				even for a property that has none yet.
			</p>

			<p>
				<b>Move along a path.</b> Draw the line to travel (a curve, a circle, anything), select what
				should travel, and in the inspector's <b>Motion</b> tab choose the line by name in{" "}
				<b>Path</b>, or click <b>Pick on canvas</b> beside it and then the line. It rides the line
				once per loop: <b>Laps</b> makes it go round more often,
				<b>Start</b> sets where it begins, <b>Turn with path</b> faces it where it's going,{" "}
				<b>Back and forth</b> sends it to the end and home again. A shape rides by its origin, a
				group as one by its middle. No keyframes are made: reshape, move or animate the line and
				what rides it goes along. Hide the line to show only the motion. <b>Pace</b> is <b>Even</b>{" "}
				all along the line, or <b>By points</b>: the same time between each pair of the line's
				points, so points set closer together slow it down. <b>Ease</b> paces each trip along the
				line: slow at its ends, or by a curve of your own. <b>Leave a trail</b>, in the <b>Trail</b>{" "}
				section, draws the stretch of the path just behind it, tapered and fading, as a comet's tail
				or a streak of light. <b>Offset</b> rides it beside the line, and dragging it on the canvas
				slides it along the line. <b>Path</b> lists every line by name, with a search, to choose one
				without clicking it. To take it off its line, hold <Kbd>Ctrl</Kbd> while dragging it, or
				press <b>Release</b>: it stays where it is.
			</p>

			<p>
				<b>Animation → Add motion</b> (Shift+K, or the panel's <b>Motion</b> tab) shows your own
				drawing moving in many ways at once: drawn line by line, popping up part by part, dropping
				in, catching the light. Pick one and it plays large on the canvas. <b>Length</b>,{" "}
				<b>Amount</b>, <b>Order</b> (which parts go first) and <b>Parts</b> (what moves by itself)
				shape it, and <b>Goes out</b> says whether it leaves again before the loop starts over or
				stays, to be exported to play once. It's put on the whole drawing or on what's selected, and{" "}
				<b>Add another</b> joins one that comes in with one that stays alive. What you get is
				ordinary keyframes and effects, to change as you like. The same command is then{" "}
				<b>Change motion</b>: it makes them anew from other settings, and asks first where you
				changed them by hand. Keyframes you made yourself are left alone. A text that moves letter
				by letter stays a text: double-click a letter, or press <b>Edit text</b>, to change its
				words, and the new letters move as the old ones did.
			</p>

			<p>
				Drag across the lanes to select keyframes, then drag one to move them all. Hold{" "}
				<Kbd>Alt</Kbd> while dragging and they stretch instead, about the far end of what's
				selected: two seconds of motion become three. <b>Animation → Reverse keyframes</b> plays the
				selected ones backwards, and <b>Repeat keyframes to loop end</b> copies them again and again
				until the loop is full.
			</p>

			<p>
				Fills and stroke colors are keyframed whole. Set a color at one keyframe and a gradient at
				the next and the fill blends between them; so do two gradients or two patterns of a kind. A
				selected surface's own fill has a keyframe button too.
			</p>
		</Topic>

		<Topic title="Animating points">
			<p>
				Points have keyframes too. Edit a shape's points and press <Kbd>K</Kbd> to keyframe their
				positions. Move the playhead, then drag the points. The shape morphs between the keyframes.
			</p>
		</Topic>

		<Topic title="The timeline">
			<ul>
				<li>Drag on the ruler to move the playhead. A click on a track moves it there too.</li>

				<li>
					Click a keyframe to select it (<Kbd>Shift</Kbd>-click adds to the selection), or drag
					across the tracks to box several. Drag one to move all the selected ones in time.{" "}
					<Kbd>Delete</Kbd> removes them.
				</li>

				<li>
					<Kbd>Ctrl+C</Kbd> copies the selected keyframes and <Kbd>Ctrl+V</Kbd> pastes them with the
					first at the playhead. With another shape selected, they are pasted onto that shape.
				</li>

				<li>
					<b>Ease</b> sets how the selected keyframes move to the next ones: at a constant speed,
					with a smooth start and stop, with a bounce, or with a hold until the next keyframe.{" "}
					<b>Custom curve</b> opens a graph of progress over time with two handles to shape it.
				</li>

				<li>
					With <b>Stretch keyframes with length</b> off, keyframes past the end of a shortened loop
					can't play. <b>Fit keyframes</b>, shown next to Length, squeezes every keyframe into the
					loop.
				</li>

				<li>
					The timeline lists the selected shapes; with nothing selected, every shape that moves.{" "}
					<b>Show all shapes</b>, beside the search, lists them all whatever is selected. The arrow
					on a shape's row folds its tracks away, and the search finds shapes and tracks by name.
				</li>

				<li>
					<Kbd>,</Kbd> and <Kbd>.</Kbd> step one frame back and forward.
				</li>
			</ul>
		</Topic>
	</>
);
