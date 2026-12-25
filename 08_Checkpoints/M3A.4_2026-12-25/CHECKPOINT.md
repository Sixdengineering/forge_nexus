# M3A.4 — F4 inspection
Reframed the stand and bearing, adjusted metal lighting, preserved the strip glow and softened the desktop background within a framebuffer budget. Phones retain dimming. The temperature label opens the bearing view. Both charts use consistent threshold colours.

Production build and 21 unit tests passed. Targeted Chromium checks used software WebGL and reduced motion. Verified GLB loading, label to bearing, pause, return to line, desktop chart fit and controls at 320 and 390 px emulated widths. Updated inspection script passed syntax check. Full browser regression, physical phones, normal motion and GPU timings remain unverified.

Revert this milestone commit to roll back. No deployment or Blender asset changes.

Verified locally after applying (RTX 5080, headless Edge): build, unit 21/21, inspection 27/27, simulation UI 107/107, line 74/74. Homepage suite and GPU timings not run.
