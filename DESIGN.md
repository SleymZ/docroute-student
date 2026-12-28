---
name: DocRoute
description: A street where every house is a country and every lit window is a move we have checked.
colors:
  sky-day: "#bdd4e4"
  sky-low-day: "#e3ecf0"
  sky-night: "#0b1129"
  sky-low-night: "#25345f"
  wall-day: "#bed0dc"
  wall-night: "#26334b"
  ground-day: "#f4f4f1"
  ground-night: "#161a28"
  ink: "#17213a"
  cream: "#ece8df"
  wall-cream: "#fbeed6"
  enamel: "#153e9e"
  enamel-night: "#1b48b4"
  enamel-ink: "#ffffff"
  action: "#c4421e"
  action-night: "#ff795f"
  logo-coral: "#d4502f"
  lamp: "#ffc56b"
  panel-day: "#ffffff"
  panel-night: "#212739"
  muted-day: "#4d576b"
  muted-night: "#b3b8c7"
  border-day: "#ccd2d6"
  border-night: "#3c445b"
typography:
  sign:
    fontFamily: "Commissioner, Arial, Helvetica, sans-serif"
    fontSize: "clamp(33px, 4.5vw, 60px)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.02em"
    fontVariation: "'FLAR' 100, 'VOLM' 100"
  headline:
    fontFamily: "Commissioner, Arial, Helvetica, sans-serif"
    fontSize: "clamp(25px, 2.7vw, 36px)"
    fontWeight: 800
    lineHeight: 1.06
    letterSpacing: "-0.02em"
    fontVariation: "'FLAR' 100, 'VOLM' 100"
  body:
    fontFamily: "Commissioner, Arial, Helvetica, sans-serif"
    fontSize: "16.5px"
    fontWeight: 400
    lineHeight: 1.5
  plate:
    fontFamily: "Commissioner, Arial, Helvetica, sans-serif"
    fontSize: "17px"
    fontWeight: 750
    lineHeight: 1.15
rounded:
  control: "8px"
  panel: "12px"
  plate: "7px"
spacing:
  gutter: "40px"
  gutter-phone: "16px"
  page: "1240px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.enamel-ink}"
    rounded: "{rounded.control}"
    padding: "11px 20px"
    height: "48px"
  plate:
    backgroundColor: "{colors.enamel}"
    textColor: "{colors.enamel-ink}"
    typography: "{typography.plate}"
    rounded: "{rounded.plate}"
    padding: "5px 12px 6px"
  choice-selected:
    backgroundColor: "{colors.enamel}"
    textColor: "{colors.enamel-ink}"
    rounded: "{rounded.control}"
---

# Design System: DocRoute

## Overview

**Creative North Star: "Find your window to Europe"**

The first screen is a street. Seven houses, each built the way people build in
that country, each with four windows: study, work, family, business. You press
the window that is yours, and your plan opens on the wall of that house, one
window for every paper, with its day on an enamel plate.

A window always means something, and it is the same thing on every page:

- **Lit**: we have checked what is behind it. In the street that is a country
  and a reason to move; in a plan a paper with its day; in a route a step that
  is done; in the check of the papers a paper that is in order for the day you
  apply.
- **Dark**: not checked yet, not done yet, or not in order. A window is never
  lit to make a picture prettier.

Day and night are the two themes. The switch turns the sun off and the lamps
on.

**Key characteristics:**

- The pictures carry the colour. Everything around them is quiet.
- One ground for reading on every page, never tinted with a country's paint.
- Dates and signs on cobalt enamel plates, like house numbers.
- Heavy flared lettering for headings, the same face without flares for text.
- One thing to press on every screen, and the text above it says what happens.

## Colors

Every colour is written `light-dark(<day>, <night>)` in `src/app/globals.css`.

### The three surfaces

- **Sky** (`--sky` to `--sky-low`): only behind the street on the home page.
  It is the one gradient of the site, because a sky is one.
- **Wall** (`--pigment`, `--pigment-night`, class `.wall`): the plaster of one
  house, behind the heading of a page and behind a plan. Each of the 31
  countries has its own pair (`pigments` in `src/lib/house.ts`); the first
  seven are the walls of the street, so a plan stands on the house it belongs
  to. All of them are greyed down until text on them is easy to read.
- **Ground** (`--background`, #f4f4f1 day, #161a28 night): everything that is
  read. Neutral on purpose: it goes with all the walls.

### Things

- **Enamel** (#153e9e day, #1b48b4 night, white letters): plates with dates
  and names, and whatever is chosen, in a form or in a filter. Nothing else is
  this blue.
- **Red-orange** (#c4421e day, #ff795f night): the one main button of a view.
  The logo keeps its own #d4502f / #ff795f.
- **Lamplight** (#ffc56b): light in the windows and in small counts of them.
- **Ink** (#17213a) by day, **cream** at night (#ece8df on the ground, #fbeed6
  on a wall). Never pure black or pure white text.
- **Alert** (#a5300f / #ffa892) and **ready** (#14704a / #84e5b3) always come
  with an icon and words.

### Named Rules

**The One Paint Rule.** A page about a country wears that country's paint; a
page about none wears the site's own or one fixed house colour.

**The Contrast Rule.** Letters on any wall have at least 6.5:1, headings 9:1.
Text on the ground has at least 5:1. Measured 2026-12-28 for all 31 walls.

**The No Strip Rule.** Nothing lies across the top of a page. The header has no
colour of its own: it stands on the sky or on the wall that begins under it
(`Header.module.css`, `PageHead.module.css`).

## Typography

**Display and body font:** Commissioner (variable, with Latin, Latin Extended
and Cyrillic), then Arial. Hindi and Chinese use the system face.

One family does both jobs. For headings the flare axes are switched on
(`FLAR` 100, `VOLM` 100, weight 800), so they look cut for a shop front; text
uses the same letters without flares.

- **Sign** (800, clamp(33px, 4.5vw, 60px), 0.98): the heading of a page.
- **Headline** (800, clamp(25px, 2.7vw, 36px)): sections.
- **Names in the street**: sized in `cqw`, by the width of the house.
- **Body** (400, 16 to 18px, 1.5): at most 58 to 66ch wide.
- **Plate** (750, tabular figures): dates and names on enamel.

**The Lead Rule.** Hindi and Chinese headings need more room: line heights are
written `max(1.06, var(--lead))`, and `--lead` depends on the language.

**The Whole Date Rule.** A date never breaks into two lines. A range may break
after its dash.

## Layout

- Content is 1240px wide with gutters of 40px (16px on phones). The street
  runs across the whole screen.
- **Home**: sky with the header, one line of what to do, the street; the plan
  on the wall of the chosen house; the check of the papers; the deadlines that
  come first; questions beside the front door; the pavement (footer).
- **Any other page**: wall with the header, the heading and one window
  (`PageHead`), then the ground. A page that is nothing but a wall reaches down
  to the footer.
- The street is one row from 1080px, two rows with a square at the end from
  620px, and a street to walk along sideways on phones.
- **Plan**: four windows in a row and beside them what to do with the plan;
  the note about the dates stands on the wall after the last window. On phones
  a window stands on the left and its words on the right.
- **Check of the papers**: the list on the left, the house on the right. The
  house stays on the screen while the list scrolls; on phones a bar at the
  bottom counts the windows.
- The menu is five links from 1221px and one button below that.

## Elevation & Depth

Depth comes from the renders: real recesses, real shadows, light from the upper
left. The interface itself is flat, with three exceptions.

- **Plate**: enamel screwed to the wall, a short dark shadow.
- **Desk** (`.desk`): the white plate that holds a form in front of a wall.
- **Sheet** (`OfficeSheet`): the page one prints, lying on the ground.

## Shapes

- Controls 8px, panels 10 to 12px, plates 7px with a white line 2px inside the
  edge, as on enamel street signs.
- Lists are rows between thin rules. Panels are for forms and for things that
  can be picked up.

## Components

### Street

`Street` draws the houses from `src/lib/street.ts`: the level of every window
comes from `coverageRows()`, the place of every window from
`src/data/street.json`, which `design/house/street.py` writes together with the
pictures. Every house has a lit and a dark picture; pieces of the dark one are
laid over the lit one, so checking a new country needs no new picture. The
person with the suitcase stands at the left end, then in front of the house
that was chosen. For everybody whose country has no house there is a signpost
on the square and the same two links under the street.

### Window

`HouseWindow`: a day and a night picture of the same window. Sets: `step` (one
thing on the sill for each kind of paper), `arrive` (the balcony, the day of
arrival), `house` (20 flats), `closed` (4 dark windows), `gable` (the roof of
the house in the check). `StageWindow` is a dark window whose light goes on,
`StageMark` the same beside a heading.

### Windows in a row

`Places` and `Place`: windows side by side on a wall, each with its name on a
plate and a few words under it; on phones the words stand beside the window.
The window, the plate and the words are one link. Used for the four reasons to
move on the page of a country (lit where the steps are checked) and for what an
account keeps on the profile (lit where there is something).

### The house of the papers

`PaperHouse`: the house of the country where one applies, with one window for
every paper. The window lights up when the paper is in order for that day; at
night the attic does too when all of them are. It is the progress bar of the
page.

### The page of a university
Under the name hang the facts one asks for first: the last day to apply on a
plate, then the fee and the language as plain words. Rules and documents are
rows under one dark line, the documents grouped by the day they are due. The
official page of a row is a small number, as in the notes of a book, and the
pages themselves are listed at the end. What comes after admission is a piece of
that country's wall beside the text, its window lit only where the steps are
checked. Without a photo of the university there are two windows on the wall,
with no frame around them.

### Find my country

The first question is four windows, one for each reason to move. Every answered
question lights one of the small windows above the form: they are the progress
bar. The answer is three houses in the paint of their countries, with the reason
in words under each.

### Countries

A table of the checked countries: a row for a country, a column for a reason to
move, and one of three signs in every cell. The signs are explained beside the
table, before it on phones. All other countries are a list by name. No map: a
map shows where a country is, and the visitor knows that.

### Lists with a last day

`ClosingList`, the deadlines, the catalogue, the top 100 and the saved
universities share one form: a row between thin rules, the last day on a plate,
beside it the university, the place, the programmes and the language.

### The page of a route

Beside the steps one quiet column: the key dates, the steps done as a row of
small windows (`StepsDone`), and keeping the route (`ConfirmRoute`), each
under its own thin line.

### Pages of a signed-in person

- **Profile**: the person first, looking out of a window; under it four windows
  with what the account keeps; then the saved universities by their next last
  day; the account itself as rows (e-mail, price, data).
- **My route**: the house of the route in the paint of its country, one window
  for every step, lit when the step is ticked.
- **A new story**: first the name beside it, then the story. One step at a time.
- Nothing there yet: the dark window says what would be in it and leads to the
  place where one gets it. The service does not answer: the window says so and
  that nothing was deleted.

### Plate

Cobalt with white letters and an inner white line. Carries a date or a name.
Never a button, except the two boards of the signpost, which are signs.

### Buttons

- **Main**: red-orange, white letters (dark letters at night), one per view.
- **Second**: white panel with a border; on a wall an outline in the colour of
  the letters.
- Focus is a 2 to 3px outline outside the control.

### Choices and inputs

Chosen is enamel with white letters, in forms and in filters alike. Inputs are
52px high in forms, never under 44px, white on their panel, with the label
above. A form is at most 860px wide.

### Share picture and email

`/api/timetable-image` draws the visitor's floor in the colour of the
destination; the pictures come from `src/assets/share` (`pack.mjs share`). The
welcome email starts with the night house (`public/email/house.jpg`).

### Motion

Motion only answers an action: a tick turns a light on. Nothing plays by
itself. With reduced motion the lights are simply on.

## Do's and Don'ts

### Do:

- **Do** make new windows, houses and things in `design/house/*.py` (Blender)
  and pack them with `design/house/pack.mjs`, so light and scale stay the same.
- **Do** say what will happen before asking for a click, in words a person
  would use: "Press yours: you will see which papers you need and by what day."
- **Do** put a real date, place or name under a window.
- **Do** check both themes, 1440, 846 and 390px, and Russian and Spanish, whose
  words are the longest.
- **Do** write colours as `light-dark(<day>, <night>)`.

### Don't:

- **Don't** use stock photos, generated pictures or icons in place of a window.
  Photos are only of real universities, with the author named.
- **Don't** light a window for something that is not checked.
- **Don't** put one paint under a whole page, or a coloured strip on top of it.
- **Don't** add small labels above headings, all-caps labels, gradient text,
  coloured side bars, glass panels, numbers 01, 02, 03 or rows of identical icon
  cards.
- **Don't** put "→" after the words of a button, or join facts with "·".
- **Don't** colour a single word of a heading. The logo is the only two-coloured
  name.
