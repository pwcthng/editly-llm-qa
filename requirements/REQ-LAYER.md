# REQ-LAYER — Layer types and stacking

module: M3
source: Editly README, section "Layer types" (submodule commit pinned in VERSIONS.md)

## REQ-LAYER-001 fill-color layer

A `fill-color` layer fills the whole frame with `color` for the duration of the clip.

## REQ-LAYER-002 image layer

An `image` layer shows a still image for the duration of the clip, resized according to
`resizeMode` (same semantics as video layers).

## REQ-LAYER-003 title layer

A `title` layer renders `text` in `textColor` (default white) at `position` (default center) on top
of the layers below it. The background behind the text stays visible.

## REQ-LAYER-004 Layer stacking order

Layers within a clip are drawn in array order: the last layer is on top. An opaque full-frame layer
hides every layer before it.

## REQ-LAYER-005 Unknown layer type

A layer with an unknown `type` is invalid and Editly must exit with a non-zero exit code.
