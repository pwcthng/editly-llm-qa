# REQ-AUDIO — Audio tracks and volume

module: M5
source: Editly README, sections "Parameters", "Arbitrary audio tracks" and "Audio" examples
(submodule commit pinned in VERSIONS.md)

Note: when two or more audio streams are mixed, Editly uses ffmpeg `amix`, which lowers each input
level. Tests should check audibility, silence and tone frequency rather than exact dB values.

## REQ-AUDIO-001 No audio sources means no audio stream

When `keepSourceAudio` is false (default), and there is no `audioFilePath`, no `audioTracks` and no
audio layer, the output has no audio stream.

## REQ-AUDIO-002 keepSourceAudio

With `keepSourceAudio: true`, audio of video layers is kept in the output, aligned with the clip
where the video appears. Clips without audio are silent during their time span.

## REQ-AUDIO-003 Background audio file

`audioFilePath` adds an audio track for the whole video, starting at 0. The audio is cut to the
video duration; the output duration does not change.

## REQ-AUDIO-004 Loop background audio

With `loopAudio: true`, a background audio file shorter than the video is repeated until the end of
the video. Without it, the remaining time is silent.

## REQ-AUDIO-005 Arbitrary audio tracks with start offset

Each entry of `audioTracks[]` is mixed into the output starting at `start` seconds (default 0),
using the part of the file between `cutFrom` and `cutTo`. Before `start` the track is silent.

## REQ-AUDIO-006 Output volume

`outputVolume` scales the final mixed audio (e.g. `0` mutes it, `0.5` halves the amplitude) when
audio tracks are mixed.

## REQ-AUDIO-007 Mix volume

`mixVolume` on an audio track or layer, and `clipsAudioVolume` for clip audio, set the relative
weight of that stream in the mix. A weight of 0 removes the stream from the audible mix.

## REQ-AUDIO-008 Missing audio file

If `audioFilePath` or an audio track references a file that does not exist, Editly must stop with a
non-zero exit code.
