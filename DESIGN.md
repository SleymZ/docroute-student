---
name: DocRoute
description: Europe as one street of painted houses; every lit window is a door that is still open.
colors:
  wall-day: "#8dbbe2"
  wall-night: "#20356f"
  ink: "#0f1a3f"
  cream: "#fff0d4"
  enamel: "#153e9e"
  enamel-night: "#1b48b4"
  enamel-ink: "#ffffff"
  action: "#c4421e"
  action-night: "#ff795f"
  logo-coral: "#d4502f"
  lamp: "#ffc56b"
  plaster-day: "#eef5fc"
  plaster-night: "#101a45"
  panel-day: "#ffffff"
  panel-night: "#1a2659"
  desk-night: "#fff8ea"
  muted-day: "#46527a"
  muted-night: "#b9c1de"
  border-day: "#c3d2e6"
  border-night: "#3a4a88"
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
  panel: "10px"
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
    padding: "0 18px"
    height: "52px"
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

**Creative North Star: "A window to Europe"**

The site is a street of European apartment houses, seen straight from the
front. The home page is one house read from the roof down to the street:
sky, cornice, a floor of lit windows, the headline lettered on the wall
between two floors, the form as a white plate, more floors, then the
visitor's own floor with one big window for every paper, the front door with
the questions, and a street where every house is a country.

A window always means something. On the first floors a window is a faculty
that still takes applications, and the enamel plate under it says the city
and the last day. In a plan a window is a paper with its day. In a route a
window is a stage or a step, and its light goes on when the step is ticked.
A dark window is a university or a country whose rules are not checked yet, a
page that waits for an answer, or one that does not exist. Nothing in the
picture is decoration without a fact behind it.

Day and night are the two themes. The switch in the header turns the sun off
and the lamps on: walls go dark, windows glow, letters turn from ink to
cream.

**Key characteristics:**

- One rendered house, one light, one set of windows on every page.
- Painted plaster in the country's own colour behind every heading.
- Dates on cobalt enamel plates, like house numbers.
- Heavy flared lettering for headings, the same face without flares for text.
- Calm, almost white (or midnight blue) plaster under everything people read.

## Colors

Painted plaster, cobalt enamel, lamplight, one red-orange for the thing to
press. Every colour is written `light-dark(<day>, <night>)` in
`src/app/globals.css`.

### Primary

- **House paint** (#8dbbe2 day, #20356f night): the wall of the site and of
  Slovakia. Each of the 31 countries has its own pair (`pigments` in
  `src/lib/house.ts`), taken from buildings people know there: Telč apricot,
  Schönbrunn yellow, Dutch brick. `paint(code)` puts it on a wall.
- **Enamel** (#153e9e day, #1b48b4 night, white letters): house plates with
  dates and places, the chosen option in every form, the footer, the map.

### Secondary

- **Red-orange** (#c4421e day, #ff795f night): the one main button of a view.
  The logo keeps its own #d4502f / #ff795f.
- **Lamplight** (#ffc56b, #ffe4a8 for quiet fills): light in the windows and
  small notes such as "needs attention".

### Neutral

- **Ink** (#0f1a3f) by day and **cream** (#fff0d4 on walls, #f8f1e4 in text)
  at night. Never pure black.
- **Plaster** (#eef5fc day, #101a45 night): the ground of inner pages.
- **Panel** (#ffffff day, #1a2659 night) with a 1px border (#c3d2e6 /
  #3a4a88).

### Named Rules

**The One Paint Rule.** A page about a country wears that country's paint; a
page about none wears the site's own or one fixed house colour. Two paints
meet only where two countries are compared.

**The Six To One Rule.** Letters on a wall have at least 6:1 contrast, by day
and at night. Text elsewhere has at least 4.5:1.

## Typography

**Display and body font:** Commissioner (variable, with Latin, Latin
Extended and Cyrillic), then Arial. Hindi and Chinese use the system face.

One family does both jobs. For headings the flare axes are switched on
(`FLAR` 100, `VOLM` 100, weight 800), so they look cut for a shop front; text
uses the same letters without flares.

### Hierarchy

- **House line** (800, as wide as the wall, up to 142px): only the headline
  of the home page. The font size is worked out from the width of the words
  (`lineWidth` in `src/lib/open-windows.ts`), so the line fills the wall in
  every language.
- **Sign** (800, clamp(33px, 4.5vw, 60px), 0.98): the heading of an inner page.
- **Headline** (800, clamp(25px, 2.7vw, 36px)): sections.
- **Body** (400, 16 to 18px, 1.5): at most 58 to 66ch wide.
- **Plate** (750, tabular figures): dates and places on enamel.
- Smallest text: 12px, and 11.5px on the small plates of the home page.

### Named Rules

**The Lead Rule.** Hindi and Chinese headings need more room: line heights
are written `max(1.06, var(--lead))`, and `--lead` depends on the language.

## Layout

- Content is 1240px wide with gutters of 40px (16px on phones). The house of
  the home page runs to 1960px.
- An inner page is always: sky with the header, cornice, painted wall with
  the heading on the left and one window on the right (`PageHead`), a
  moulding (`.belt`), then content on plaster.
- The floors of the home page have 14 windows. Under 1200px a floor runs past
  the edge of the screen and is walked along sideways.
- The form is one row from 1351px, two even rows below, two columns on
  phones.
- On phones the window of a heading stands beside the first lines and the
  text runs on under it.

## Elevation & Depth

Depth comes from the renders: windows have real recesses, sills throw real
shadows, light falls from the upper left. The interface itself is flat, with
three exceptions.

- **Plate** (`0 1px 2px rgba(7, 12, 34, 0.35), 0 3px 8px rgba(7, 12, 34, 0.18)`):
  enamel screwed to the wall.
- **Desk** (`.desk`): the white plate with a form in front of a wall.
- **Note** (`0 8px 24px rgba(7, 12, 34, 0.32)`): the short note over a window
  under the pointer.

## Shapes

- Controls 8px, panels 10px, plates 7px with a white line 2px inside the
  edge, as on enamel street signs.
- Lists are rows between thin rules, opened by one thick rule (2 to 3px, ink).
  Panels are for forms and for things that can be picked up.

## Components

### Window

`HouseWindow`: a day and a night picture of the same window. Sets: `house`
(20 flats), `closed` (4 dark windows), `step` (one thing on the sill for each
kind of paper), `arrive` (the balcony, the day of arrival), `gable` (the top
of a country's house). `StageWindow` is a dark window whose light goes on,
`StageMark` the same beside a heading, `OpenWindows` a floor with plates.

### Plate

Cobalt with white letters and an inner white line. Carries a date, a place or
the name of a purpose. Never a button.

### Buttons

- **Main**: red-orange, white letters (dark letters at night), one per view.
- **Second**: white panel with a border; on a wall an outline in the colour
  of the letters.
- Focus is a 2 to 3px outline outside the control.

### Choices

Chosen is enamel with white letters. Filter chips are ink by day and cream at
night, because they narrow a list and do not answer a question.

### Inputs

52px high in forms, never under 44px in tools, 1px border #7683a4 / #7f8cc0,
label above, never only a placeholder.

### Header and footer

The header is the sky and the cornice of the house. The footer is one large
enamel plate on the plinth, so the house stands on the pavement.

### Share picture and email

`/api/timetable-image` draws the visitor's floor in the colour of the
destination; the pictures come from `src/assets/share`. The welcome email
starts with the night house (`public/email/house.jpg`).

### Motion

One staged moment: the windows of the home page light up in the order in
which they will close. It plays once, when the page opens, and not again when the
theme changes. Everything else only answers an action (a tick turns a light
on). With reduced motion the lights are simply on.

## Do's and Don'ts

### Do:

- **Do** render new windows and things with `design/house/house.py` and pack
  them with `design/house/pack.mjs`, so light and scale stay the same.
- **Do** put a real date, place or name under a window.
- **Do** check both themes, 1440 and 390px, and Russian, whose words are the
  longest.
- **Do** write colours as `light-dark(<day>, <night>)`.

### Don't:

- **Don't** use stock photos, generated pictures or icons in place of a
  window. Photos are only of real universities, with the author named.
- **Don't** add small labels above headings, all-caps labels, gradient text,
  coloured side bars, glass panels or rows of identical icon cards.
- **Don't** put "→" after the words of a button, or join facts with "·".
- **Don't** light a window for something that is not checked.
- **Don't** colour a single word of a heading. The logo is the only
  two-coloured name.
