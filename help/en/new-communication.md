# New communication

A communication is one letter or document for one or more recipients: the same template and the
same filled-in content, personalized for each recipient. You create it in a few steps, and you can
stop at any step: your work is kept as a draft.

## The steps

| Step           | What you do                                     | When                                       |
| -------------- | ----------------------------------------------- | ------------------------------------------ |
| **Template**   | Choose the template                             | Always                                     |
| **Data file**  | Upload a CSV file with one row per recipient    | When the template uses recipient data      |
| **Map fields** | Tell Telstar1 which column fills which field    | After uploading a data file                |
| **Content**    | Fill in the fields and edit or choose the texts | When the template has fields or text areas |
| **Submit**     | Check everything and submit                     | Always                                     |

The draft's page shows the steps with their status and a button to continue. **Rename** changes
the title of the communication; **Delete draft** removes it together with its uploaded data.

## Template

**New communication** shows the templates you can use. Search by name, select one and click
**Start**. The draft gets the template's name as its title; rename it on the draft page.

## Data file

Upload a CSV file with one row per recipient. The first row must contain the column names.

- **Download sample** gives a file with the expected fields as column headers and two example
  rows: fill it in and upload it.
- The column names don't have to match the fields: you map them in the next step.
- Comma and semicolon separated files both work (the separator is detected), saved as UTF-8 or
  as Windows (Excel) text.
- At most 10 MB, 20,000 rows and 200 columns.
- Uploading another file replaces the previous one.

The file is stored as a temporary copy that belongs to this communication only. It is deleted
with the draft, or when the communication is archived after sending.

## Map fields

Choose, for each field, the column of your file that fills it. Columns whose names match a
field's name or label are selected for you: check them and click **Save mapping**.

- Every **Required** field must be mapped.
- A warning shows how many rows have no value for a field; you can still continue.
- The preview on the right shows the recipients one at a time with the current mapping.

## Content

Fill in what is the same for every recipient. When the template has both, the page has tabs:

- **Fields**: the form of the template, such as the subject or the date of the letter. Required
  fields are marked.
- **Text areas**: the paragraphs you may edit or choose. In the preview, these are outlined
  with a blue badge. Click one (or pick it from the list) to edit it in the panel:
  - **Editable text** starts with the standard text. Use the toolbar for the formatting the
    template allows and **Insert field** to add a field such as the first name.
    **Reset to standard text** undoes your changes.
  - **Choice**: choose one option, several, or whether to include a paragraph.

The preview on the right shows the letter as it will be, for one recipient at a time. Use
**Prev**, **Next** or type a number below the preview to see other recipients; **Documents**
shows how many there are. Everything else in the letter is fixed.

**Save draft** keeps what you filled in, even when required fields are still empty.
**Continue** checks everything and goes to the last step.

## Submit

Check the summary: the template, the recipients and what you filled in. Add a note if you like,
then:

- **Submit for approval** when your organisation requires approval. An approver checks it
  before it goes to production. See [Approvals](approvals.md).
- **Submit** otherwise: it goes straight to production.

## Related

- [Follow your communications](communication-status.md)
- [Content areas](content-areas.md) (for template designers)
