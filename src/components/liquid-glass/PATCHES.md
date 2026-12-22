# Local patches to the vendored kit

Everything in this folder is copied verbatim from github.com/bilalgursen/liquid-glass (MIT, commit eb79ea7),
except the changes listed here. Re-apply them after updating the kit. Each is marked `[patch]` in the source.

## engine.ts: link the main shader in the background

**Why.** `createEngine()` linked the large glass fragment shader and asked for `LINK_STATUS` straight away. On
Windows (ANGLE → Direct3D 11), a first visit has no compiled-shader cache, so that one question held the page's
main thread for ~3.7 s. It was measured as a single 4 s long task on `/` and `/contact` with a fresh profile on
an Intel UHD GPU. Repeat visits were fast, because Chrome caches the compiled program.

**What changed.**
- The attribute `a` is bound to location 0 before linking (`bindAttribLocation`), so the setup asks the program nothing.
- When the browser has `KHR_parallel_shader_compile`:
  - the engine flushes once, because its canvas is never on the page and nothing else would start the link;
  - the frame loop polls `COMPLETION_STATUS_KHR` every 120 ms, which does not block;
  - `finishLink()` runs only after the link completes. It checks `LINK_STATUS`, calls `useProgram`, and sets the sampler uniforms and `uFrostPass`.
- Until the link completes, glass hosts keep the kit's own CSS look, because `data-glass-ready` is not set yet.
- Until then, motion still runs: each waiting frame steps every view's springs and the `drive` motion. Without this,
  a slide-to-confirm thumb ignored the finger for the first few seconds of a first visit, and tab pills did not move.
  - Views are stepped only while a pointer or key was used in the last 1.5 s, frame by frame while something moves;
    otherwise the 120 ms poll goes on without stepping them (a view's step can read the page, which is not free). Some glass waits for its first picture and never rests before
    one is drawn: stepping every frame unconditionally held the home page at 20–65% of a core until the link, and
    four test browsers at once pinned the CPU.
  - Wakes a view asks for from inside its step are ignored there, and there is only ever one 120 ms poll timer.
    Before, every outside wake (a scroll, a resize) started a poll chain of its own; on the home page, whose hero
    asks the glass to look again ten times a second, the chains added up to polling on almost every frame.
  - `COMPLETION_STATUS_KHR` itself is asked at most every 120 ms, whatever woke the frame. A scroll wakes the engine
    on every frame, and each question waits on the GPU process: 0.47 s of a 40-step scroll on a first visit.
- If the link fails, the engine retires through the same path as a lost context and stays on the CSS look.
- Without the extension, the original synchronous path runs unchanged.

**Effect, measured on the same machine.**
- First-visit main-thread blocking drops from ~4100 ms to ~140 ms.
- On a first visit, WebGL glass takes over a few seconds later.
- On repeat visits, WebGL glass draws ~0.4 s after navigation.
