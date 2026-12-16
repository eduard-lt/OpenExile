# Economy page test

For the new **Economy** page (under **In game**). It needs the internet but not the
game, so you can do it with the game closed. Nothing on this page presses keys or reads
the screen or clipboard.

Write down anything that looks wrong. Screenshots help, and so does what poe2scout.com
shows for the same item at the same time.

## 1. First open

- [ ] Open **Economy**. Within a few seconds the top says **Conquerors of Wraeclast** and
      the **Currency** list fills in, highest price first.
- [ ] Divine Orb's price is close to what poe2scout.com and the in-game Currency Exchange
      show. Note both numbers.
- [ ] The **Exchange, last hour** column has numbers for the common orbs (divine, chaos,
      annulment). Note any row where it is far from the poe2scout price.
- [ ] Each row has the item's picture (they fill in a moment after the list). Open the
      page again later: pictures show at once (kept on disk).
- [ ] The 24 h and 7 days changes and the small trend lines look plausible.

## 2. Find, sort and categories

- [ ] Type part of a name in **Find by name**: the list narrows. Esc clears it.
- [ ] Try each sort. Rows without a price go to the end.
- [ ] With the window wide, the categories are a list on the left with their pictures
      (Currency, then Uniques); the open one is an ivory label. Narrower, they move into a
      menu above the list. Pick a unique category, such as Accessories: names and base
      types show, no exchange column.
- [ ] Prices show the exalted (or divine) picture next to the number. **Listed** shows how
      many are listed. Rising prices and trend lines are green, falling ones red.

## 3. Price chart

- [ ] Click **Divine Orb**: a chart of the last week opens above the list. Move the mouse
      over it: the readout follows. Click the chart and use the arrow keys.
- [ ] Click a unique: its chart covers more weeks (one point every 6 hours).
- [ ] **Close** closes the chart. Clicking the same name again also closes it.

## 4. Requests and limits (the main check for this step)

- [ ] Open **Source limits** at the bottom. Copy everything it lists for **poe2scout**
      and **GGG currency exchange** (status and headers) into your notes. A check from
      the PC found no rate-limit headers from either source, so expect only cache
      headers (age, cache-control) here.
- [ ] Switch pages and come back within 15 minutes: the list shows at once ("Prices
      fetched N minutes ago" at the bottom stays the same), because it came from the cache.
- [ ] Turn off the internet (or Wi-Fi) and open another category you looked at before:
      it shows with a yellow note saying how old the prices are. A category you never
      opened shows a red message and **Try again**.
- [ ] Turn the internet back on and click **Try again**: the list loads.

## 5. Window sizes

- [ ] Make the window narrow (about 500 px): the trend and exchange columns hide, the
      chart still fits.

## 6. Overview, starred items and search (round 2)

- [ ] The page opens on **Overview**: a Divine Orb card (price in ex), up to three
      "Most traded, last hour" cards, **Rising today** and **Falling today** (currency
      only, items listed fewer than 5 times left out), and your **Starred** cards.
- [ ] Open a category and press the star before an item: it turns ivory, the count next to
      **Starred** in the sidebar goes up, and the item shows under **Starred** and on the
      overview. Close and reopen the app: it is still starred.
- [ ] Type in **Search every item** (2 letters or more): items from every category show
      under "In other categories" with their price. Clicking one opens its category and
      its chart.
- [ ] **Auto / ex / div** switches every price. It stays after a restart.
- [ ] In a chart, the range buttons (1 day / 3 days / 1 week for currency, 1 week / 2 weeks
      / All for uniques) change the chart and the "Low · High" line next to them.
- [ ] Note anything you would want on the overview that is missing.
