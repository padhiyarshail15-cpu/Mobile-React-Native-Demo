# The Compare screen (W5D2)

W5D1 built the endpoint. W5D2 is the screen that uses it: choose two places, pick a variable and a period, and read the
answer. Nothing on this screen does climate maths. The server already worked out every number and sentence, so the app
only chooses what to ask, and shows what comes back.

```
CompareScreen (state: first place, second place, variable, period chip, which picker is open)
  → both places chosen?  no → a hint, nothing is sent
  → params = { locationIds: [a, b], variable, from, to }
  → useCompareQuery(params)  →  postCompare  →  POST /climate/compare
  → ComparisonResult   |   IncompatibleNotice (422)   |   ErrorState (anything else)
```

## A POST that is used like a query

`useMutation` is for things that change data. Compare changes nothing: the same request always gives the same answer. So
the app uses `useQuery`, with the POST wrapped in a function (`postCompare`). That gives it, for free:

- **a cache keyed by every input** (`['comparison', { locationIds, variable, from, to }]`), so going back to a pair you
  already looked at is instant;
- **retry on network trouble**, using the same rule as every other read;
- **no request until it is ready**: with fewer than two places, `queryFn` is `skipToken`, which means "do not run".

`placeholderData: keepPreviousData` keeps the last answer on screen while a new variable or period loads. The screen
shows "Updating…" instead of a spinner, and it draws names and numbers from the **answer** (not from the slots), so a
chart is never labelled with a place it does not show.

## Choosing a place

Each slot is a button. Tapping it mounts `PlacePickerSheet`, a bottom sheet built on React Native's `Modal`:

- search at the top, with the same debounce and two-character rule as Explore;
- the places saved with the heart come first, then Popular (or the search results);
- the place chosen in the **other** slot is left out, so a place can never be compared with itself;
- a saved place is not listed twice.

The sheet is mounted only while it is open, so every opening starts with an empty search.

## When the server says no

The server answers `422 INCOMPATIBLE_DATASETS` with a list of reasons. The app's error mapper keeps that list on
`ApiError.details`, so the screen can show it:

```
These places can't be compared fairly
• There is no humidity data for Ahmedabad from 2017 to 2026.
Try a different place or variable.
```

There is no Retry button, because asking again gives the same answer. Other errors (offline, the server waking up) get
the normal error state with Retry.

## The chart

The History chart (`TimeseriesChart`) gained one optional prop, `secondSeries`. It uses the same line slot the dashed
baseline uses, so a chart has either a baseline or a second place. The axis is calculated over **both** series, so
neither line can leave the plot. The two places keep fixed colours (green and blue) whatever variable is shown, and each
slot carries a dot of its colour, so the slots double as the legend.

Two places in one grid cell (Ahmedabad and Gujarat's capital) have identical values, so the second line covers the first.
That is correct, and the "Good to know" list says why.

## Testing

- `comparePeriod.test.ts`, `compareSeries.test.ts` (in `comparePeriod.test.ts`): the period chips and the split of the
  server's rows into one series per place.
- `PlacePickerSheet.test.tsx`: search, saved places first and not repeated, the other slot's place left out, the short-query
  hint, no results, close.
- `CompareScreen.test.tsx`: the whole flow with a fake server: nothing is sent until two places are chosen, the request
  carries the right ids, variable and years, the result, disclosed differences, "Updating…", a `422` with its reasons and
  no retry, and a retry after a temporary error.
- `httpClient.test.ts`: `apiPost` sends a JSON body and keeps the reasons of a `422`.
