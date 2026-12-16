# Fields and Handlebars

Templates are personalized with Handlebars: `{{firstName}}` in the template HTML is replaced by
the recipient's first name. The fields a template can use come from its
[data model](data-models.md), linked on the template's **Links** tab.

## Inserting a field

```html
<p>Dear {{firstName}} {{lastName}},</p>
<p>Your policy {{policyNumber}} starts on {{startDate}}.</p>
```

- Use the field's **name** (as on the data model, for example `firstName`), not its label.
- Database fields (one value per recipient) and user input fields (filled in once per
  communication, such as `{{subject}}`) are used the same way. Field names are unique within a
  data model, so there is no prefix.
- Values are HTML-escaped: a `<` in the data prints as `<`, it never becomes HTML. Use triple
  braces, `{{{field}}}`, only for a field that holds HTML on purpose.
- A field that has no value prints nothing.
- Fields work in the template HTML and in content areas, not in CSS.

## How values print

| Field type     | Prints as                                          |
| -------------- | -------------------------------------------------- |
| Text, email    | The text                                           |
| Number         | The number, for example `1250.5`                   |
| Date           | `YYYY-MM-DD`, for example `2026-12-16`             |
| Yes/no         | `true` or `false` (use it in `{{#if}}`, see below) |
| List of values | The stored value, not its label                    |

Recipient data from a CSV file prints as it is in the file. Formatting helpers (dates in words,
amounts with a currency) are not available yet.

## Conditions

Show text only when a field has a value, or is yes:

```html
{{#if companyName}}
<p>{{companyName}}<br />attn. {{firstName}} {{lastName}}</p>
{{else}}
<p>{{firstName}} {{lastName}}</p>
{{/if}} {{#unless hasPaidInFull}}
<p>The remaining amount will be collected next month.</p>
{{/unless}}
```

`{{#if}}` is false for an empty value, `false`, `0` and a missing field. There is no comparison
helper (such as "equals") yet, so a condition can only test whether a field has a value. For a
choice between texts, use a Yes/no field, or a [content area](content-areas.md) that lets the
user choose.

## Comments

`{{!-- Note for other designers --}}` is left out of the output.

## Where it goes wrong

- **Unknown field**: in the template HTML it prints nothing. Inside a content area it is an
  error, so the problem shows up before a letter goes out.
- **Wrong name**: names are case-sensitive: `{{firstname}}` is not `{{firstName}}`.
- **Download HTML / Download PDF** on the template's Design tab show a Handlebars error
  message when the template can't be personalized, such as an `{{#if}}` without `{{/if}}`.

## Test data

The template's **Sample data** tab holds example values: `userInput` for the fields filled in
once per communication and `recipients` for one object per recipient. **Generate from data
model** makes an example; the tab warns about unknown fields, missing required fields and wrong
types. Download HTML and Download PDF use the first recipient. See
[Templates](templates.md#sample-data).

## Related

- [Data models](data-models.md)
- [Content areas](content-areas.md)
- [Template CSS and page layout](template-css.md)
