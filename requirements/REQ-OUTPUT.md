# REQ-OUTPUT — Output format, size, frame rate and resizing

module: M2
source: Editly README, sections "Parameters" and "Resize modes" (submodule commit pinned in VERSIONS.md)

## REQ-OUTPUT-001 Explicit width and height

When both `width` and `height` are given, the output video has exactly that size.

## REQ-OUTPUT-002 Explicit frame rate

When `fps` is given, the output video has that frame rate, even if source videos use another frame
rate.

## REQ-OUTPUT-003 Default frame rate

When `fps` is not given, the output uses the frame rate of the first video layer in the edit; if the
edit contains no video, the frame rate is 25. GIF output defaults to 10 fps.

## REQ-OUTPUT-004 Default size from the first video

When neither `width` nor `height` is given and the edit contains a video, the output has the size of
the first video.

## REQ-OUTPUT-005 Width only

When only `width` is given, the height is derived from the aspect ratio of the first video and
rounded to an even number. If there is no video, the output is square (`height = width`).

## REQ-OUTPUT-006 Default size without video

When no size is given and there is no video, the output is 640x640.

## REQ-OUTPUT-007 Resize mode contain

`resizeMode: "contain"` scales the media to fit entirely inside the frame while keeping its aspect
ratio; the uncovered area is black.

## REQ-OUTPUT-008 Resize mode cover

`resizeMode: "cover"` scales the media to fill the whole frame while keeping its aspect ratio; parts
of the media are cropped.

## REQ-OUTPUT-009 Resize mode stretch

`resizeMode: "stretch"` scales the media to exactly the frame size, ignoring its aspect ratio, so the
whole frame is covered.

## REQ-OUTPUT-010 GIF output

When the output path ends with `.gif` (`outFormat: "gif"` in test cases), Editly writes an animated
GIF with the requested size.
