# REQ-TRANSITION — Transitions between clips

module: M4
source: Editly README, sections "Parameters" and "Transition types" (submodule commit pinned in VERSIONS.md)

## REQ-TRANSITION-001 Transition at the end of a clip

`clips[].transition = { name, duration }` blends the end of that clip into the start of the next one.
The two clips overlap for `duration` seconds, so the total output duration is the sum of clip
durations minus the sum of transition durations.

## REQ-TRANSITION-002 Disabling transitions

`transition: null` disables the transition; clips are concatenated without overlap.

## REQ-TRANSITION-003 Last clip

A transition set on the last clip has no effect on the output duration.

## REQ-TRANSITION-004 Transition duration clamping

A transition longer than half of either neighbouring clip is shortened so that no clip is fully
consumed by transitions.

## REQ-TRANSITION-005 Transition content

At the midpoint of a `fade` transition between two solid colors, the frame is a blend of both
colors; outside the transition window each clip shows its own color.
