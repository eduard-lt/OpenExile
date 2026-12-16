# My listings test

For the **My listings** page. It only reads the trade site; nothing is sent to the game.
You need at least a few items listed (merchant tab or public stash tab), ideally a unique,
a stack of currency and a rare.

Write down anything that looks wrong, with a screenshot of the page and of the trade site.

## 1. Load

- [ ] Open **My listings** (In game group). Type your account name as the trade site
      shows it, with the number after # (for example `Name#1234`).
- [ ] Click **Load my listings**. The first 10 items show, most expensive first, with a
      line "N listed in <league>, showing 10".
- [ ] Does N match what the trade site shows for your account? Click **Open on trade
      site** and compare.
- [ ] Close and reopen the app: the account name is still there.
- [ ] With more than 10 items: **Show 10 more** adds the next 10.
- [ ] A wrong name (`Nobody#0000`): the page says nothing is listed or shows the trade
      site's message, and the app keeps working.

## 2. Prices

- [ ] Uniques and currency show "today …" and a flag right away. Is today's price close
      to the Economy page?
- [ ] A stack of currency is compared per item ("each"), not per stack.
- [ ] A rare shows **Check price**. Click it once: one price check runs, then "today
      List at …" and a flag. Is the List at price close to what you would ask?
- [ ] Is your own listing left out of that check? (List a rare far under market: the List
      at price should come from the other sellers.)
- [ ] Flags: more than 10% under today's price says **Listed too cheap**, more than 10%
      over **Listed too high**, else **About right**. The tally at the top adds up.

## 3. Limits

- [ ] Nothing loads until you click. Leaving the page and coming back sends nothing.
- [ ] Click Check price on several rares quickly. If the trade site asks to wait, the row
      says so and nothing is retried.
- [ ] With "Ask the trade site directly" off (Price check page), the page warns and
      cannot load.
