# Data models

A data model lists the fields a template can use, under **Management > Data models**. Folders
and versions work as in the other sections, see [Folders and versions](folders-and-versions.md).

## Two kinds of fields

The editor has two tabs:

- **Database fields**: recipient data, one value per recipient, from the CSV file uploaded in a
  new communication (later also from data collections and integrations). For example first name,
  address, policy number.
- **User input fields**: filled in once per communication by the user in the Content step, the
  same for every recipient. For example the subject or the date of the letter.

Templates use both the same way, by name: `{{firstName}}`, `{{subject}}`.

## Adding and editing fields

**Add field** opens the side panel:

- **Field name**: how templates use the field, such as `firstName`. Letters and digits,
  starting with a letter, unique within the model.
- **Label**: what users see, per language. Empty translations use the organisation's default
  language.
- **Type**: Text, Number, Date, Yes/no, Email address or List of values. A list has values (used
  in data and templates) with labels (shown to users).
- **Required**: must have a value.

User input fields also have **Form options**: the **Input type** (single line, multiple lines,
rich text, number, date picker, checkbox, email, drop-down list or radio buttons), a
**Help text**, a **Default value** (for dates, `today` is the day the communication is created),
and **Validation**: minimum and maximum length or value, or a pattern with its own message.

Drag the handle to change the order. On the user input tab, **Add group** makes a block of fields
with a title, shown as a subheading in the form. **Form preview** shows the form as users will
see it.

## Sample data

**Download sample data** on the database tab gives a CSV with the database fields as columns
and two example rows, comma or semicolon separated (for Dutch Excel). It uses the last saved
version.

## Changing a model in use

Templates use the latest version of their data model. When you remove or rename a field that a
template uses, Telstar1 warns you first: those templates show an empty value until they are
updated.

## Import and export

The menu has **Import JSON** and **Export JSON**, to copy a model between environments. Export
uses the last saved version. Import replaces the fields in the editor; nothing is saved until you
click **Save version**, so you can still review or discard the changes.
