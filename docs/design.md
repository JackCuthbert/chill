# Design

- The typeface is Cabin, from `@fontsource-variable/cabin`, imported in `src/main.tsx` and set in `src/styles/base.css`. Its lightest weight is 400. Cabin has no Japanese characters, so Hiragino Sans, Yu Gothic and Noto Sans JP follow it in the font list.
- `src/styles/tokens.css` holds every colour, border, shadow, radius and type size, for light and dark mode. Change the look there. Surfaces are flat: white panels with thin borders on warm grey.
- `src/ui.tsx` holds the shared components: buttons, panels, rows, radio lists and cards, sliders, steppers, switches, inputs, notes and dialogs. `src/styles/components.css` styles them.
- `src/styles/app.css` holds the layout of the pages, the stage, the bell timeline and the language menu.
- On a phone, screens 640px wide or less, the header hides the app name and puts the pages and the language icon in one row. The pages scroll sideways when the labels do not fit. The dial shrinks to fit the screen's width and height, and the time inside it shrinks with it.
- The four Rams colours each have one job: green for actions, selection and finished sessions, blue for paused and informational states, and orange and yellow for the bells. The bells use blue, orange and yellow. These colours mark shapes only; text stays charcoal or off-white.
