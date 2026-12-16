# Snippets and styles

Shared building blocks for templates, under **Management > Snippets** and
**Management > Styles**. Both have folders and versions, see
[Folders and versions](folders-and-versions.md).

## Snippets

A snippet is a piece of HTML text that several templates share, such as a policy clause or a
closing paragraph. Write it once, keep it up to date in one place.

- Snippets are used in [content areas](content-areas.md): as the standard text of an editable
  paragraph, or as options to choose from. A choice area can offer every snippet in a folder, so
  a folder per topic ("Policy clauses / Motor") makes a handy library.
- A snippet can contain fields such as `{{firstName}}`.
- Templates use the latest version of a snippet, unless the content area pins a version.

## Styles

A style is a shared CSS stylesheet, such as the house style of a brand: fonts, colours,
headings, tables. A template links to one style on its **Links** tab and always uses the latest
version, so a change to the style changes every template that links to it.

- The template's own CSS (its **Styles** tab) is applied after the linked style, so a template
  can override the house style.
- A style that templates use can't be deleted.
- Put page layout that differs per template, such as `@page` margins, in the template styles.
  See [Template CSS and page layout](template-css.md).

## Editing

Snippets and styles have a plain text editor; the preview of a style's effect is on the
templates that use it. Tab inserts a tab. A source editor with highlighting comes later.
