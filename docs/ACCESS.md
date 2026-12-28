# Access: guest, Free and Plus

Owner decision 2026-11-05. Change only with the owner.

**Open beta (relaunch 2026-12-23, `OPEN_BETA = true` in `src/lib/access.ts`):**
everything is free and most of it works without an account. An account only
stores things.

| Feature | Guest | Account |
| --- | --- | --- |
| Timetable, every route and step, deadlines, universities, countries, stories | yes | yes |
| Dates, PDF, PNG, calendar file, share picture | yes | yes |
| Country quiz (`/match`) | yes, answers only in the address | yes, answers kept |
| Check of the papers (`/check`), list for the office, letter to the embassy | yes, answers only on this device | the same |
| Ticking steps off | on this device | on every device |
| My route (one per account), saved universities, writing a story | no, sent to sign-up | yes |

Migration `20261223120000_open_beta.sql` makes `has_plus()` true for every
signed-in account; My route cannot save without it.

**When Plus goes on sale:** set `OPEN_BETA = false` and restore the plan check
in `has_plus()` with a new migration. Everything below describes that state;
plans, payments and their code are kept for it.

**Free Plus month (owner decision 2026-11-18):** until 18 December 2026
inclusive (`FREE_PLUS_UNTIL = 2026-12-19T00:00+01:00` in `src/lib/access.ts`,
same date in `has_plus()`, migration `20261118120000_free_plus_month.sql`)
every registered account gets Plus. Guests still need an account. Plus is not
sold during the month (checkout returns `free-plus-month`); plans and payments
are kept and apply again afterwards. The month is used in promotion. Code: `src/lib/access.ts`
(rules), `src/hooks/useAccess.ts` (the visitor's plan in the browser),
`src/proxy.ts` (guest redirect), `src/components/Plus.tsx` (locked features),
page `/plus` (the comparison shown to visitors).

| Feature | Guest (no account) | Free (account) | Plus |
| --- | --- | --- | --- |
| Explore, Top 100, university pages, home map → country universities | yes | yes | yes |
| Stories (read) | yes | yes | yes |
| Build a route (every `/route/*` page, `/explore/profile`) | no — sent to sign-up at once | yes | yes |
| Country match quiz (`/match`): answers and the three countries, answers kept only in the address (owner decision 2026-12-06) | yes | yes | yes |
| Saving the move profile (`/account/match`, window "Three countries" on `/account`; table `move_profiles`; "Save my countries" on `/match`) | no — sent to sign-up, then saved | yes | yes |
| Steps per stage | — | only the key steps are open: the first step of each stage and every "Needs attention" step (`stepAccess`). The others stay in place as locked cards with no text (`LockedStep`), plus "N steps in this stage locked" | all open |
| Own move/start date, deadline planner, dated steps | — | no (a `move=` date in the address is ignored) | yes |
| Check of the papers (`/check`, 2026-12-28, `paperCheck` in `src/lib/access.ts`): proposal, the owner decides | no | no | yes |
| Email reminders | — | no | yes, **not built yet** (shown as "coming soon"; not part of what is sold) |
| Save to My route (`confirmed_routes`) | — | no (enforced by RLS too) | yes, one per account |
| PDF (print) and PNG of the route | — | no | yes |
| Ticking steps off | — | yes | yes |
| Write a story | — | yes (moderated) | yes |

## How the plan is stored

- Table `account_plans` (migration `20261105120000_account_plans.sql`): one row
  per account; no row means Free. `plan` is `free` or `plus`, `plus_until` is an
  optional end date, `source` is `manual`, `beta` or `payment`.
- People can only read their own row. Nobody can write through the API: the
  owner grants Plus in the Supabase SQL editor, and Whop payments write rows
  with `source = 'payment'` through `apply_whop_membership()` (server secret
  key only; see docs/PAYMENTS.md). Owner grants are never shortened by a
  payment event.
- `public.has_plus()` is used by RLS: inserting or changing a confirmed route
  needs Plus. Routes confirmed before 2026-11-05 can still be opened and removed.

Grant Plus to a beta tester:

```sql
insert into public.account_plans (user_id, plan, source, note)
select id, 'plus', 'beta', 'beta tester'
from auth.users where email = 'tester@example.com'
on conflict (user_id) do update set plan = 'plus', plus_until = null, source = 'beta';
```

Remove it: `update public.account_plans set plan = 'free' where user_id = (select id from auth.users where email = '…');`

## Limits

- The check of the papers runs in the browser, and so does its gate
  (`PaperCheck` shows `PlusFeature` without Plus). That is enough for a beta
  and not for money: before it is sold, the rules and the result have to come
  from the server for accounts with Plus only.
- Locked steps (decision 2026-11-05): the title, text, date and sources of a
  locked step are never rendered, not even blurred, so a screenshot or the
  page's HTML shows only grey bars. Route builders still run in the browser,
  so the data is in the JavaScript bundle; someone reading the code could
  find it. Real enforcement for the
  checklist needs server-built routes (with the paid route PR).
- Email reminders need a mail provider and a scheduled job; planned with
  the paid route.
