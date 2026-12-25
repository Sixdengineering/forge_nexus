# Visual and motion review checklist

Mark each item Pass, Fail or Not checked, with the capture that shows it. "Not checked" is not a pass.

## Captures
- [ ] Real browser captures at 1920x1080, 1280x720 and 390x844
- [ ] Video of every changed motion, forwards and backwards (or state that motion is unverified)
- [ ] One capture with reduced motion on

## Picture
- [ ] One clear subject; the eye finds it within about three seconds
- [ ] Lighting separates machinery from background; no crushed blacks on metal
- [ ] Composition leaves deliberate space for text
- [ ] Headline and body text readable over the brightest frame behind them
- [ ] Labels do not collide, clip or cover the subject

## Movement
- [ ] Camera path is continuous; no jumps, roll or clipping through geometry
- [ ] Acceleration and settling feel natural; nothing moves after input stops
- [ ] Scrolling back returns the same frames
- [ ] Timing matches DESIGN.md
- [ ] Every press, hover and selection has immediate feedback

## Access and behaviour
- [ ] Keyboard completes the journey and can leave it
- [ ] Touch can scroll past the 3D view
- [ ] Skip, Back and Explore freely work from every chapter
- [ ] Focus is visible and moves sensibly on chapter change
- [ ] Status is shown with icon and word, not colour alone
- [ ] "Simulated data" visible wherever values or status appear
- [ ] Simulation time and readings are unaffected by camera or scroll

## Health
- [ ] No console errors or warnings after a clean restart
- [ ] No new external requests
- [ ] Frame time, draw calls and download compared with the previous milestone on the same setup

## Example finding
`Fail - Movement - chapter 04, 390x844: target spline overshoots past the coiler at progress 0.92 (video 0:14). Fix: add a key pose at 0.88.`
