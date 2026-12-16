# Templates

A template is the layout of a letter or document: HTML with fields for personalization, CSS for
the styling, and content areas the user may change. Manage them under **Management > Templates**.
Lists, folders and versions work as described in [Folders and versions](folders-and-versions.md).

## The template editor

The editor has five tabs. **Save version** saves all of them together as one new version.

### Design

The template's HTML. Switch between **HTML source** and **Preview**.

- Use fields such as `{{firstName}}`: see [Fields and Handlebars](handlebars.md).
- The preview shows the template with its linked stylesheet and template styles, on a sheet of
  the page size and margins of the `@page` rule. Fields are shown as typed, content areas show
  their standard text with a label.
- The preview is one long sheet: page breaks, page numbers and page backgrounds are only in the
  PDF.
- **Download HTML** and **Download PDF** create the personalized output for the first recipient
  in the sample data. Use Download PDF to check the page layout.

### Content areas

The parts users may edit or choose when they create a communication. See
[Content areas](content-areas.md).

### Styles

The template's own CSS: page size and margins (`@page`), page numbers, page backgrounds and
anything specific to this template. It is applied after the linked stylesheet, so it wins
when both set the same thing. See [Template CSS and page layout](template-css.md) and
[Page backgrounds](page-backgrounds.md).

### Links

- **Stylesheet** (optional): a shared style from **Management > Styles**.
- **Data model**: the fields this template can use. See [Data models](data-models.md).

The template always uses the latest version of both.

### Sample data

Example values for previews and test output, in JSON:

```json
{
	"userInput": { "subject": "Welcome" },
	"recipients": [{ "firstName": "Jane", "lastName": "Jansen" }]
}
```

`userInput` holds the fields filled in once per communication, `recipients` one object per
recipient. **Generate from data model** creates an example from the linked data model;
**Format JSON** tidies it. The tab warns about fields that aren't in the data model, fields in the
wrong part, missing required fields, wrong types and values not in a list. The sample data is
saved with the template version.

## When a template can be used

A template appears in **New communication** once it has HTML. Deleting a template deletes all
its versions.

## Related

- [Template CSS and page layout](template-css.md)
- [Fields and Handlebars](handlebars.md)
- [Snippets and styles](snippets-and-styles.md)
