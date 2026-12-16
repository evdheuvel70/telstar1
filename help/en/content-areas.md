# Content areas: editable and choice paragraphs

A template is a locked document. Content areas are the parts a user may change when they create
a communication: a paragraph they can **edit**, or paragraphs they **choose** from approved texts.
Everything else stays as the template author wrote it.

## Adding an area

On the template's **Content areas** tab, click **Add area** and fill in the side panel:

- **Name**: letters and digits, starting with a letter. It must differ from the field names of
  the data model. The user's text is stored under the area, so keep the name once a template is
  in use (renaming in a later version is safe: the area keeps its hidden id).
- **Label** and **Help text**: what users see in the form, per language.
- **Type**: **Editable text** or **Choice**.
- **Required**: editable text must not be empty; a choice needs at least one option chosen.

A new area is added at the end of the template. Move it to its place on the **Design** tab.
Click **Save** in the panel to write the area into the template HTML, then **Save version**.

## Editable text

The user edits a paragraph that starts with the **standard text**:

- **In the template**: HTML written in the area itself, versioned with the template. Fields such
  as `{{firstName}}` can be used. Leave it empty to start with an empty paragraph.
- **Snippet**: shared text from **Management > Snippets**, either the latest version or pinned
  to one version.

Options:

| Option             | Meaning                                                                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Formatting         | **Plain**: paragraphs and line breaks. **Basic**: plus bold, italic, underline and lists. **Extended**: plus headings, links and simple tables |
| Maximum length     | Characters of text; empty for no limit                                                                                                         |
| Offer Insert field | Users can insert data model fields (such as the first name) into the text                                                                      |

Users never choose fonts, colours or sizes: styling always comes from the template CSS. Text
pasted from Word is reduced to what the formatting level allows.

## Choice

The user picks paragraphs from a set of approved texts. **Users can choose**:

- **One option**: radio buttons.
- **Several options**: checkboxes, with **At least** and **At most** limits. Optionally users
  may change the order of the chosen paragraphs.
- **Include or not**: one paragraph with a switch.

**Options** are snippets (**Add snippet**) or text written in the template (**Add text**, with
its own label). Mark options **Preselected** to have them chosen when a communication starts.
**Also offer every snippet in a folder** adds all snippets of a folder; snippets added to the
folder later appear automatically.

The setting **Users may edit chosen paragraphs** (off by default, so approved texts stay as
they are) is saved with the area, but the Content step doesn't offer editing chosen paragraphs
yet.

## Writing areas in HTML

The tab reads and writes `data-*` attributes in the template HTML, so you can also type them on
the Design tab. The element and its classes stay in the output (style it with the template CSS);
the `data-*` attributes are removed.

```html
<div
	data-area="intro"
	data-type="editable"
	data-label="Introduction"
	data-label-nl="Inleiding"
	data-required
	data-formatting="basic"
	data-max-length="1500"
>
	<p>Thank you for your application of {{applicationDate}}.</p>
</div>

<div
	data-area="clauses"
	data-type="choice"
	data-mode="multiple"
	data-max="3"
	data-label="Optional clauses"
>
	<div data-option data-snippet="…" data-preselected></div>
	<div data-option data-label="No-claim discount">
		<p>You keep your no-claim discount when …</p>
	</div>
</div>
```

| Attribute                        | On            | Meaning                                                                  |
| -------------------------------- | ------------- | ------------------------------------------------------------------------ |
| `data-area`                      | area          | Name                                                                     |
| `data-type`                      | area          | `editable` or `choice`                                                   |
| `data-label`, `data-label-nl`, … | area, option  | Label in the organisation's default language, and per other language     |
| `data-help`, `data-help-nl`, …   | area          | Help text                                                                |
| `data-required`                  | area          | Must be filled in or chosen                                              |
| `data-snippet`, `data-version`   | area, option  | Standard text from a snippet; with `data-version` pinned to that version |
| `data-formatting`                | editable area | `plain`, `basic` (default) or `extended`                                 |
| `data-max-length`                | editable area | Maximum number of characters                                             |
| `data-fields="off"`              | editable area | Hide Insert field                                                        |
| `data-mode`                      | choice area   | `single`, `multiple` or `optional`                                       |
| `data-min`, `data-max`           | choice area   | Limits for `multiple`                                                    |
| `data-folder`                    | choice area   | Offer every snippet in this folder                                       |
| `data-reorder`                   | choice area   | Users may reorder chosen paragraphs (`multiple`)                         |
| `data-option`                    | option        | Marks a child element as an option                                       |
| `data-preselected`               | option        | Chosen when the communication starts                                     |

Snippets and folders are stored by id; pick them in the side panel rather than typing ids. The
editor adds `data-area-id` and `data-option-id` itself: leave them as they are.

## Checks

Problems block **Save version** and are listed on the Content areas tab, for example: a missing
or duplicate name, a name that is also a data model field, an unknown type, a snippet or folder
that no longer exists, a choice without options, an area inside another area, or an area inside
an `{{#each}}` block (an area holds one text per communication).

## What the user sees

In the communication's **Content** step, areas are outlined in the preview with a blue badge: a
pencil for editable text, a checklist for several options, a radio dot for one option and a
switch for an optional paragraph. The user clicks an area (or picks it
from the **Text areas** list) and edits it in the panel. See
[New communication](new-communication.md#content).

## Related

- [Fields and Handlebars](handlebars.md)
- [Snippets and styles](snippets-and-styles.md)
- [Templates](templates.md)
