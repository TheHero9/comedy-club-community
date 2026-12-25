---
name: Comedy Club Community
colors:
  background: "#191614"
  foreground: "#F7F4F0"
  card: "#23201D"
  elevated: "#2C2825"
  border: "#2C2825"
  muted-foreground: "#ADA69F"
  subtle-foreground: "#968F88"
  primary: "#E4232C"
  primary-text: "#F0554D"
  gold: "#FFC93A"
  band-masterpiece: "#5CB8E8"
  band-awesome: "#46C68F"
  band-great: "#6FD16A"
  band-good: "#ABDC5F"
  band-regular: "#E9BE4B"
  band-bad: "#E2914F"
  band-garbage: "#D66A5B"
typography:
  display: { fontFamily: Unbounded, fontSize: 30px }
  title-card: { fontFamily: Onest, fontSize: 14px }
  body: { fontFamily: Onest, fontSize: 14.5px }
  small: { fontFamily: Onest, fontSize: 13px }
  numeric: { fontFamily: JetBrains Mono, fontSize: 15px }
rounded:
  sm: 8px
  card: 14px
  pill: 99px
---

# Comedy Club Community

Tokens live in `apps/web/app/globals.css`; the values above are the dark theme, the default.
Extracted from the code on 2026-12-25. The reasons are in `specs/07-visual-redesign/`.

## Overview

A warm, dark room for people who watch these podcasts. The signature is the ratings: seven
score colours over warm near-black, with everything around them quiet. Most people are on a phone.

## Colors

- Neutrals are warm, never pure grey.
- The seven band colours mean a score and nothing else. They are the same in both themes.
- Unrated is `?` on a dashed border. Never `0`, never a band colour.
- `primary` is a fill. Red text uses `primary-text`.

## Typography

Unbounded for headings, Onest for the interface, JetBrains Mono for scores and times. All
three load Cyrillic. Form fields are at least 16px on iOS.

## Layout and shapes

Cards 14px, almost every control a pill. Episode lists are 2 columns on a phone, 4 on a
desktop. Titles clamp to two lines. Horizontal rows use 168px cards.

## Motion and feedback

- A tap changes something on the very next frame: the press scale, the dimmed card, the bar.
- Results show at once and save behind. A control that must wait shows a spinner.
- Skeletons have the shape of what replaces them, and only their opacity moves.
- Band colours never animate. Reduced motion is respected.

## Components

shadcn/ui on Base UI, icons from lucide-react. People are always chosen with `PersonPicker`.

## Do's and Don'ts

- Do ask before deleting something a member made. Don't ask before approve or reject.
- Don't put a delay in front of feedback, however short.
- Don't use a native select for people, emojis in the interface, or a "yours" chip.
- Don't scale the ratings grid down to fit. It wraps.
