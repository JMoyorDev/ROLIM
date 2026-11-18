---
name: ROLIM Tool-Crib Ledger
description: A paper-and-ink interface for robotics-lab inventory and physical equipment custody.
colors:
  primary-teal: "#345c59"
  accent-terracotta: "#d96739"
  action-terracotta: "#a74623"
  paper: "#f1efe8"
  sheet: "#fcfbf7"
  white: "#ffffff"
  ink: "#222a28"
  muted-ink: "#596560"
  rule: "#c9ccc4"
  rule-strong: "#9da69f"
  teal-pale: "#e4ece8"
  danger: "#a63b32"
  danger-pale: "#f8e9e5"
  success: "#356047"
  success-pale: "#e5eee7"
  focus: "#a34422"
typography:
  display:
    fontFamily: "IBM Plex Sans, Segoe UI, Arial, sans-serif"
    fontSize: "clamp(1.8rem, 3.2vw, 2.55rem)"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.035em"
  title:
    fontFamily: "IBM Plex Sans, Segoe UI, Arial, sans-serif"
    fontSize: "1.55rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  body:
    fontFamily: "IBM Plex Sans, Segoe UI, Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  label:
    fontFamily: "IBM Plex Sans, Segoe UI, Arial, sans-serif"
    fontSize: "0.84rem"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "normal"
  data:
    fontFamily: "IBM Plex Mono, Cascadia Mono, Consolas, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
rounded:
  flat: "0px"
spacing:
  xxs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "36px"
  section: "44px"
components:
  button-primary:
    backgroundColor: "{colors.primary-teal}"
    textColor: "{colors.white}"
    rounded: "{rounded.flat}"
    padding: "8px 13px"
    height: "40px"
  button-book:
    backgroundColor: "{colors.action-terracotta}"
    textColor: "{colors.white}"
    rounded: "{rounded.flat}"
    padding: "8px 13px"
    height: "40px"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.flat}"
    padding: "8px 13px"
    height: "40px"
  field:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.flat}"
    padding: "8px 10px"
    height: "42px"
---

# Design System: ROLIM Tool-Crib Ledger

## Overview

**Creative North Star: "The Tool-Crib Movement Ledger"**

ROLIM turns equipment browsing and custody changes into a clear working record. The interface borrows the legibility of a lab register: warm paper, dark ink, quiet rules, restrained signal color, and locally hosted IBM Plex type. Real equipment photographs and item IDs keep the records tied to physical tools rather than abstract dashboard metrics.

The visual system is deliberately flat and operational. Space separates tasks; fine rules organize related information; color distinguishes action and status. On narrow screens, register rows reflow into readable item records, while the administrator's wide checkout table remains horizontally scrollable rather than hiding its columns.

**Key Characteristics:**
- Fine ruled registers instead of stacks of generic cards.
- Separate quantities for bookable units and physical units in the lab.
- Tabular dates and item IDs set in a dedicated mono face.
- Functional teal with a restrained terracotta action signal.
- Square, lightly bordered controls and surfaces.

## Colors

The paper-and-ink palette stays quiet so equipment identity, custody status, and the next action remain easy to scan.

### Primary
- **Lab Teal** (`{colors.primary-teal}`): Navigation, primary controls, and ready-to-book quantities.
- **Action Terracotta** (`{colors.action-terracotta}`): The student booking action, with white text for legibility.

### Secondary
- **Ledger Terracotta** (`{colors.accent-terracotta}`): Active filter rules and brief row-update feedback; reserve it for a small signal, not a large surface.

### Neutral
- **Warm Paper** (`{colors.paper}`): The shared page ground.
- **Record Sheet** (`{colors.sheet}`): Forms, search fields, and register table surfaces.
- **White** (`{colors.white}`): Equipment image fields and selected form controls.
- **Carbon Ink** (`{colors.ink}`): Headings and primary text.
- **Pencil Gray** (`{colors.muted-ink}`): Supporting copy, metadata, and secondary labels.
- **Ledger Rule** (`{colors.rule}`) and **Rule Edge** (`{colors.rule-strong}`): Row dividers, field borders, and section boundaries.
- **Pale Teal** (`{colors.teal-pale}`): Secondary-control hover state.
- **Error Red** (`{colors.danger}`, `{colors.danger-pale}`) and **Success Green** (`{colors.success}`, `{colors.success-pale}`): Explicit feedback states.
- **Focus Umber** (`{colors.focus}`): Keyboard focus outline.

### Named Rules
**The Custody Is Not Reservation Rule.** A booking does not imply a physical stock change; collection and return are distinct recorded events.

**The Signal Has a Job Rule.** Teal identifies a primary workflow action; terracotta marks booking and current-state signals. Keep both accents tied to interaction or status.

## Typography

**Display Font:** IBM Plex Sans (with Segoe UI, Arial, sans-serif fallback)

**Body Font:** IBM Plex Sans (with Segoe UI, Arial, sans-serif fallback)

**Label/Mono Font:** IBM Plex Mono (with Cascadia Mono, Consolas, monospace fallback)

**Character:** IBM Plex Sans gives operational labels and instructions a compact, sturdy voice. IBM Plex Mono is reserved for quantities, QR identifiers, timestamps, and other values that benefit from aligned numerals.

### Hierarchy
- **Display** (700, responsive 1.8–2.55rem, 1.08 line height): Page headings; slightly tight tracking keeps the register title compact.
- **Title** (700, 1.55rem, 1.25 line height): Major register sections.
- **Item title** (600, about 1.05rem, 1.25 line height): Equipment names and smaller record headings.
- **Body** (400, 1rem, 1.5 line height): Instructions and supporting information; prose blocks generally stay near 66ch.
- **Label** (650–700, 0.7–0.86rem): Field labels, table headings, and compact controls.
- **Data** (400–650, 0.72–0.75rem): QR identifiers and event timestamps; use tabular numerals where values are compared.

**The Mono Has a Job Rule.** Monospace is for identifiers, quantities, and recorded times, not for general-purpose technical decoration.

## Layout

The desktop shell is centered and capped at 1280px, with 24px gutters. Page content uses a 36px top inset and broad section spacing; rows use close, consistent padding so the inventory remains scannable without feeling compressed. The shared rhythm is built from 4, 8, 12, 16, 24, 36, and 44px steps.

At 850px, equipment and inventory rows reduce columns and the stock summary stacks. At 620px, the shell uses 14px side gutters, the header compacts, and catalog/inventory controls stack. Equipment records become a two-column identity-and-measure layout; secondary location information is omitted from the student row at the intermediate breakpoint. Authentication panels remain centered and collapse their paired setup fields to one column.

The administrator checkout table has a 950px minimum width inside an explicit horizontal-scroll region. Preserve all student, equipment, QR, state, time, and action columns; do not compress them until illegible or silently drop them on phones.

**The Register Before the Dashboard Rule.** Put the current operational queue first, then physical stock and inventory tools. Keep the student surface focused on searchable equipment records.

## Elevation & Depth

Most of the interface is flat. Paper and sheet surfaces are separated by tonal contrast and fine rules, not card shadows. Soft shadows are reserved for overlays that must sit above the record—dialogs, profile menus, and transient notices—so their elevation communicates interaction rather than decoration.

**The Flat-By-Default Rule.** A register surface earns a shadow only when it overlays and interrupts the underlying workflow.

## Shapes

The form language uses square corners throughout (0px radius). One-pixel borders frame fields, image wells, tables, and dialogs; thin rules divide records. Equipment photos keep their natural rectangular frame and use `object-fit: contain`, avoiding decorative masks or fabricated dimensional treatments.

## Components

### Buttons
- **Shape:** Square corners, compact rectangular hit areas (40px minimum height).
- **Primary:** Lab teal fill with white text; use for the main form or inventory action.
- **Booking:** Deep terracotta fill with white text; reserve for the student booking action.
- **Secondary:** Record-sheet fill with a fine gray border; hover shifts toward pale teal.
- **Danger:** Unfilled red outline that gains a pale red surface on hover.
- **Focus / Disabled:** A 3px umber focus outline; disabled controls use a muted neutral surface and remain clearly legible.

### Inputs and Search
- **Shape:** Square, 42–43px fields with a one-pixel gray border and a white or record-sheet ground.
- **Focus:** A clearly offset, 3px umber outline. Search fields pair an inline drawn search icon with the input text.
- **Error:** Explicit red text with a pale red bordered message surface.

### Navigation and Filters
- **Style:** Quiet text navigation with a thin terracotta underline for the current route or selected filter. Unselected items stay muted and unboxed.
- **Behavior:** Category and booking filters remain plain text controls; counts are supporting mono data, not separate pills.

### Register Rows and Checkout Table
- **Style:** Equipment rows combine a framed real photo, category and ID, item name, separate stock measures, and a location or action. Fine horizontal rules replace individual card borders.
- **Behavior:** The checkout table retains its column headings and scrolls horizontally when necessary. Status is expressed with a short label and a small colored dot; event times remain chronological and explicit.

### Dialogs
- **Shape:** Square, sheet-colored surfaces with a restrained border and soft overlay shadow.
- **Use:** Reserve dialogs for protected or focused tasks such as booking, adding inventory, or scanning a return. Keep close and cancel actions visible.

## Do's and Don'ts

### Do:
- **Do** retain the warm paper page ground and high-contrast ink hierarchy.
- **Do** show bookable quantity separately from physical in-lab quantity.
- **Do** preserve item QR identity, timestamps, and status labels in administrator records.
- **Do** use real equipment photography in the register when an image exists.
- **Do** preserve keyboard focus, readable disabled states, and reduced-motion behavior.

### Don't:
- **Don't** treat a booking as a collection or return event.
- **Don't** replace the ruled registers with repeated icon-and-copy cards or oversized dashboard metrics.
- **Don't** use monospace for ordinary prose or apply accent color without an action or status role.
- **Don't** hide checkout columns on narrow screens; let the register scroll.
- **Don't** introduce rounded cards, decorative gradients, or shadows on flat record surfaces.
