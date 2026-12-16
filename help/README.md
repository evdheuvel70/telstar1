# Help content

The in-app help: one Markdown page per screen or topic, in English (`en/`) and Dutch (`nl/`).
The app shows them in the Help sheet (the **?** button in the top bar) and at `/help`.

## Rules for writing and updating help

- **A change to a screen updates its help page in the same PR**, in both languages. Help that
  describes the wrong screen is worse than no help.
- Describe what the app does today. Things that are planned go under "Not yet" at most, never as
  if they exist.
- Write for the user of the screen, not for developers: no code paths, table names or PR
  numbers. Developer documentation lives in `docs/`.
- Use the labels exactly as the interface shows them, in bold: **Save version**,
  **Management > Templates**. Take them from `messages/en.json` and `messages/nl.json`.
- Short sentences, plain words, active voice. Tables for reference material, numbered lists for
  steps.
- Dutch pages are a translation of the English page with the same headings and the same file
  name. If a Dutch page is missing, the English one is shown.

## Files

- `help/<locale>/<slug>.md`. The first line is the title (`# Title`), the first paragraph is
  the summary on the help index.
- Link to another topic with its file name: `[Page backgrounds](page-backgrounds.md)`, or to a
  heading in it: `[Sample data](templates.md#sample-data)`. Heading anchors are the heading in
  lower case with dashes. These links also work when reading the files on GitHub.
- A new topic must be added to `src/lib/help/topics.ts`, which sets the order on the help
  index, the group, and which screens open it (route ids, longest prefix wins).

## Topics

| Group                   | Topics                                                                           |
| ----------------------- | -------------------------------------------------------------------------------- |
| Creating communications | getting-started, new-communication, communication-status, approvals, profile     |
| Managing content        | folders-and-versions, data-models, templates, snippets-and-styles, media-library |
| Designer reference      | template-css, page-backgrounds, handlebars, content-areas                        |
| System settings         | tenant-settings                                                                  |
