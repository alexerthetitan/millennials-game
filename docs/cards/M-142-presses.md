# Choices and presses in glass (M-142)

One look for everything that is chosen or pressed in the story moments: `shared/press.ts` and `shared/press.css`. A scene passes its words and the kind of press, nothing else. The look (Xer, 2026-12-26, inspired by Until Dawn): no boxes; a small disc of glass, a thin line round it, a short English word below.

- `createWays`: two words, left and right, each a disc with its time as a line round it (red under 30 %). Chosen: lit. Not chosen: faint.
- `createPress`, one button, `kind`:
  - `ring`: ONE press, when the ring has closed on it (every `do: 'press'` of a chase).
  - `hold`: held down; lit, and it fills all round (`do: 'hold'`).
  - `tap`: fast, again and again; two echoes beat round it (a `Moment`: the door, the insects).
  - `hit`: lit. `miss`: the glass is cracked. `missed` (the tick of the latest one missed) keeps the crack for half a second, fading, also while the next ring already closes.
- `createTube`: who pulls harder; light is theirs, red is his.
- Colours: navy, and dark red smoked glass under `.horror` (act 3), on phone and TV alike. `.no-blur` (client/blur.ts, a phone under 50 fps): the same without the blur, a little more tint.
- `.watch` on the box: smaller and in the middle, for the TV and whoever only watches.

It knows nothing of rules: when a press counts is in `server/chase.ts`, `server/moment.ts`, `server/door.ts`; what is sent is in `chasebar.ts` and `momentbar.ts`. The whole page is still the button (a choice: its left and right half).

Words and button of a chase show only with their film picture (`.in-moment`, `.monitor.film`: chase.css), never over the picture before the cut. So a chase must have a picture: one without (`shotOf` gives none) would show no words.

Words are English, one or two, simple, and do not give away which choice is right. Fast tapping is always TAP. A laptop's key stands in the disc.

## What a scene sets
- Its words in `chaseWords` (choices and presses) and, for a chase, its parts in the chases file: `choose`, `press`, `hold`. Nothing about looks.
- A film picture (`stand`): without one the words stay hidden.
- A fast tapping moment: its kind in `MomentKind` and its word (`controls.…: 'TAP'`) in the `words` given to `createMomentBar` in client/play.ts.

## Taking it over in another branch
A chase written as data (`chases.ts`, `chases-act1.ts` …) needs nothing: join `card/m-142` (or main once it is in) and it is there. Conflicts can only be in these files:
- `shared/chasebar.ts`: keep this one (M-131's `const mark = …` is in it already). Your extra classes or `innerHTML` go.
- `shared/momentbar.ts`: keep this one, with your changes to which moment is drawn (M-115a: `any?.chase`; M-129: `own`, `brush`).
- `shared/moment.css`, `shared/chase.css`: rules for `.bar`, `b`, `.ways`, `.press` are gone; the parts are now `.g-tube`, `.g-press`, `.g-ways`. M-129's `.moment.own b { pointer-events: auto }` becomes `.moment.own .g-press b`, its `.bar` colour goes.
