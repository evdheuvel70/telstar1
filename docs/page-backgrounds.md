# Page backgrounds (virtual stationery)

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

## Bleed, crop marks, size and position

Stationery PDFs usually come from a designer (InDesign, Illustrator) and can
have bleed and crop marks around the finished page. The finished page is the
PDF's trim box, which those applications write. By default the background is
cut to the trim box when the PDF has one (otherwise its visible page), and
placed at actual size, centred, so bleed and marks fall away and the design
lines up 1:1. Three more properties, which cascade like `--page-background`:

- `--page-background-trim: 3mm`: cut this much off each side instead of using
  the trim box, for PDFs without one. 1 to 4 lengths (mm, cm, in, pt) like
  `margin`; `auto` (default) uses the trim box.
- `--page-background-size: fit`: scale to fit the page, keeping proportions.
  Default `auto`: actual size.
- `--page-background-position: top left`: where a background that doesn't
  fill the page goes. One or two of `top`, `bottom`, `left`, `right`,
  `center`, like `background-position`. Default `center`.

The media detail page shows a PDF's trim size next to its full size. The Styles
tab warns when a background at actual size doesn't match the page size (only
when the template styles set `size`, and for page 1 of the PDF, whose size is
stored at upload).

The background is drawn behind the page content, so a template that paints its
own white page background (`body { background: #fff }`) hides it.

## File size

Each background is stored once in the output PDF; every page it is on refers to
the same object (checked: an 8-page letter with a 1.7 MB stationery PDF is
1.78 MB). Two pages of the same stationery PDF are separate files, so an image
they share is stored twice. Each recipient's PDF carries its own copy; a merged
print stream should share it across documents (to do with print production).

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
   page it uses, and that page to its trim box (pdf-lib sets MediaBox and
   CropBox; the page content and images are copied as they are). An unknown name, a file that isn't a PDF or a page
   that doesn't exist stops the PDF with a clear message.
4. `htmlToPdf` ([src/lib/server/gotenberg.ts](../src/lib/server/gotenberg.ts))
   sends them along with the HTML as Gotenberg watermarks (`watermarkSource=pdf`,
   `watermarkPages`, `watermarkOptions` with `scale` `1 abs` or `1 rel` and
   `pos`, a `watermark` file each). Gotenberg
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
