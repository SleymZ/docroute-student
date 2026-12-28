# Product

<!-- impeccable:product-schema 1 -->

> Written 2026-12-24 from CLAUDE.md, docs/STATUS.md, docs/ACCESS.md, docs/I18N.md and the code.
> The owner delegated idea, structure and look on 2026-12-24 ("you may change both the idea and
> the structure of the site"); lines marked *(inferred)* were not confirmed in words.
> Updated 2026-12-28 after the owner asked whether anybody would pay for the site: the check of the
> papers was added. Lines marked *(proposed)* wait for the owner.

## Platform

web

## Users

People who want to move to a European country and do not know which papers they need and by when.
Four purposes: study, work, family, business. Many come from Russian-speaking countries, India,
China and Latin America; the site is in English, Russian, Spanish, Chinese and Hindi.

*(inferred)* The first visit is on a phone, in the evening, from a short video or a friend's link,
with many tabs about visas already open. The job: find out today whether there is still time, and
what to do first.

Secondary: people who already live in Europe and look up admission rules or registration duties.

## Product Purpose

DocRoute takes a passport, a country, a purpose and the day someone wants to be there, and counts
back to the day of every document. It is free, open without an account, and links every rule to its
official page. Success: the visitor leaves with their own dates (saved in a calendar, as a picture
or as a link) and opens the official page of the first step.

The second half of the job comes months later, with the papers in hand: will the office take them?
The check (`/check`, Slovakia and Czechia) asks for the date, the stamp and the translation of every
paper and says what is wrong with it on the day of filing, what to order again and on which day. It
prints the list for the counter in Slovak or Czech and writes the letter to the embassy.

## Positioning

The dates are counted from the longest official decision time and checked against the authority's
own page, and the site says plainly what it has not checked. Forums and agencies give advice;
DocRoute gives the last day for each paper, with the source.

Dates and lists can be found elsewhere for free, and people need them once. What they pay agencies
and lawyers for is the certainty that the folder will be accepted. That is why the check of a
person's own papers is the part that could be sold (docs/PAYMENTS.md).

## Operating Context

University application rounds, criminal record certificates, apostilles, translations, embassy
appointments, residence cards, registration at the foreign police. Several papers have a window: too
early is as wrong as too late (a criminal record must be no older than 90 days on the day of filing).

## Capabilities and Constraints

- Exact dates: Slovakia and Czechia (all four purposes). Checked steps without a decision time:
  Austria, Germany, Switzerland, student residence in Poland. Other EU countries: official links only.
- Kinds of answer: dated, steps, links, free (EU/EEA/Swiss passports), own country, blocked.
- Check of the papers: Slovakia and Czechia, first residence permit applied for from abroad, all four
  purposes. The answers stay in the browser. Other countries get no check until their rules are read.
- 78 checked study programmes with 2027/28 deadlines; Top 100 universities as reference.
- Every rule has a source and a check date. Dates, sums and rules are never invented or rounded up;
  "coming soon" is never mixed into matching; no grade conversion; citizenship and countries without
  a checked route get official links only.
- An account only stores things (My route, ticks on every device, saved universities, stories).
  Payments are hidden, their code stays.
- Next.js 16 app, Supabase, Vercel. Text is written in English and translated at render time
  (docs/I18N.md); new text must be added to the catalogs. The form works without JavaScript.
- Both colour themes, five languages, print/PDF, calendar file, share picture, short links.

## Brand Commitments

- Name DocRoute. Logo: globe with Europe, plane, swoosh; "Doc" in the text colour, "Route" in coral
  (`src/components/Logo.tsx`). The logo does not change.
- Plain, calm, exact voice. No promises of admission or approval. Not a law firm; the note stays.
- The owner is not named on the site; contact docroutestu@gmail.com; non-commercial beta.
- Cookie choice: two buttons of equal weight.

## Evidence on Hand

- Verified programmes and rules in `src/data/*`, with source links and check dates.
- University photos with author and licence (`src/data/university-photos.ts`), otherwise the photo Wikidata
  has for the same university in the same country (`src/lib/wikimedia.ts`). Never a picture of another
  place. Flags in `public/flags`.
- No testimonials, customer counts, press or partner logos. Do not invent any. Stories on `/stories`
  are user content, moderated.

## Product Principles

1. The answer comes before any question about the visitor: a complete plan is on the first screen.
2. Say what is known and what is not, in the same breath.
3. A date is only useful with the place, the rule and the page it comes from.
4. Nothing is locked during the beta: free and no account. If something is sold later, it is the check
   of a person's own papers, with the price shown before they start, and never the dates, the lists
   or a warning *(proposed)*.
5. The first click is obvious: the page says in one sentence what to press and what will happen.

## Accessibility & Inclusion

WCAG 2.1 AA contrast, visible focus, keyboard operation, reduced motion, text that survives Hindi and
Chinese line heights. Old phones and slow connections are normal for this audience.
