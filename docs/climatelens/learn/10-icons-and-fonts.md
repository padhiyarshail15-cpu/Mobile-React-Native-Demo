# Icons and fonts in React Native (the Icons and font slot)

Two things make an app look designed instead of default: **icons** and **a font**. Both need a native step, which is why
they were deferred from Week 1.

## 1. Icons

```
lucide-react-native      the icons (each one is a small React component)
react-native-svg         draws SVG on screen (native code, so `pod install` + a rebuild)
@repo/ui  Icon           a wrapper that takes the icon as a prop
```

An icon is just SVG paths. `react-native-svg` is the native part that can draw them, which is why adding it changes
`Podfile.lock` and needs an iOS rebuild. Lucide sits on top of it.

### Why the `Icon` wrapper takes the icon as a prop

```tsx
<Icon icon={House} size={24} color={color} active={focused} />
```

`packages/ui` is shared code and must not import `lucide-react-native`: the monorepo keeps two copies of React (one
per workspace), and libraries that use React hooks would break there. So the **app** imports `House` and hands it to
`Icon`. `Icon` only needs "a component that accepts `size`, `color`, `fill`", which is the `IconGlyph` type.

### Outline and filled

Lucide icons are outlines. For the active tab we add `fill={color}` with `fillOpacity={0.2}`: the outline stays crisp and
the inside gets a light tint. A solid fill would hide details such as the door of the house.

### Accessibility

An icon is decoration. The button or tab carries the name ("Home"), so `Icon` is hidden from screen readers
(`accessibilityElementsHidden`, `importantForAccessibility="no-hide-descendants"`). Otherwise VoiceOver or TalkBack
could read the same thing twice. In tests, testing-library also skips hidden elements, so a test that looks for the
icon must pass `{ includeHiddenElements: true }`, which doubles as proof that it is hidden.

## 2. The Inter font

```
apps/mobile/assets/fonts/Inter-Regular.ttf, Inter-SemiBold.ttf
        │  npx react-native-asset      (reads react-native.config.js)
        ├─ iOS      copies into the Xcode project, adds UIAppFonts to Info.plist
        └─ Android  copies into android/app/src/main/assets/fonts
```

- **Name to use:** iOS looks a font up by its PostScript name, Android by its file name. Inter's static files have both
  equal (`Inter-Regular`, `Inter-SemiBold`), so one `fontFamily` string works everywhere.
- **No `fontWeight`:** Android ignores `fontWeight` for custom fonts, so each weight is its own family. The `fonts`
  token holds the two names, and `typography` uses them.
- **Fallback:** if a font file is missing, React Native draws the system font, so the app never shows blank text.
- **Licence:** Inter is under the SIL Open Font License, which allows bundling in an app. We keep the licence text in
  `assets/licenses/`, outside the linked folder so it is not copied into the app as a resource.

## 3. Things that went wrong, and why

- **Jest and `.mjs`:** Lucide's React Native entry is an ES module in an `.mjs` file. Jest does not transform `.mjs`, so
  the tests failed with `Unexpected token 'export'`. The package also ships a CommonJS build, so `jest.config.js` maps
  `lucide-react-native` to it. Overriding `moduleNameMapper` replaces the shared one, so the `~` alias is repeated.
- **A missing icon:** this Lucide version has no `History` icon. Check the `.d.ts` for a name before using it; a wrong
  import is `undefined` and crashes only when rendered.
- **Linker side effects:** `react-native-asset` linked the licence `.txt` as an app resource too, and removed a comment
  from `Info.plist`. Always read the diff after a tool edits native files.

## Try it

```
yarn workspace mobile pods
yarn workspace mobile ios:dev
```
