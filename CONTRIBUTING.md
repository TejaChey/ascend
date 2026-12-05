# Contributing to Ascend

Thanks for looking. Ascend is a small project, and the place where outside eyes help most is the **UI**.

## Design suggestions for the UI

If something in the app looks off, feels slow, is hard to read, or you have an idea for a screen, please share it:

1. Open an issue with the **Design suggestion** template ([new issue](https://github.com/TejaChey/ascend/issues/new/choose)).
2. Say which screen it is (System, Forge, Fuel, Gates, Guild, Hunter, Settings, or a window that pops up over other apps).
3. Add a screenshot or a sketch if you can, even a rough one: a photo of a paper drawing is fine.
4. Say what feels wrong and what you would do instead. A reason ("the button is hard to reach with one thumb") helps more
   than a preference ("make it blue").

Mock-ups from any tool are welcome: Figma, Stitch, Penpot, or an edited screenshot.

### What the UI aims for

- **Two looks, kept apart.** Windows that pop up over other apps are System windows: sharp, dark, glowing edges, read in
  two seconds. The app's own pages are calm and clear, like a well-made phone app: generous spacing, one accent colour,
  real numbers.
- **Mobile first.** Phones from 320 px wide, one thumb, no hover (a phone has none), tap targets of at least 44 px.
- **Kind, not addictive.** No streak shaming, no dark patterns. The Lantern ("I'm not okay") must always be one tap away.
- **Light on the phone.** Animations use transform and opacity only; nothing should drop frames on a mid-range phone.

## Code changes

Pull requests are welcome too. Before a big change, open an issue so we can agree on it first. Please keep to what is
already there: plain HTML, CSS and JavaScript in `prototype/system-window/` (no frameworks or build steps), and run the
tests (`node --test prototype/test/`) before you send it.

## Art

Do not add art from *Solo Leveling* or any other work you don't have the rights to. Original art and icons are welcome.
