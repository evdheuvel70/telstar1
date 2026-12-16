# Page backgrounds (virtual stationery)

Put a PDF from the media library behind the pages of PDF output, such as a letterhead on the
first page and continuation paper on the others. The background is set in CSS, in a template's
styles or its linked stylesheet.

## Quick start

1. Upload the stationery PDF in **Management > Media**, for example as "Acme letterhead" and
   "Acme continuation paper".
2. On the template's **Styles** tab, add the backgrounds to the `@page` rules:

   ```css
   @page {
   	size: A4;
   	margin: 45mm 20mm 25mm;
   	--page-background: media('Acme continuation paper');
   }
   @page :first {
   	--page-background: media('Acme letterhead');
   }
   ```

3. Click **Download PDF** on the **Design** tab to see the result. The Design preview doesn't
   show backgrounds.

## Choosing the background

| Value              | Meaning                                     |
| ------------------ | ------------------------------------------- |
| `media("Name")`    | Page 1 of the media library PDF called Name |
| `media("Name", 2)` | Page 2 of that PDF                          |
| `none`             | No background on these pages                |

- The name is the media item's name. Case doesn't matter, and moving the item to another folder
  keeps it working. Renaming it breaks the link.
- The file must be a PDF. The latest version is used, so replacing the file in the media
  library updates every template that uses it.
- One stationery PDF with two pages (letterhead and continuation) works too:
  `media("Acme stationery", 1)` on `:first`, `media("Acme stationery", 2)` on `@page`.

### Which pages

| Rule           | Pages                              |
| -------------- | ---------------------------------- |
| `@page`        | All pages                          |
| `@page :first` | Page 1                             |
| `@page :left`  | Even pages                         |
| `@page :right` | Odd pages (page 1 is a right page) |

The most specific rule wins: `:first` over `:left` and `:right`, those over plain `@page`.
Between equal rules the last one wins. Named pages (`@page cover`) and `:blank` are not supported
for backgrounds and are ignored.

## Bleed, crop marks, size and position

Stationery from a designer (InDesign, Illustrator) often has bleed and crop marks around the
finished page. The finished page is the PDF's **trim box**, which those applications save in
the PDF. By default the background is:

- **cut to the trim box** when the PDF has one (otherwise its visible page), so bleed and crop
  marks fall away, and
- placed at **actual size**, **centred**, so the design lines up 1:1 with the page.

The media library's detail page shows a PDF's trim size next to its full page size.

Three more properties change this. Like `--page-background`, they can be set per page rule:

| Property                     | Values                                                                                                            | Default                   |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `--page-background-trim`     | 1 to 4 lengths (`mm`, `cm`, `in`, `pt`), like `margin`: cut this much off each side instead of using the trim box | `auto` (use the trim box) |
| `--page-background-size`     | `auto` (actual size) or `fit` (scale to fit the page, keeping proportions)                                        | `auto`                    |
| `--page-background-position` | One or two of `top`, `bottom`, `left`, `right`, `center`, like `background-position`                              | `center`                  |

```css
@page {
	/* A PDF with 3 mm bleed but no trim box */
	--page-background: media('Old letterhead');
	--page-background-trim: 3mm;
}
@page :first {
	/* A small logo sheet in the top left corner */
	--page-background: media('Logo strip');
	--page-background-position: top left;
}
```

## Checks

The **Styles** tab warns about:

- values it can't read,
- names that are not a PDF in the media library,
- pages a PDF doesn't have,
- a background at actual size that doesn't match the page size (checked when the template
  styles set `size`, for page 1 of the PDF). Use the right stationery, or
  `--page-background-size: fit`.

**Download PDF** stops with the same messages when the problems are still there.

## Good to know

- The background is drawn behind the page content. A template that paints its own white page
  (`body { background: #fff }`) hides it.
- Each background is stored once per PDF, however many pages use it, so letters stay small.
- Backgrounds stay out of the way of accessibility: they are marked as decoration, so tagged
  (accessible) PDFs stay valid and links keep working.
- Not yet available: pinning a background to one media version, a media picker in the Styles
  tab, and switching backgrounds off for one output channel (for printing on pre-printed paper).

## Related

- [Template CSS and page layout](template-css.md)
- [Media library](media-library.md)
