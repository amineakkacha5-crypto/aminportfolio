# Mohammed Amin Akkacha portfolio

## Look

A dark photo portfolio: almost black pages, large white headlines, grey screenshots and light film grain. The light theme has a pale grey page with black text. The first screen of the home page stays dark in both themes, because of the photo. The page remembers the chosen theme.

- Large capital headlines in Bebas Neue.
- Figtree for paragraphs, buttons and menus.
- Instrument Sans on the CV, so the page matches the PDF.
- Screenshots are grey and turn to colour on hover. On touch screens they turn to colour near the middle of the screen.
- Thin lines between parts instead of boxes.

`tokens.css` holds the colours, sizes, spaces and the strength of the grain. Change them there first.

## Parts

- **First screen:** the photo with the name beside it. A soft lamp follows the mouse. On phones and upright tablets the photo is above the name.
- **Menu:** on the right edge of wide screens, and hidden while the page moves. Smaller screens have a Menu button.
- **About me:** an arch with a branch for every language. Tablets show the branches on one side. On phones the arch grows a trunk with the languages on it.
- **Slide bar:** 35 lines on the left edge show the place on the page. Hover to see the section names, click to go there, or drag to slide. The arrow keys work too. On phones and tablets it appears on the right edge while the page moves, and only the long line can be dragged.
- **Project pages:** a tilted screenshot next to the title. It opens at full size.

To add a section to the slide bar, give it `data-stop` (its name) and `data-note` (one short line).

To change the photo, replace `assets/portrait.webp`. An upright photo with a black background and the face in the upper third fits best. If its size is different, change `width` and `height` in `index.html` and `aspect-ratio` under `.hero-photo` in `style.css`.

## Screen sizes

- Up to 40rem: phones, one column.
- Up to 62rem: tablets, Menu button, slide bar on the right.
- Up to 76rem: small laptops, language tree on one side of the arch.
- Upright windows: photo above, name below.

## Rules to keep

Every page works without JavaScript and with a keyboard. Movement stops when the visitor asks for reduced motion. The name never covers the face. Labels stay visible above the contact fields. The CV prints on one page, black on white.
