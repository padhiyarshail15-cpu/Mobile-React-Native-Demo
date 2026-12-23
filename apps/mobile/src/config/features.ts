// Features that are built but switched off for now. A switched-off feature has no entry point and
// no route, so nobody can reach it, but its code stays in the repo and keeps passing its tests.
//
// map: the Climate Map. Switched off on 2026-12-03 until the basic features are done. What exists,
// what is left, and how to switch it back on: docs/climatelens/future/climate-map.md
// assistant: Ask Climate AI. When off, the tab shows a placeholder and Home has no link to ask.
export const FEATURES: { map: boolean; assistant: boolean } = {
  map: false,
  assistant: true,
};
