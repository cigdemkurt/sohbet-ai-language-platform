# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Adult learners of Turkish at CEFR levels A1–C1, with no single primary segment (confirmed: all equally):

- foreigners living in Turkey who need Turkish for daily life (cafés, taxis, errands, paperwork);
- self-directed learners anywhere, learning for culture, series, travel or family;
- course and exam students (e.g. TÖMER) who want extra practice alongside class.

The interface is in English; grammar explanations can be given in the learner's own language (English, Arabic, Russian, German, Spanish, Persian, Korean, French, Japanese, Chinese). Learners may not share a script direction (Arabic and Persian are right-to-left).

## Product Purpose

Sohbet ("conversation") gets learners speaking Turkish. Success is a learner who can hold real conversations at their level and keeps coming back to practise.

## Positioning

Three connected parts in one place: conversation practice, grammar, and vocabulary feed each other instead of living in separate apps. Words met in a chat become flashcards; grammar lessons end in guided practice chats; the placement level shapes all three. A general AI chatbot gives conversation without structure, and a drill app gives structure without conversation; Sohbet joins them.

## Operating Context

- **Talk:** pick a real-life topic (dozens, e.g. introducing yourself, ordering tea and simit at a café, taking a taxi) or type your own; optionally learn key words first; then chat with an AI tutor that corrects mistakes as you go. Listening and microphone input use the browser's Turkish speech voice (best in Chrome/Edge).
- **Grammar:** lessons by CEFR level with exercises and guided practice chats.
- **Words:** a personal deck, including words collected from chats, reviewed with spaced-repetition flashcards.
- **Placement test** ("Find my level") sets the learner's level; level and explanation language are chosen in the header.
- Typical session: short, repeated practice, often on a laptop or phone, sometimes speaking aloud.

## Capabilities and Constraints

- Single-page app in `index.html` (plain HTML/CSS/JS, no build step); `server.js` is a dependency-free Node 18+ server that proxies AI requests to the Anthropic API and keeps the API key server-side. The page also runs inside claude.ai using Claude's built-in features.
- Word list and level are stored in the browser (localStorage); there are no accounts yet.
- The server binds to 127.0.0.1 only, with a simple per-visitor rate limit.
- **Goal:** launch publicly as a paid product. Before going online it needs sign-in, payment, and per-user limits. Undecided: pricing, plans, free tier, launch date, hosting.

## Brand Commitments

- Name: **sohbet** (lowercase wordmark in the current build).
- Voice: a friendly private teacher; confident, playful, never childish.
- Topic motifs (confirmed 2026-12-10): each conversation shows an illustrated object from Turkish daily life that matches its topic (e.g. Galata Tower for travel, baklava for sweets), with the tulip-shaped tea glass as the default.
- The current header assembles *konuş·abil·ecek·sin* ("you'll be able to speak") from its suffixes. Confirmed as belonging to that header only, not a binding brand signature. (Teaching the suffix logic is still a product principle; see below.)

## Evidence on Hand

- Working prototype: `index.html`, `server.js`, `README.md`.
- No users, testimonials, reviews, learner results, partner schools, or pricing exist yet. Do not invent any of them.

## Product Principles

1. **Speaking first.** Every part leads back to real conversation; grammar and words serve the chat, not the other way round.
2. **One loop, not three tools.** What a learner meets in one part should show up in the others.
3. **A teacher, not a test.** Correct warmly and in context; explain in the learner's own language when it helps.
4. **Show how Turkish works.** Make the suffix logic of the language visible instead of asking learners to memorise whole forms.
5. **Respect every level.** An A1 beginner and a C1 learner should both feel the product was made for them.

## Accessibility & Inclusion

- Mixed native languages and scripts, including right-to-left (Arabic, Persian) for explanations.
- Speech features depend on browser support; typing must always work as a full alternative.
- No formal standard set yet; WCAG 2.2 AA is the working assumption, not a confirmed requirement.
