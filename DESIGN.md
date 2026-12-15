---
name: Sohbet
description: An AI Turkish tutor for real conversation, grammar and words, in the colours of a Turkish tea table.
colors:
  gece-patlicani: "#2E1A47"
  patlican-kabugu: "#4B2E70"
  patlican-dark-action: "#6A4594"
  ince-belli-cay: "#E49B2D"
  demli-cay-ink: "#8A4F06"
  demli-cay-ink-dark: "#F0B04E"
  cay-buhari: "#FDF3E3"
  cay-buhari-dark: "#2B2116"
  antep-fistigi: "#5C8A2E"
  antep-fistigi-dark: "#9CCB6A"
  fistik-kabugu: "#EEF5E6"
  fistik-kabugu-dark: "#1C2716"
  sabah-sofrasi: "#FAF9FB"
  gece-sofrasi: "#15111C"
  fincan-tabagi: "#FFFFFF"
  fincan-tabagi-dark: "#1F1929"
  murekkep: "#1C1726"
  murekkep-dark: "#EEE9F4"
  kul: "#6B6478"
  kul-dark: "#A79FB4"
  ince-cizgi: "#E6E1EC"
  ince-cizgi-dark: "#2F273B"
  lavanta-sut: "#F4EEFA"
  lavanta-sis: "#D7CBE7"
  lavanta-gri: "#BFB0D6"
  segment-yatagi: "#EEEAF2"
  segment-yatagi-dark: "#231C2E"
typography:
  display:
    fontFamily: "Unbounded, sans-serif"
    fontSize: "clamp(28px, 5.2vw, 56px)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Unbounded, sans-serif"
    fontSize: "clamp(24px, 3.4vw, 34px)"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Unbounded, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title-sm:
    fontFamily: "Unbounded, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  body-strong:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.55
  label:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.2
rounded:
  tail: "6px"
  chip: "8px"
  field: "10px"
  note: "12px"
  tile: "14px"
  card: "16px"
  bubble: "20px"
  surface: "22px"
  flashcard: "26px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "22px"
  2xl: "28px"
  page-x: "max(5vw, 16px)"
  container: "1240px"
components:
  button-primary:
    backgroundColor: "{colors.gece-patlicani}"
    textColor: "{colors.fincan-tabagi}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-primary-dark:
    backgroundColor: "{colors.patlican-dark-action}"
    textColor: "{colors.fincan-tabagi}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.murekkep}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-tea:
    backgroundColor: "{colors.ince-belli-cay}"
    textColor: "{colors.gece-patlicani}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.kul}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "42px"
  tab-selected:
    backgroundColor: "{colors.fincan-tabagi}"
    textColor: "{colors.murekkep}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "42px"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.murekkep}"
    rounded: "{rounded.chip}"
    padding: "0 12px"
    height: "34px"
  input:
    backgroundColor: "{colors.fincan-tabagi}"
    textColor: "{colors.murekkep}"
    rounded: "{rounded.field}"
    padding: "0 12px"
    height: "44px"
  bubble-learner:
    backgroundColor: "{colors.gece-patlicani}"
    textColor: "{colors.fincan-tabagi}"
    rounded: "{rounded.bubble}"
    padding: "11px 16px"
  bubble-tutor:
    backgroundColor: "{colors.sabah-sofrasi}"
    textColor: "{colors.murekkep}"
    rounded: "{rounded.bubble}"
    padding: "11px 16px"
  correction-note:
    backgroundColor: "{colors.cay-buhari}"
    textColor: "{colors.murekkep}"
    rounded: "{rounded.note}"
    padding: "10px 14px"
  answer-correct:
    backgroundColor: "{colors.fistik-kabugu}"
    textColor: "{colors.murekkep}"
    rounded: "{rounded.note}"
    padding: "10px 16px"
    height: "50px"
  answer-wrong:
    backgroundColor: "{colors.cay-buhari}"
    textColor: "{colors.murekkep}"
    rounded: "{rounded.note}"
    padding: "10px 16px"
    height: "50px"
  flashcard:
    backgroundColor: "{colors.gece-patlicani}"
    textColor: "{colors.lavanta-sut}"
    rounded: "{rounded.flashcard}"
    padding: "28px"
  card:
    backgroundColor: "{colors.fincan-tabagi}"
    textColor: "{colors.murekkep}"
    rounded: "{rounded.card}"
    padding: "16px"
---

# Design System: Sohbet

## Overview

**Creative North Star: "Çay Ocağında Ders"** (a lesson at the tea stove)

Sohbet feels like a private lesson over a glass of tea: warm, unhurried, and serious about the work without being stiff. Its colours come from the Turkish table. Deep aubergine is the cover of the room, tea amber is where the teacher's attention lands, and pistachio is the small nod that says *doğru* (correct). Everything else is a clean, slightly violet-tinted white page (or its night version), so the learner's own sentences stay in the foreground.

The interface has two registers. The **aubergine band** at the top is the expressive one: big rounded display type, lavender text, tea-coloured highlights. Below it the **work surface** is quiet and flat. Panels are separated by hairlines and tone, not shadows, and colour appears only where it means something: a correction, a right answer, the selected tab, the main action. Density is comfortable. Every control is at least 44px tall, because learners use Sohbet on phones and often while speaking aloud.

The voice is friendly, confident and playful, never childish. Controls should feel tactile and alive when touched (the confirmed direction for interaction feel), while the overall surface stays calm. Every conversation has a **topic motif**: one line-drawn object from Turkish daily life that sets the scene, such as a Galata Tower for travel, baklava for sweets or a yellow taxi for a taxi ride. The tulip-shaped tea glass is the default. Motifs are drawn objects with a name the learner can read, not ornament scattered across the page.

**Key Characteristics:**
- Aubergine header band over a flat, hairline-structured work surface
- Tea amber marks attention (highlights, corrections, progress); pistachio marks success
- Mistakes are tea-warm, never alarm-red
- Unbounded for display and headings, Onest for everything you read
- Pill-shaped actions, generously rounded surfaces, 44px minimum touch targets
- One topic motif per conversation (default: the tea glass), drawn in a single line style
- Full light and dark themes from one token set via `light-dark()`

## Colors

A three-ingredient palette (aubergine, tea, pistachio) over violet-tinted neutrals, each with a light and a dark value.

### Primary
- **Gece Patlıcanı** (night aubergine): the brand's ground. It fills the header band, the flashcard face, the learner's own chat bubbles and the primary button in light mode. It is the only large area of saturated colour on any screen.
- **Patlıcan Kabuğu** (aubergine skin): the lighter aubergine for hover borders on selectable tiles and answer options, the current-level heading and the placement result number in light mode; it is also the learner bubble colour in dark mode.
- **Patlıcan Dark Action**: the primary button fill in dark mode, lifted enough to read against the night table.

### Secondary
- **İnce Belli Çay** (tea in a tulip glass): the attention colour. It is the dot in the wordmark, the last suffix in the header word, the tab count badge, progress fills, the active microphone, the tea button and the focus ring. Text placed *on* it is always Gece Patlıcanı.
- **Demli Çay Ink** (brewed tea ink): tea as readable text: correction labels, the focus-topic line, grammar table first columns. Use the dark-theme value on dark surfaces.
- **Çay Buharı** (tea steam): the pale tea wash behind correction notes, wrong-answer options and the delete-button hover.

### Tertiary
- **Antep Fıstığı** (Antep pistachio): success only: correct answers, completed grammar topics, Leitner box marks.
- **Fıstık Kabuğu** (pistachio shell): the pale wash behind a correct answer.

### Neutral
- **Sabah Sofrası / Gece Sofrası** (morning / night table): page background, and the tutor bubble and composer fill (one step below the card).
- **Fincan Tabağı** (saucer): card and chat-surface fill, inputs, and the selected tab.
- **Mürekkep** (ink): body text and the ghost button label.
- **Kül** (ash): secondary text, hints, unselected tabs, table headers.
- **İnce Çizgi** (hairline): every border and divider, and the progress track.
- **Segment Yatağı**: the recessed track behind the segmented tabs.
- **Lavanta Süt / Sis / Gri** (lavender milk / mist / grey): text tones that live only inside the aubergine band and on the flashcard: primary text, the gloss paragraph, and the suffix meanings and field labels.

### Named Rules
**The One Glass Rule.** Tea amber is the teacher's pointing finger. Use it for one kind of attention per region (a correction, the active state, a progress fill), never as a background for content blocks or as decoration.

**The Warm Mistake Rule.** Wrong answers and corrections use tea (Çay Buharı wash, Demli Çay text), not red. Sohbet is a teacher, not a test. There is no red in the system.

**The Tea-Ink Rule.** Raw İnce Belli Çay is never used as text on a light surface; it fails contrast. Use Demli Çay Ink for tea-coloured text, and Gece Patlıcanı for text placed on tea.

## Typography

**Display Font:** Unbounded (with sans-serif fallback), weights 500 and 700
**Body Font:** Onest (with system-ui, sans-serif fallback), weights 400, 500, 600

**Character:** Unbounded is wide, round and a little loud, like the teacher's voice when introducing the topic. Onest is quiet and clear for everything the learner actually reads and types. The contrast between them is the hierarchy.

### Hierarchy
- **Display** (700, clamp(28px, 5.2vw, 56px), line-height 1, −0.03em): the header phrase in the aubergine band only.
- **Headline** (700, clamp(24px, 3.4vw, 34px), 1.15, −0.02em, balanced wrap): screen titles such as the placement test and lesson pages; 24px for the chat empty-state greeting.
- **Title** (700, 20px, 1.2): level headings in Grammar; the 20px wordmark uses the same style.
- **Title Small** (700, 16px, 1.3): sidebar panel headings.
- **Numerals** (Unbounded 700, 38px stats; clamp(56px, 10vw, 88px) for the placement result): big numbers are display moments.
- **Body** (400, 16px, 1.55): all reading text. Tutor messages step up to 17px, and quiz questions to 20px / 600, because Turkish being learned deserves the largest reading size on the screen. Gloss text caps at 46ch.
- **Body Strong** (600): buttons, tabs, list keywords, Turkish words in lists.
- **Label** (500, 13px): field labels, suffix meanings, table headers, notes. Secondary meta text sits at 14px.

### Named Rules
**The Two Voices Rule.** Unbounded only speaks in headings, numbers and the wordmark. Never set body text, buttons, inputs or Turkish example sentences in Unbounded.

**The Turkish-Is-Bigger Rule.** Turkish the learner reads or answers (tutor bubbles, quiz questions, flashcard words) is set a step larger than the English around it.

**The 16px Floor Rule.** Inputs, selects and textareas are 16px so mobile browsers never zoom on focus.

## Layout

Single column of content capped at a 1240px container, with side padding of max(5vw, 16px). The header band spans full width; inside it, the phrase sits left and the settings group (level, explanation language, "Find my level") sits right, aligned to the bottom. Below 820px the band stacks into one column.

Segmented tabs (Talk / Grammar / Words) sit directly under the band, 18px below it. The Talk screen is a two-column grid: the chat surface (fluid) plus a 280px sidebar with a 28px gap, collapsing to one column below 860px. The chat surface is a fixed-height column (min 520px, up to min(72vh, 780px)) with topic controls on top, a scrolling log and the composer pinned to the bottom. At 1000px and up the topic controls hold a single row.

Grammar uses an auto-fill grid of topic rows (min 240px per column, 24px column gap, no row gap since the rows carry their own hairlines). Lessons and focused flows (placement test, flashcards) narrow to a reading column: 760px for lessons, 560px for the test, 520px for flashcards, centred.

Spacing rhythm runs 4 / 8 / 12 / 16 / 22 / 28px: 8px between sibling controls, 14–16px inside panels, 22px chat padding and sidebar gaps, 28px between major blocks.

## Elevation & Depth

Sohbet is flat. Surfaces are separated by 1px hairlines (İnce Çizgi) and by tone steps: the page is Sofrası, cards are Fincan Tabağı, and tutor bubbles and the composer drop back to Sofrası inside the card. The aubergine band and the flashcard get their weight from colour, not lift. The only shadow in the system is a faint 1px aubergine-tinted shadow under the selected tab, which reads as "pressed into place" rather than floating.

### Shadow Vocabulary
- **Seated tab** (`box-shadow: 0 1px 2px #2E1A4722`): only on the selected segment of the tab control.

### Named Rules
**The Tea Tray Rule.** Things sit on the table; they do not hover over it. Use a hairline or a tone step to separate surfaces. A shadow is allowed only to mark a selected state, and only at the seated-tab strength.

## Shapes

Generously rounded and soft, with radius growing with the size of the surface: 8px chips, 10px fields, 12px notes and answer options, 14px start tiles and composer, 16px cards, 20px chat bubbles, 22px chat surface, 26px flashcard. Every action button and tab is a full pill (999px). Chat bubbles keep a 6px "tail" corner on the speaker's side (bottom-right for the learner, bottom-left for the tutor). Progress bars are 6px pills. Status dots on grammar topics are 9px circles with a 2px ring that fills pistachio when done.

**The Bigger-Softer Rule.** The larger the surface, the larger its radius. Never give a small control a bigger radius than the container it sits in, except pills.

## Components

### Buttons
Pill-shaped, confident, sized for thumbs.
- **Shape:** full pill (999px), minimum 44px tall, 20px side padding, 8px icon gap, Body Strong label.
- **Primary:** Gece Patlıcanı fill with white text (Patlıcan Dark Action in dark mode). One per region: "Start conversation", "Send", "Review now".
- **Ghost:** transparent with a 1.5px İnce Çizgi border and ink text, for secondary actions beside a primary ("Learn key words", "Add word").
- **Tea:** İnce Belli Çay fill with aubergine text, for warm, encouraging actions.
- **Link button:** tea text, underlined with a 4px offset, used inside the band ("Find my level").
- **Disabled:** 45% opacity, default cursor.
- **Focus:** 3px İnce Belli Çay outline, 2px offset, on every focusable element.
- **Feel (direction):** controls should be playful and tactile: a visible press, lively state changes. The incumbent build has few hover or press transitions yet. New work should add press and hover feedback within the reduced-motion rule; exact values are still to be set.

### Tabs (segmented control)
- A pill track in Segment Yatağı with 4px padding and 4px gaps; each tab is a 42px pill with Kül text.
- **Selected:** Fincan Tabağı fill (#3A2D4D in dark mode), ink text, seated-tab shadow.
- **Count badge:** a small tea pill (12px / 700, aubergine text) for the due-word count.

### Chips
- Small 34px tools (8px radius, hairline border, 14px text) for per-message actions such as listen, translate and save; an icon-only variant tightens to 8px padding.

### Cards / Containers
- **Corner Style:** 16px for general cards, 22px for the chat surface.
- **Background:** Fincan Tabağı.
- **Shadow Strategy:** none (see the Tea Tray Rule).
- **Border:** 1px İnce Çizgi.
- **Internal Padding:** 16px for cards, 22px for the chat log, 14px for toolbars.
- **Sidebar panels** are not boxed: a 2px ink rule on top, 12px padding below, then hairline-divided lists.

### Inputs / Fields
- **Style:** 44px tall, 10px radius, 1px hairline border, Fincan Tabağı fill, 16px text. Labels sit above in 13px Label style.
- **In the band:** translucent white fill (8%), 19% white border, white text.
- **Composer textarea:** 48–140px auto height, 14px radius, Sofrası fill, Turkish placeholder ("Türkçe yaz…").
- **Focus:** the global tea focus ring.

### Navigation
- The aubergine band carries the wordmark (Unbounded 700 20px, "sohbet" with a tea-coloured full stop) and the learner settings. Section navigation is the segmented tab control directly beneath it. There is no separate nav bar or side menu.

### Chat bubbles
- **Learner:** Gece Patlıcanı fill, white text, right-aligned, 6px bottom-right tail.
- **Tutor:** Sofrası fill with hairline border, 17px text, left-aligned, 6px bottom-left tail.
- Both cap at min(560px, 88%). Tool chips and a 14px Kül translation line sit under the bubble.

### Correction note
- A Çay Buharı block (12px radius, 10px 14px padding, 14px text) beneath the learner's message, with the fix in Demli Çay Ink 600. This is where the teacher gently points.

### Answer options
- 50px tall, 12px radius, 1.5px hairline border, 17px text; the hover border turns Patlıcan Kabuğu.
- **Correct:** pistachio border on a Fıstık Kabuğu wash. **Wrong:** tea border on a Çay Buharı wash.

### Flashcard
- The one aubergine card inside the work surface: Gece Patlıcanı, 26px radius, min 240px tall, centred. The Turkish word is set in Unbounded (clamp(30px, 6vw, 46px)), the meaning in 20px tea, the hint in Lavanta Gri.

### Grammar topic row
- An unboxed row (min 62px) with a 1px bottom hairline, a 9px status ring at the left (pistachio when done), the topic title in Body Strong and a 14px Kül description. The title underlines on hover.

### Topic motif
A small illustrated object from Turkish daily life that changes with the conversation topic. There are 32 of them, defined in `MOTIFS` in `index.html`.
- **Drawing:** 64×64 viewBox, 2.5px stroke in currentColor with round caps and joins; tea fills (`.a`), pistachio fills (`.p`), saucer-white fills (`.k`), and thick tea strokes (`.s`) for signage. No other colours and no gradients.
- **Where it appears:** (1) In the empty chat, a 76px Çay Buharı tile (22px radius) with the Turkish name and an English gloss beside it. It updates as the learner picks or types a topic. (2) When a chat starts, a pill "scene" marker at the top of the log: a 48px round tile, the Turkish name and "gloss · topic". (3) A large watermark of the same motif at 9% opacity in the chat surface's lower right, behind the messages.
- **Choosing:** each listed topic maps to a motif (`TOPIC_MOTIF`); typed topics match Turkish and English keywords (`MOTIF_WORDS`, first match wins); anything else falls back to the tea glass (İnce belli bardak).
- **Motion:** a 0.45s pop-in (scale 0.82 and −4°, slight overshoot) when the motif changes.

### Header phrase (incumbent, not a system signature)
- The current band shows *konuş·abil·ecek·sin* built from suffix blocks with glosses underneath, entering with a staggered slide (0.7s, cubic-bezier(.2,.8,.2,1), 0.12s steps). This belongs to this header only; do not repeat it on other surfaces.

### Motion
- Motion is short and purposeful: a 0.3s width transition on progress bars and the header's entry stagger. `prefers-reduced-motion: reduce` turns off all animations and transitions, and every new motion must respect that.
- One easing for arrivals: `cubic-bezier(0.16, 1, 0.3, 1)`, through the `enter(node, kind)` helper in index.html (Web Animations API; content stays visible if it fails).
- **Depth (changed 2026-12-13 at the owner's request, replacing the Tea Tray Rule's no-shadow stance):** three soft, layered aubergine-tinted shadows `--sh-1` (bubbles, cards, quick starts, plans), `--sh-2` (chat surface, hovered choices, best plan), `--sh-3` (flashcard). Primary buttons carry a shadow that deepens on hover; fields get a 4px tea ring (`--ring`) on focus. Hover changes border and shadow, never position.
- **Steam** (focal): a tutor reply and a revealed flashcard meaning arrive from blur(5px) and 10px lower to sharp, 520ms, like steam clearing off a glass.
- **Seat:** the selected tab's white seat slides between tabs (main nav and sign-up/log-in) over 340ms.
- Learner bubble slides in from its own side (240ms); corrections unfold from the top with a clip-path (380ms); tab panels, lesson and topic list, and flashcards arrive from the direction of travel (320ms); lesson content rises in a capped stagger (45ms, first 6 items).
- Quiz feedback: a right answer pops (scale 1.025), a wrong one nudges sideways; never red (Warm Mistake Rule).
- Reduced motion: no movement, blur, nudge or pop; arrivals become a 180ms fade, tabs jump.

## Do's and Don'ts

### Do:
- **Do** keep the aubergine band (Gece Patlıcanı) as the one large saturated area per screen; the work surface stays Sofrası and Fincan Tabağı.
- **Do** use tea for attention and pistachio for success, and route every mistake through Çay Buharı and Demli Çay Ink.
- **Do** define every new colour as a `light-dark()` pair and check it in both themes.
- **Do** keep every control at least 44px tall and every text input at 16px.
- **Do** separate surfaces with 1px İnce Çizgi hairlines and tone steps.
- **Do** give Turkish text the larger size wherever it sits next to English.
- **Do** give every focusable element the 3px tea focus ring with a 2px offset.
- **Do** draw new motifs as everyday Turkish objects, places and foods in the motif line style, and always pair them with their Turkish name.

### Don't:
- **Don't** use more than one topic motif in a conversation, or scatter motifs as background pattern or decoration.
- **Don't** use flags, national or religious emblems as motifs.
- **Don't** use red for errors or wrong answers.
- **Don't** set raw İnce Belli Çay (#E49B2D) as text on light surfaces.
- **Don't** add drop shadows to cards, bubbles or panels; only the selected tab is seated with a shadow.
- **Don't** set body copy, buttons or inputs in Unbounded.
- **Don't** reuse the header's suffix-block assembly as a motif on other surfaces.
