# Page backgrounds (stationery)

PDF output can have a PDF from the media library behind its pages, such as a
letterhead on the first page and continuation paper on the others. Set it in a
template's styles (or its linked stylesheet) with a custom property in `@page`
rules:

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

## Syntax

- `media("Name")`: the media library item called Name (names are unique per
  tenant, case is ignored, so moving it to another folder keeps it working;
  renaming it doesn't). It must be a PDF. The latest version is used.
- `media("Name", 2)`: page 2 of that PDF. Default page 1.
- `none`: no background on these pages.

Selectors: `@page` (all pages), `@page :first` (page 1), `@page :left` (even
pages) and `@page :right` (odd pages; page 1 is a right page). As in CSS, the
most specific rule wins (`:first` over `:left`/`:right` over plain `@page`);
among equal rules the last one wins. Named pages (`@page cover`) and `:blank`
are not supported and are ignored. Chromium ignores the custom property, so it
has no effect on the HTML preview.

The background is scaled to fit the page (keeping its proportions) and
centred, so A4 stationery still works on a Letter page. It is drawn behind the
page content, so a template that paints its own white page background
(`body { background: #fff }`) hides it.

## How it works

Chromium can't use a PDF as a CSS background, so the renderer does it:

1. `cssFromHtml` + `pageBackgroundsFromCss`
   ([src/lib/content/page-backgrounds.ts](../src/lib/content/page-backgrounds.ts))
   read the `--page-background` values from the output document's CSS.
2. `backgroundPlan` turns them into page selections that don't overlap and fit
   any page count: `1`, `2-`, `even`, `odd`, `odd,!1`, or all pages.
3. `resolvePageBackgrounds`
   ([src/lib/server/page-backgrounds.ts](../src/lib/server/page-backgrounds.ts))
   looks the names up in the media library and cuts each PDF down to the one
   page it uses (pdf-lib). An unknown name, a file that isn't a PDF or a page
   that doesn't exist stops the PDF with a clear message.
4. `htmlToPdf` ([src/lib/server/gotenberg.ts](../src/lib/server/gotenberg.ts))
   sends them along with the HTML as Gotenberg watermarks (`watermarkSource=pdf`,
   `watermarkPages`, `watermarkOptions`, a `watermark` file each). Gotenberg
   prints the HTML with Chromium and then lays each background behind its pages
   with pdfcpu. pdfcpu marks the backgrounds as artifacts, so tagged
   (accessible) PDFs stay valid, and links keep working.

Repeating the watermark fields needs Gotenberg 8.36 or later; docker-compose.yml
pins 8.40.

## Checks

The template editor's Styles tab warns about values it can't read, names that
aren't PDFs in the media library, and pages a PDF doesn't have. Download PDF
shows the same problems if they are still there.

## Not yet

- Pinning a background to a media version, and recording the versions used per
  generated document (`resolvePageBackgrounds` already returns them as `used`).
- Turning backgrounds off per output channel, e.g. for printing on pre-printed
  stationery while keeping them for email and portal PDFs.
- A media picker for backgrounds in the Styles tab.
