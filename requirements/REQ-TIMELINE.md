# REQ-TIMELINE — Timeline and clip duration

module: M1
source: Editly README, section "Edit spec" (submodule commit pinned in VERSIONS.md)

Scope: how Editly orders clips and computes the duration of each clip and of the whole output.
In this test harness, transitions are disabled (`defaults.transition = null`) unless a clip sets one.

## REQ-TIMELINE-001 Clips play in sequence

Clips in `clips[]` are rendered one after another in array order. With transitions disabled, the
output duration equals the sum of all clip durations, and the content of clip *n* is visible
between the cumulative start and end time of clip *n*.

## REQ-TIMELINE-002 Explicit clip duration

`clips[].duration` (seconds) sets the duration of that clip, regardless of its layers. A video
layer longer than the clip duration is cut; a shorter one is not allowed to extend the clip.

## REQ-TIMELINE-003 Default clip duration

A clip without `duration` and without a video layer lasts `defaults.duration`, which is 4 seconds
by default.

## REQ-TIMELINE-004 Duration from the first video layer

A clip without `duration` that contains a video layer lasts as long as its first video layer
(after `cutFrom`/`cutTo` are applied).

## REQ-TIMELINE-005 Video trimming with cutFrom / cutTo

A video layer with `cutFrom` and/or `cutTo` (seconds) only uses that part of the source video.
`cutFrom` defaults to 0 and `cutTo` defaults to the end of the source.

## REQ-TIMELINE-006 Clip must have at least one layer

A clip whose `layers` array is empty is invalid. Editly must stop with a non-zero exit code and an
error message mentioning that a clip needs at least one layer. No output file is produced.

## REQ-TIMELINE-007 Missing media file

If a video, image or audio layer references a file that does not exist, Editly must stop with a
non-zero exit code.
