# CLAUDE.md

Guidance for working in this monorepo. These rules describe the code that already exists. Follow them when you add or change code, and match the nearest existing file when in doubt.

## Repo layout

- `apps/mobile`: the React Native app (React 19, RN 0.88, React Navigation, React Query, Zustand).
- `apps/api`: the Express + Postgres API the app calls. Its response shape is the `{ data, meta }` envelope.
- `packages/ui`: shared design system (`Button`, `Card`, `Text`, `Chip`, `Header`, `Icon`, `IconButton`, `States`, theme tokens `colors`, `spacing`). Import from `@repo/ui`. Never import from `apps/*`.
- `docs/`: plans and learning notes. Read `docs/climatelens/learn/` before changing data fetching or climate display.

## Folder structure (apps/mobile/src)

- `api/`: transport, error mapping and query keys (`httpClient.ts`, `errorMapper.ts`, `queryKeys.ts`, `queryClient.ts`).
- `features/<feature>/`: one folder per feature. Holds its `types.ts`, `<feature>Service.ts`, `queries.ts`, pure `present.ts` / `format.ts` files, and its `components/`.
- `components/`: shared components used by more than one feature. Same folder rules as feature components below.
- `hooks/`: shared custom hooks. Every hook file and export starts with `use` (`useDebouncedValue.ts`). A hook used by one feature may stay in that feature's folder (`features/locations/useMyLocation.ts`).
- `hoc/`: higher-order components. One file per HOC, named `with-<name>.tsx`, exporting `with<Name>`.
- `providers/`: React context providers. Create a provider only when props must reach components deeper than one or two levels, so that props are not drilled. File: `<Name>Provider.tsx`, exporting the provider and a `use<Name>` hook that reads it.
- `store/`: Zustand stores. One file per store, named `<name>.store.ts`.
- `utils/`: shared helpers used across features. One concern per file, named `<name>.utils.ts`, kebab-case (`format-number.utils.ts`). A helper used by one component belongs in that component's folder instead.
- `screens/`: navigator screens, named `<Name>Screen.tsx`.
- `navigation/`, `config/`, `app/`, `test-utils/`: unchanged.

## TypeScript

- Never use `any`. ESLint enforces `@typescript-eslint/no-explicit-any` as an error. Also avoid `as any` and `: any` in tests.
- Use `unknown` for values you have not checked yet, then narrow with type guards (`typeof`, `in`, `instanceof`, or a small `isX(value): value is X` function). `readErrorBody` in `src/api/errorMapper.ts` is the model.
- Model data with explicit `interface` or `type` declarations in the feature's `types.ts`. Mirror API payloads exactly and keep the comment that points to the API module.
- Prefer discriminated unions for UI state (`{ kind: 'idle' } | { kind: 'error'; message: string }`), as in `MyLocationStatus` and `WarmingCardState`. Do not use boolean flag combinations.
- Use `import type` for type-only imports. The `@typescript-eslint/consistent-type-imports` rule requires it.
- Use the `~/` alias for anything under `src/` (`~/features/...`). Use relative imports only for siblings in the same folder (`./queries`, `./types`).
- Do not use non-null assertions (`!`) to silence the compiler. Narrow the value, or pass it in as a typed argument. `locationId as number` in `queries.ts` exists only because `enabled` guards it; prefer a guard in new code.
- Keep `tsc --noEmit` (`yarn typecheck`) passing.

## Components

- Use function components only. Export them as named functions (`export function MetricTile(...)`). Use a default export only for screens that the navigator imports (`HomeScreen`, `ExploreScreen`).
- Type props with a local `type XProps = { ... }` (or `interface`) directly above the component. Do not use `React.FC`.
- Keep components presentational. Put data fetching in a query hook, and business logic in a plain `.ts` file (`present.ts`, `format.ts`, `takeaway.ts`, `comparePeriod.ts`). These files are pure functions.
- Each component lives in its own folder, described in "Component folder layout" below. Its styles file exports `useStyles()`, which returns `StyleSheet.create({...})` and reads tokens from `@repo/ui`. Do not hard-code colours, spacing or font sizes; use the tokens. Do not create `StyleSheet.create` at module scope with theme values.
- Use `@repo/ui` primitives (`Text variant="caption" muted`, `Card`, `Button`) before writing new ones. Use the `States` components for loading, empty and error UI.
- Derive values during render rather than syncing them with `useEffect`. Use `useEffect` only to sync with something outside React (a navigation listener, a status bar, a subscription), and always return a cleanup function. `useLightStatusBar` in `HomeScreen.tsx` is the pattern.
- Use `useCallback` and `useMemo` only when a measured render problem or a child that is memoised needs a stable reference. Do not add them by default.
- Use `useRef` for values that must not cause a render, such as the busy guard in `useMyLocation`.
- A component used by one feature lives in `features/<feature>/components/<ComponentName>/`. A component used by several features lives in `components/<ComponentName>/`. A screen lives in `screens/`.

### Component folder layout

Every component gets a folder with the same name as the component. The folder holds:

```
ComponentName/
  ComponentName.tsx          # the component, PascalCase
  component-name.styles.ts   # useStyles(), kebab-case
  component-name.utils.ts    # helpers used only by this component (only if needed), kebab-case
  component-name.type.ts     # types used only by this component (only if needed), kebab-case
```

- Only `ComponentName.tsx` is required; add the other three files when the component needs them.
- Types shared by a feature stay in the feature's `types.ts`. `component-name.type.ts` is for types only this component uses.
- Helpers that more than one component needs go to `src/utils/`, not into a component's `utils` file.
- Components in the older flat layout (`features/<feature>/components/MetricTile.tsx` with `MetricTile.styles.ts` beside it) are not migrated in bulk. Move a component to this layout when you change it.
- Give interactive elements an `accessibilityLabel` and `accessibilityRole` where the visible text is not enough. Keep touch targets at least 44 pt.
- Use `Platform.OS` and the safe-area insets (`useSafeAreaInsets`) for layout. Do not hard-code status bar heights.
- Use `FlatList` or `SectionList` for lists that can grow. Give each item a stable `keyExtractor` based on the id, never the array index.

## Data fetching: React Query only

All server data goes through TanStack React Query. Do not call `fetch` or `axios` from a component, a screen, or a `useEffect`.

Follow the existing layers, in this order:

1. **Transport**: `src/api/httpClient.ts`. Use `apiGet` and `apiPost`. Both return the `{ data, meta }` envelope and throw an `ApiError`. Do not call axios directly in a feature.
2. **Service**: `src/features/<feature>/<feature>Service.ts`. One `async` function per endpoint, typed with generics, that accepts an optional `signal?: AbortSignal` and returns `data`. Example: `getClimateSummary(locationId, signal)`.
3. **Keys**: add every new key to the `queryKeys` factory in `src/api/queryKeys.ts`. Never type a key by hand in a hook. Put every input that changes the result into the key.
4. **Query hook**: `src/features/<feature>/queries.ts`. Export `useXQuery(...)` built on `useQuery`. Pass `queryFn: ({ signal }) => service(..., signal)` so requests cancel when the screen unmounts.
   - Disable a query that has no input with `enabled: input !== null`. Do not fire requests with placeholder ids.
   - Use `placeholderData: keepPreviousData` for search and period controls that change often, so the UI does not flash a spinner.
   - For one-shot lookups started by a button press, export a `queryOptions(...)` factory (`nearestLocationQuery`) and call `queryClient.fetchQuery`.
5. **Mutations**: use `useMutation`. Invalidate related keys in `onSuccess` through `queryClient.invalidateQueries`. Do not write to the cache by hand unless you have a clear reason.

Rules that follow from this:

- Retries and caching are configured once in `src/api/queryClient.ts`. Do not add per-query `retry` values unless a query has a documented reason.
- Errors reach the UI as `ApiError`. Show `error.message` for user-facing text and use `error.retryable` to decide whether to show a retry button. Do not show raw axios or `Error` messages.
- Loading and error state come from the query result (`isPending`, `isError`, `error`, `refetch`). Do not copy server data into `useState`.
- Client-only state (which places the user recently opened, the selected place) lives in a Zustand store, not in React Query. Stores live in `src/store/` as `<name>.store.ts`. The existing feature-level stores (`features/locations/*Store.ts`) stay where they are until they are next changed. Use `persist` with `createJSONStorage(() => AsyncStorage)` when it must survive a restart, with a `name`, a `version`, and a `partialize` that keeps data but not functions.
- Use `useQueryClient` in hooks to read or invalidate the cache.

## Navigation

- Route names and params are typed in `src/navigation/types.ts` (`MainTabParamList`, `RootStackParamList`). Add a route there before you navigate to it.
- Use `navigation.navigate('Name', params)` with typed params. Pass only serialisable objects. Pass a full `Location` object when the next screen needs it, as `LocationDetails` does.
- Use `CompositeScreenProps` for screens inside tabs that also reach the stack, as `HomeScreen` does.

## Configuration and environment

- Read configuration only through `src/config/env.ts` and `src/config/features.ts`. Do not read `react-native-config` directly in feature code.
- Feature switches live in `src/config/features.ts`. Turn a feature off there rather than deleting its code (the Climate Map is off for now).

## Styling and theme

- Use the theme from `@repo/ui` for colours, spacing, radii and typography. Add a new token to `packages/ui/src/theme` if you need a value that appears more than once.
- Support light and dark mode. `App.tsx` reads `useColorScheme()` for the status bar; components should use the theme tokens so they adapt.

## Tests

- Do not add or update test cases unless the user explicitly asks for them in the prompt. Existing tests are left as they are.
- When a change would normally need a test, say so in the final message and leave the test out.
- Verification for every change is typecheck, Prettier and lint only (see below).

## Code style and tooling

- Prettier: single quotes, semicolons, 2-space indent, 80-column lines, trailing commas where ES5 allows, `arrowParens: 'avoid'`, `bracketSameLine: true`.
- Import order is enforced by ESLint: `react` and `react-native` first, then external packages, then `@repo/**` and `~/**`, then relative imports, with a blank line between groups and alphabetical order inside each group.
- No import cycles (`import/no-cycle`). If two features need each other, move the shared type or function into `src/features/<shared>/` or `packages/ui`.
- Use `console.warn` or `console.error` only. ESLint warns on any other `console` call.
- Use `eqeqeq` (`===`), `const` by default, and object shorthand.
- Before you finish, run `yarn typecheck`, `yarn lint` and `yarn format:check` (Prettier). Do not run or add tests unless asked.
- Commit messages follow Conventional Commits (`feat(mobile): ...`, `docs(climatelens): ...`), enforced by commitlint.

## Performance

- Lazy-load heavy screens only if navigation timing shows a problem. Measure first.
- Keep large lists virtualised. Do not render a long `.map` inside a `ScrollView`.
- Do not store server responses in Zustand or `useState`. React Query already caches them.
- Avoid inline object literals passed to memoised children in hot paths. Fix the measured problem, not every instance.

## Checklist for a new feature

1. Add types to `features/<feature>/types.ts`, mirroring the API.
2. Add the endpoint function to `features/<feature>/<feature>Service.ts`, using `apiGet` or `apiPost`.
3. Add a key to `src/api/queryKeys.ts`.
4. Add the query or mutation hook to `features/<feature>/queries.ts`.
5. Put pure formatting or mapping in `present.ts` or `format.ts`.
6. Build components as function components in `<ComponentName>/<ComponentName>.tsx`, with `component-name.styles.ts` using `useStyles()`.
7. Add routes and params to `navigation/types.ts` if a screen is added.
8. Confirm `yarn typecheck`, `yarn lint` and `yarn format:check` pass. Add tests only if the user asks.
