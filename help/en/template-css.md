# Template CSS and page layout

How CSS shapes a template's printed pages: page size and margins with `@page`, different first,
left and right pages, page numbers and other text in the page margins, and page breaks. PDF
output is made by Chromium (through the Gotenberg PDF service), so everything Chromium supports
for printing works, and nothing more.

## Where the CSS comes from

A template's output uses two style sources, applied in this order:

1. **The linked stylesheet** (optional): a shared style from **Management > Styles**, chosen on
   the template's **Links** tab. The template always uses its latest version.
2. **The template styles**: the CSS on the template's **Styles** tab, saved with the template.

Because the template styles come last, they override the shared stylesheet when both set the
same thing. A good split: fonts, colours and paragraph styles in a shared stylesheet that every
template of a brand links to; the page layout (`@page`) and anything specific to one letter in
the template styles.

A new template starts with:

```css
@page {
	size: A4;
	margin: 20mm;
}
```

CSS is not personalized: `{{fields}}` only work in the template HTML, not in its styles.

## Page size and margins: @page

```css
@page {
	size: A4; /* or A5, A3, Letter, Legal, ... or a width and height: 210mm 297mm */
	margin: 45mm 20mm 25mm; /* top, left/right, bottom: like the margin property */
}
```

- `size` takes a name (`A3`, `A4`, `A5`, `B4`, `B5`, `Letter`, `Legal`, `Ledger`), optionally
  followed by `portrait` or `landscape` (`size: A4 landscape`), or one or two lengths.
- `margin` takes 1 to 4 lengths like the normal `margin` property, or use `margin-top`,
  `margin-right`, `margin-bottom` and `margin-left`. Use `mm`, `cm`, `in` or `pt`.
- The margins are where the page content (the template's HTML) is kept out of. They are also
  where page numbers and other margin text go (see [Page numbers](#page-numbers-and-margin-text)).
- Without an `@page` rule the PDF is A4 with no margins.

### First, left and right pages

```css
@page :first {
	margin-top: 90mm; /* room for the address window and letterhead on page 1 */
}
@page :left {
	margin-left: 25mm; /* even pages */
}
@page :right {
	margin-right: 25mm; /* odd pages; page 1 is a right page */
}
```

`:first` is page 1, `:left` the even pages and `:right` the odd pages. A more specific rule wins
over plain `@page` (`:first` over `:left`/`:right`), and set only what differs: the rest comes
from the plain `@page` rule.

### Named pages: a landscape page in the middle

Give an element a page name with the `page` property, and style that page with `@page name`.
The element starts on a new page with that layout:

```css
@page wide {
	size: A4 landscape;
	margin: 15mm;
}
.overview-table {
	page: wide;
}
```

Named pages work in PDF output. The Design preview only shows the plain `@page` rule, and
[page backgrounds](page-backgrounds.md) ignore named pages.

## Page numbers and margin text

The page margins have 16 **margin boxes** for text such as page numbers, a reference or a
confidentiality line. Write them inside an `@page` rule:

```css
@page {
	size: A4;
	margin: 30mm 20mm 25mm;

	@bottom-right {
		content: 'Page ' counter(page) ' of ' counter(pages);
		font-size: 8pt;
	}
	@top-left {
		content: 'Confidential';
		font-size: 8pt;
		color: #666;
	}
}

/* No page number on the first page */
@page :first {
	@bottom-right {
		content: none;
	}
}
```

- `counter(page)` is the current page number, `counter(pages)` the total number of pages.
- The boxes are `@top-left`, `@top-center`, `@top-right`, `@bottom-left`, `@bottom-center`,
  `@bottom-right`, the corners `@top-left-corner`, `@top-right-corner`, `@bottom-left-corner`,
  `@bottom-right-corner`, and on the sides `@left-top`, `@left-middle`, `@left-bottom`,
  `@right-top`, `@right-middle`, `@right-bottom`.
- A margin box only has room inside the page margin, so give the page a margin on that side.
- Margin boxes take their font from the `html` element, not from `body`. Set the font family
  on `html` (or in the margin box itself), otherwise page numbers use the default font:

  ```css
  html {
  	font-family: 'Open Sans', sans-serif;
  }
  ```

- Text in margin boxes is fixed text from the CSS: data fields can't be used there. Running
  headers that repeat a heading from the document (`string-set`) aren't supported by Chromium.
- Use `content: none` to remove a box on some pages (`:first`, `:left`, `:right`, a named page).

## Page breaks

| CSS                              | Effect                                                         |
| -------------------------------- | -------------------------------------------------------------- |
| `break-before: page`             | Start this element on a new page                               |
| `break-after: page`              | Start a new page after this element                            |
| `break-inside: avoid`            | Keep the element on one page (a signature block, a table row)  |
| `break-after: avoid` on headings | Keep a heading with the text after it                          |
| `orphans: 3; widows: 3`          | At least 3 lines of a paragraph at the bottom or top of a page |

Table headers (`<thead>`) repeat at the top of each page when a table continues on the next
page.

## Backgrounds and colours

Colours and CSS backgrounds are printed. For stationery (a letterhead PDF behind the page) use
[page backgrounds](page-backgrounds.md): `--page-background: media("Name")`. A template that
paints the whole page white (`body { background: #fff }`) hides the page background.

## Fonts and images

- Fonts: use fonts that are installed in the PDF service. Uploading your own fonts is not
  available yet.
- Images: inserting media library images into the template HTML is not available yet. For a
  letterhead, use a [page background](page-backgrounds.md).

## Preview and PDF

| Shown                                    | Design preview         | Download PDF                                          |
| ---------------------------------------- | ---------------------- | ----------------------------------------------------- |
| Plain `@page` size and margins           | Yes, as one long sheet | Yes                                                   |
| Page breaks, `:first`, `:left`, `:right` | No                     | Yes                                                   |
| Named pages                              | No                     | Yes                                                   |
| Page numbers and margin boxes            | No                     | Yes                                                   |
| Page backgrounds                         | No                     | Yes                                                   |
| Data fields                              | Shown as typed         | Filled in from the first recipient in the sample data |

So check the page layout with **Download PDF** on the template's **Design** tab. It uses the
first recipient of the template's [sample data](templates.md#sample-data).

## Related

- [Page backgrounds (virtual stationery)](page-backgrounds.md)
- [Fields and Handlebars](handlebars.md)
- [Content areas](content-areas.md)
- [Templates](templates.md)
