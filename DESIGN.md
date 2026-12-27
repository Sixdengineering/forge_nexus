# FORGE NEXUS — master design direction

**Status:** proposed in M1D (2026-12-24), awaiting product architect approval. Nothing in this document has changed the website.
**Precedence:** owner and architect decisions, then `PROJECT_BRIEF.md`, then this file, then any third-party design skill.

Every item is marked **[Built]** (in the running website today) or **[Proposed]** (not implemented).

**Direction:** cinematic industrial realism with premium editorial typography and restrained technical UI. It should feel like an interactive industrial documentary with a working digital twin.

## A. Brand

**FORGE NEXUS** — cinematic, intelligent, precise, industrial, confident, premium, immersive.

| Trait | In practice |
|---|---|
| Cinematic | One subject per screen, composed light, slow and deliberate movement |
| Intelligent | The interface says what matters now and why |
| Precise | Exact labels, units, IDs; annotations touch what they describe |
| Industrial | Real material behaviour, honest proportions, no sci-fi |
| Confident | Few words, one clear action |
| Premium | Space, type discipline, no decoration that does no work |
| Immersive | The plant fills the screen; chrome recedes |

Voice: plain, short, active. Never claim real data, a real plant, prediction or diagnosis. **[Built]** "Simulated Data" badge and fictional-plant caption.

## B. Colour

### Proposed tokens, compared with what is built

| Role | Proposed | Built today | Change |
|---|---|---|---|
| Deep background | `#080D14` | `#080D14` | none |
| Secondary background | `#101923` | `#0F1A29` / gradient `#17263A` | slightly more neutral |
| Panel surface | `#15212D` | `#101D2D` | lighter, more neutral |
| Primary text | `#F4F5F2` | `#F5F3EE` (ivory) | less warm |
| Secondary text | `#A6B4C3` | `#C3CCD8` body, `#8291A3` muted | two levels merged into one |
| Interactive cyan | `#47D7FF` | `#42D4FF` | minimal |
| Heated steel / brand accent | `#FF8524` | `#FF8A24` | minimal |
| Warning amber | `#FFB547` | `#FFB020` | softer |
| Critical red | `#FF5353` | `#E34D57` / `#FF6B74` | one red instead of two |
| Healthy green | `#48D597` | `#4FD18B` | minimal |
| Offline grey | `#84909E` | `#A7B1BF`, `#8B96A5`, `#5F6875` (3D) | one grey instead of three |

The M1A palette was approved by the owner. These are **proposed changes only** and need approval before use.

### Contrast (WCAG 2.x, calculated, not yet seen on screen)

| Colour on → | Deep | Secondary | Panel |
|---|---|---|---|
| Primary text | 17.80 | 16.19 | 14.91 |
| Secondary text | 9.22 | 8.38 | 7.72 |
| Cyan | 11.53 | 10.49 | 9.66 |
| Orange | 8.01 | 7.28 | 6.71 |
| Amber | 11.09 | 10.08 | 9.28 |
| Red | 6.14 | 5.58 | 5.14 |
| Green | 10.43 | 9.48 | 8.73 |
| Offline grey | 6.00 | 5.45 | 5.02 |

All pass 4.5:1 for normal text on these three solid surfaces. Dark `#080D14` text on cyan is 11.53 and on orange 8.01. Text over imagery, translucent panels or the 3D canvas must be measured on the brightest frame behind it.

### Rules
- **Cyan:** interaction, focus and selection only.
- **Amber:** warnings. **Red:** critical. **Green:** healthy. **Grey:** offline, unavailable, stopped.
- **Orange:** physical heat and brand accents. It is close in hue to amber, so a warning always also carries an icon, a word and a frame or marker, and heat never gets a warning icon.
- Never colour alone for status. **[Built]** icon and word chips; health separate from operating state.

## C. Typography

| Use | Proposed | Built today |
|---|---|---|
| Cinematic headings | Premium editorial serif | System serif stack (Sitka, Windows only) |
| Navigation, body, controls | Clean technical sans | Segoe UI Variable |
| Telemetry | Monospace or tabular numerals | Tabular numerals in readings and clock |

- **[Proposed]** Ship fonts locally with their licence files so every platform looks the same. Candidates to evaluate, all published under the SIL OFL (verify at adoption): Source Serif 4 or Fraunces; Inter or IBM Plex Sans; IBM Plex Mono or JetBrains Mono. No fonts were downloaded in M1D.
- Scale: display `clamp(3rem, 7vw, 8rem)`; page title `clamp(2rem, 4vw, 3.5rem)`; section `1.9rem`; body `1–1.25rem`; UI `0.875–0.95rem`; caption `0.75rem` minimum.
- Line length 45–75 characters. Display line height 1.0–1.05, body 1.5.
- Spacing steps: 4, 8, 12, 16, 24, 32, 48, 64, 96 px. **[Proposed]** (today's spacing is close but not tokenised.)

## D. Visual language

Full-screen imagery and 3D; restrained translucent surfaces; thin (1 px) technical lines; subtle depth from light, not from shadows on boxes; precise equipment annotations with leader lines; minimal navigation; contextual panels; deliberate empty space; one clear primary action.

Avoid: generic SaaS dashboard layouts, piles of rounded cards, random gradients, neon, decorative charts, unnecessary glass, template looks, copied third-party branding.

Corners: square or 2 px. Panels are attached to an edge, not floating cards. A chart appears only when it answers a question (today: F4 bearing temperature).

## E. Motion

Two different systems. **Time-based** animations play over a duration after an event. **Scroll-controlled** progression has no duration: position in the page sets progress, and reversing scroll reverses it.

### Time-based (all [Proposed] unless marked)

| Category | Duration | Easing | Notes | Reduced motion |
|---|---|---|---|---|
| Button press | 100–140 ms | `cubic-bezier(0.2, 0, 0, 1)` | scale to 0.97 | colour change only |
| Hover response | 150–200 ms | ease-out | pointer devices only. **[Built]** 300 ms on the primary button | instant |
| Tooltip | 125–160 ms in, 100 ms out | ease-out | 300 ms delay first time, none for neighbours | no movement, instant |
| Panel expand | 220–280 ms | `cubic-bezier(0.32, 0.72, 0, 1)` | transform and opacity, not height | instant |
| Equipment selection | 120–180 ms | ease-out | outline and label react before the camera moves | instant |
| Camera focus | 900–1200 ms | smoothstep in and out | interruptible by input. **[Built]** about 1.1 s | cut |
| Map transition | 600–900 ms | ease-in-out | zoom toward the chosen building | cross-fade ≤150 ms or cut |
| Cinematic scene transition | 1200–2000 ms | ease-in-out | skippable; never blocks input for more than 400 ms | cut to composed still |
| Ambient (hero zoom) | 25 s alternate | ease-in-out | **[Built]** scale 1.00–1.06 | off **[Built]** |

Keyboard-initiated repeated actions (stepping stands, toggling a panel) get no decorative animation. Simulation-driven motion (strip, rolls) is state, not decoration: it follows the simulation and stops under reduced motion **[Built]**.

### Scroll-controlled [Proposed]

| Item | Guidance |
|---|---|
| Mapping | linear scroll to progress; easing lives in the camera curve, not in scroll speed |
| Damping | settle within 120–180 ms, no overshoot |
| Chapter length | about 100–150 vh |
| Text | reveals tied to progress; readable for at least a third of the chapter |
| Controls | Back, Next, Skip journey, Return to start; arrow and Page keys step poses |
| Reduced motion | no scrubbing: stacked composed stills with the same text |

## F. Experience modes

| Mode | Entry | Exit | Navigation | Where am I? | State |
|---|---|---|---|---|---|
| Guided experience | Landing "Begin journey" | Skip, Explore freely, Home | scroll, Back/Next, keys | chapter counter and title | [Proposed] |
| Free exploration | "Enter Mill" today; "Explore freely" later | Home, Back | orbit, zoom, section buttons | title, selected label, Back chain | **[Built]** |
| Plant map | Landing or breadcrumb | select a building, Home | pan, zoom, building list | breadcrumb and minimap | [Proposed] |
| Equipment inspection | select a stand or section; warning "View F4" | Back one level | Previous/Next, Reset camera | ID, name, breadcrumb | **[Built]** for panel and camera focus; bearing view [Proposed] |

Transitions keep the same subject on screen across modes. Changing mode never resets or advances the simulation.

## G. Screens

### Landing **[Built]**
Full-screen dusk image of a fictional mill; dark gradient left (bottom on phones); brand and minimal navigation on top; two-line serif headline "Explore the hot strip mill"; one subtitle; cyan "Enter Mill"; fictional-plant caption.
*[Proposed]:* "Begin journey" as primary and "Explore freely" as secondary; higher-resolution source image; recorded image origin and licence.

### Aerial plant map **[Proposed]**
Isometric fictional campus filling the screen; mill highlighted; title and breadcrumb top left; building list left or bottom; minimap bottom right; one animated material route.

### HSM building reveal **[Proposed]**
Mill building centred; roof lifts or fades to show the line; one sentence; Continue and Skip. No free orbit during the reveal.

### Production line overview **[Built]**
Three-quarter elevated view; six anchored labels; section selector at the bottom; panel at the right; scenario controls in a slim bar.
*[Proposed]:* richer building, atmosphere and lighting; fewer permanent toolbar rows; panel collapsed until something is selected.

### Finishing mill **[Built]**
Five stands with individual labels, section health summary, stand buttons.
*[Proposed]:* lower, closer camera along the line with heat glow and steam.

### Stand F4 **[Built]**
Camera focus, cyan selection frame, separate amber warning marker, five readings, 60 s temperature chart.
*[Proposed]:* leader-line annotations for work rolls, backup rolls, drive; chart annotated where the limit was crossed.

### Bearing inspection **[Proposed — needs approval]**
Chock and bearing in close view with one annotation and the same temperature trace. The owner deferred internal mechanisms for V1, so this needs a new decision. Must be labelled illustrative, not an engineering assembly.

### Warning and scenario interface **[Built]**
Scenario selector, pause, replay, reset, clock; alert line with "View F4"; health and state chips.
*[Proposed]:* the warning offers a guided focus; quieter controls until needed.

### Phone **[Built]** for landing and line
Stacked layout, two-row section selector, collapsible bottom panel with ID, status and warning always visible.
*[Proposed]:* guided chapters as vertical scroll with stills or short camera moves; map as a list plus a static plan; a single row of controls so the 3D view gets more height.

### Line view at plant scale **[Built]** (M4A.5)
The interactive line stands in a 600 x 72 m hall at 1 unit = 1 m: machinery towers over 1.75 m figures, depth fades into haze, and no default view squeezes every machine into one frame. Cameras: industrial overview, factory floor on foot, crane view, full-line cut-away, machine focus and bearing close-up. Since M4A.7 the homepage and the line view are one world: the steelworks stands in metres round this same hall, the camera walks in through a real door in its front wall (bay 28), and Chapter 04 hands control over without any change of picture. Inside there are no vehicles: movement comes from people, cranes and the steel itself. Out of doors one slow freight train and an occasional truck keep to the works' own tracks and roads (M4A.8, replacing the earlier ban), with flocks of birds, drifting cloud and plumes that run on their own time, whatever the page scroll or the simulation does. One late-afternoon sun lights site and hall: warm and low outside with cool shadows and scattered cloud, shafts through the windows inside, dark roof steel, warm spill from the hot strip, restrained bloom and a single grade; the interface is never graded. Since M4A.8 the hall is lit in layers after the owner's reference photographs: roof steel and upper walls in shadow, four long rows of small warm and cool high-bay lamps, thin haze with few sun shafts, and orange spill that stays near the hot steel. The way on foot is a wide muted green path with solid yellow edges, worn at slab joints, that bends round the cabins and leads to the entrance, stairs and operators' places. Spare rolls (bright solid barrels between dark square blocks) and finished coils (broad, dark, hollow, strapped) never look alike. Equipment plates are blue with white lettering and use the interface's own names. The factory floor can be walked in first person at 1.7 m. Since M4A.9 the plant reads as well maintained (unbroken walkway coating), the opening view stands still until the visitor moves it, and holding the right mouse button in the line view flies the camera freely. People are rigged, walking steelworkers, a few convincing ones rather than a crowd.

## H. Design review checklist

**Hierarchy**
- [ ] One focal point and one primary action
- [ ] Status and warnings readable at a glance
- [ ] Nothing competes with the plant that does not earn it

**Originality**
- [ ] No card grid, gradient filler or stock dashboard pattern
- [ ] Imagery, geometry and marks are original or licensed, with origin recorded
- [ ] No third-party branding or copied layouts

**Accessibility**
- [ ] Contrast measured on the real background
- [ ] Keyboard and touch complete every task; focus visible
- [ ] Reduced motion keeps all content
- [ ] Status never by colour alone; targets at least 44×44 px where space allows, never under 24×24
- [ ] WebGL failure still gives the information

**Realism**
- [ ] Proportions and materials read as heavy industry
- [ ] Heat, steam and water appear only where and when the process would produce them
- [ ] Machinery motion agrees with strip direction and state

**Technical accuracy**
- [ ] IDs, units and thresholds match the simulation
- [ ] Fictional and simulated labels visible
- [ ] No implied live link, prediction or diagnosis

**Motion quality**
- [ ] Judged from video, not stills
- [ ] Timing matches section E; interruptible; reversible where scroll-driven
- [ ] No disorientation, hijacked scroll or motion after input stops

## References used
`02_Visual_References/FORGE_NEXUS_Concept_Mockup.png` (inspiration only), `02_Visual_References/HSM_Hero_Background.png.png`, the landing source (`Landing.tsx`, `styles.css`) and the M1C.1 screenshots.
