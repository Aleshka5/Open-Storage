## Status

Accepted.

## Decision

A voice note phrase `text` is the whole utterance so far: words committed from earlier windows, plus the current right-edge hypothesis. `partial` and `final` each send that one string. The client replaces it.

The PCM buffer stays one window (10 s left, 2 s chunk, 2 s right). The session does not keep the recording. A word is committed when its end is at or before the window end minus the 2 s right context, and its start is at or after audio already committed. A committed word is not revised. Word times are relative to the window and are mapped by the window start (received audio minus the window length).

`final` decodes the tail once with 2 s of silence after it and commits every word that ends inside the real audio. The silence is not audio and does not extend `end_ms`. An empty hypothesis does not clear committed text.

## Rejected

Keeping the whole PCM and decoding it on stop. Session memory would grow with the note. The window bound exists so it does not.

Stitching the phrase by string overlap between windows. A revised tail and a repeated word are not a reliable cut.

## Cost

Each partial still decodes one window. The model returns word times for that window. The worker keeps the committed words, not the samples.

## Risk

A word time in the wrong region commits too early or leaves a gap. A committed word is not revised. Silence on `final` can draw a word; a word that ends in the pad is not part of the phrase.
