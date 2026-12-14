# Interactive content: editable and selectable paragraphs

Status: **design agreed** (2026-12-13). Build steps 1 (Content areas tab, checks, rendering)
and 2 to 3 (Fill in fields with the shared editor and clickable preview) are done, except the
record navigator, editing chosen paragraphs (`data-editable`) and "standard text has changed";
see "Implementation notes" at the end. Builds on the new communication flow
(`docs/communications.md`, PR 18) and the template editor (PR 14 to 17).

## 1. The goal

A template is a locked document. The template author marks some parts as interactive, so the
person who creates a communication can:

- **edit** a paragraph that starts with approved standard text,
- **choose** paragraphs from an approved set (optional clauses, "pick one of these closing texts"),
- and still personalize everything with data fields such as `{{firstName}}`.

Everything else stays exactly as the template author and content owners approved it.

## 2. How the established CCM products do it

| Product | Locked content | Editable content | Selectable content | Rules | Review |
|---|---|---|---|---|---|
| Quadient Inspire Interactive | Template and regulatory language locked by the author | Interactive "content blocks", edited in a browser editor | Approved blocks offered to the user, gallery of approved templates | Personalization rules in the template | Configurable multi-level approval workflows |
| OpenText Exstream Empower | White (unmarked) areas cannot be changed | Edit areas marked by the designer, access scoped per role; required edits can be enforced | Content selection prompts and show/hide selection groups of pre-formatted paragraphs | Built-in rules engine fills in approved content from user answers | Locked and controlled editing; workflow outside the editor |
| Smart Communications (SmartCOMM / SmartIQ) | Template from the content library | Draft Editor: the user edits a draft of the document after answering a form | Form (interview) answers decide content | Template logic driven by the answers | Draft forwarded for approval; "review case" audit of who changed what and when |
| Messagepoint | Content managed centrally in a content hub | A controlled editing area for a custom one-to-one message | An interview decides which texts, disclosures and offers appear; Smart Text library | Interview and targeting rules | Optional, configurable approval for on-demand and batch jobs |
| Adobe AEM Interactive Communications (for comparison) | Fragments not marked editable | Fragments marked editable get an edit icon | Eye icon to include or exclude optional fragments; library access per container | Conditions | Mandatory items must be filled before Submit |

Patterns that all of them share, and that this design copies:

1. **Interactivity is declared by the template author**, per area, never chosen by the user.
2. **Three kinds of interactive content**: editable text with an approved default, selection from
   an approved library (single, multiple, or a single optional paragraph), and rule-driven content
   that the user does not control.
3. **Content comes from a governed library** (snippets for us), so legal text is written and
   approved once and reused across templates.
4. **Guided entry plus a document view**: a form or interview on one side, the document with
   locked parts and highlighted interactive parts on the other.
5. **Every deviation from standard text is visible to the reviewer** and logged.

## 3. Concepts for Telstar1

### 3.1 Content areas, marked with attributes in the template HTML

A **content area** is a part of the template that the user can edit or choose. The template
author marks it with `data-*` attributes directly on an element in the template HTML (decided:
Erik, 2026-12-13). The HTML is the single source of truth: there is no separate list that can get
out of step with the layout.

```html
<p>Dear {{firstName}},</p>

<div data-area="intro" data-type="editable" data-label="Introduction"
     data-label-nl="Inleiding" data-required data-formatting="basic" data-max-length="1500">
  <p>Thank you for your application of {{applicationDate}}.</p>
</div>

<h2>Conditions</h2>
<div data-area="clauses" data-type="choice" data-mode="multiple" data-max="3"
     data-label="Optional clauses" data-label-nl="Aanvullende bepalingen">
  <div data-option data-snippet="snp_late_payment" data-preselected></div>
  <div data-option data-snippet="snp_cancellation" data-version="7"></div>
  <div data-option data-label="No-claim discount">
    <p>You keep your no-claim discount when …</p>
  </div>
</div>
<!-- or: every snippet in a folder -->
<div data-area="closing" data-type="choice" data-mode="single" data-folder="fld_closings"
     data-label="Closing text"></div>

<p>Kind regards,</p>
{{> sender}}
```

This is how the established designers work too (Exstream and Inspire mark edit areas on the
layout itself), and it keeps the template readable: the default text sits where it will print.

- The **standard text** of an editable area is either the element's own content (as above) or a
  snippet (`data-snippet`). Inline text is versioned with the template; a snippet is shared and
  versioned on its own.
- A **choice option** is a child element with `data-option`: a snippet reference, or inline text
  with its own `data-label`.
- The element itself (`div`, `section`, …) and its classes are kept in the output, so the template
  CSS styles areas as usual. The `data-*` attributes are removed from the output.
- **The template editor reads the attributes** and lists the areas on a **Content areas** tab
  (list plus side panel, the data model field list pattern). Changing an area in the side panel
  writes the attributes back into the HTML, so authors never have to type attributes by hand, but
  can. A snippet or folder is picked from a list; the attribute stores its id.
- Saving a template checks the areas: unique names (letters and digits), known types and
  attributes, existing snippets and folders, and names that do not clash with data model fields.
  Areas must not be inside `{{#each}}` blocks (they are one set of content per communication).

Why areas belong to the template and not to the data model: the data model describes **data**
(typed values). Areas are **content** that belongs to a layout, references snippets, and follows
the same floating/pinned and lock-at-approval rules as the template's other references. One data
model can serve several templates that each offer different clauses. The data model keeps its
`richtext` input type for free text that has no standard text (decided).

### 3.2 Area types

`data-type` is an extensible registry, like `INPUT_TYPES` for data model fields. Launch types:

| Type | What the user does | Value |
|---|---|---|
| `editable` | Edits a paragraph that starts from the standard text (or empty). Can reset to the standard text. | Unchanged, or edited HTML |
| `choice` | Picks paragraphs from the options. `data-mode`: `single` (radio), `multiple` (checkboxes) or `optional` (one paragraph with an include switch). | The chosen options, in order |

Rule-driven content needs no new type at first: template authors use Handlebars conditions
(`{{#if}}`) around fixed text or areas. Rules on choice options come later (section 9).

### 3.3 Attributes

| Attribute | On | Meaning |
|---|---|---|
| `data-area` | area | Name, letters and digits; the key of the user's value |
| `data-type` | area | `editable` or `choice` |
| `data-label`, `data-label-nl`, … | area, option | Label in the tenant default language, and per other locale |
| `data-help`, `data-help-nl`, … | area | Help text in the form |
| `data-required` | area | Editable: must not be empty. Choice: at least one option |
| `data-snippet`, `data-version` | editable area, option | Standard text from a snippet; with `data-version` pinned, otherwise floating |
| `data-formatting` | editable area, editable option | `plain`, `basic` or `extended` (3.4); default `basic` |
| `data-max-length` | editable area | Maximum number of characters of text |
| `data-fields` | editable area | `off` hides Insert field; default on |
| `data-mode` | choice area | `single`, `multiple` or `optional` |
| `data-min`, `data-max` | choice area | Limits for `multiple` |
| `data-folder` | choice area | Offer every snippet in this folder (new snippets appear automatically) |
| `data-reorder` | choice area | The user may change the order of chosen paragraphs |
| `data-editable` | choice area | The user may edit a chosen paragraph (off by default; decided) |
| `data-preselected` | option | Chosen when the communication starts |

Each area also gets a stable id, stored by the editor as `data-area-id`, so renaming an area in a
new template version keeps the user's values (as field ids do in data models). Options get one
too, `data-option-id`, so a chosen inline option (which has no snippet id) can be stored.

The option label the user sees is its `data-label`, or the snippet's name with its description as
a hint. Users never see versions, as decided for all references.

### 3.4 Formatting profiles

Editable text is edited with TipTap (decided, Erik 2026-12-14). Each area picks one of three fixed profiles (decided) that limits what the user can do,
so the output stays on brand:

| Profile | Allowed |
|---|---|
| `plain` | Paragraphs and line breaks only |
| `basic` | Plus bold, italic, underline, bulleted and numbered lists |
| `extended` | Plus headings (h3, h4), links and simple tables |

Styling always comes from the template CSS; users cannot pick fonts, colours or sizes. The same
profile list drives the HTML sanitiser at save and render time, so pasted content from Word is
reduced to what the profile allows.

### 3.5 Data fields inside paragraphs

Snippets and edited text can contain data fields. In the editor a field is an inline chip (for
example `First name`) that cannot be partly edited, inserted with an **Insert field** button limited
to the template's data model. It is stored as `{{firstName}}`. Text the user types is never treated
as Handlebars: braces typed by the user are escaped, so only chips become fields.

## 4. Snippets as the content library

- Snippets already exist (versioned, foldered). Paragraph snippets are ordinary snippets; a
  folder per topic or brand ("Policy clauses / Motor") gives the template author an easy option
  source with `data-folder`.
- A choice area with `data-folder` picks up new snippets added to that folder (floating
  membership). With explicit option elements the set is fixed.
- References follow the existing rules: floating by default, pinned per option or default.
- When content approval is enabled later, only approved snippet versions are offered (floating
  then means "latest approved").

## 5. What the user sees: the Fill in fields step

The step from PR 18 gets a second part. The document is the starting point: the user clicks a
paragraph in the preview and edits it in **one shared editor** (Erik, 2026-12-14), instead of a
form with an editor per area. Erik will specify the details.

### Layout

- **Right: the document preview.** It is read-only and updates live while the user types or
  chooses.
- **Browse through the records** (Erik, 2026-12-14): when the template's data model has database
  fields, a record navigator sits above the preview: Previous and Next arrows, "Recipient 12 of
  248" and the record's display name (the first mapped name-like field, for example
  "J. de Vries"). Clicking the counter opens a search box to jump to a record by number or by any
  mapped value (name, policy number, postcode). Records with warnings from the mapping step (such
  as an empty required field) show a warning icon, and a **Show only records with warnings**
  filter lets the user check them one by one. On such a record a banner above the preview says
  what is wrong ("Warning 1 of 3: the required field Postcode is empty for this record") and the
  empty value is marked in the document. The selected record is kept while the user switches
  areas, so they can see an edited paragraph for several customers. Without database fields the
  navigator is hidden and the preview shows the one document. Locked text is shown normally;
  interactive areas get a dashed blue outline and a hand pointer.
- **Area marker** (Erik, 2026-12-14): a small round blue badge sits on the **upper right corner**
  of each area's outline, half outside it, so it never covers the start of the text. Same blue as
  the outline, white icon: a pencil for editable areas, a checklist for multiple choice, a radio
  dot for single choice. Hovering an area shows its label next to the badge ("Policy conditions,
  choose up to 3"). Clicking the area or the badge selects it: the outline turns solid with a
  light tint and the badge turns a darker blue for as long as it is open. The badge is the
  area's focusable button for keyboard users (accessible name "Edit Introduction").
- **Left, top: Letter details.** The data model's user input fields, as today.
- **Left, middle: Text areas.** A compact list of all content areas in document order, one row
  each: label, type icon, and a status: **Standard**, **Modified**, **Chosen 2 of 3**, or
  **Required** (red) while a required area is still empty. Clicking a row does the same as
  clicking the area in the preview. This list keeps every area findable without scanning the page,
  and shows at a glance what still needs attention.
- **Left, bottom: the area panel.** One panel that shows the selected area:
  - `editable`: the single rich-text editor, loaded with that area's text, with the profile's
    toolbar (the toolbar changes per area), Insert field, character counter, a **Modified** badge
    and **Reset to standard text**.
  - `choice` single: radio cards, each with the option name and the first lines of its text.
  - `choice` multiple: the same as checkboxes, "choose up to 3"; drag to reorder when
    `data-reorder` is on.
  - `choice` optional: one switch, "Include *Late payment clause*", with the text below it.
  - **Previous** and **Next** buttons step through the areas in document order, so a user can go
    through the whole letter without the mouse.
  - With nothing selected the panel says "Click a highlighted paragraph in the preview to edit
    it" and offers **Start with the first text area**.

### Behaviour of the shared editor

- Switching areas never loses text: the editor's content is written to the area's value before the
  next area loads (and the draft autosaves as today on Save draft).
- Undo history is kept per area, so Ctrl+Z after switching back does not undo another area.
- Validation (maximum length, required) is shown in the panel for the open area and as the status
  in the Text areas list for all others. **Continue** checks all areas and opens the first one with
  a problem.
- Keyboard and screen readers: preview areas are focusable with Tab and open with Enter, each with
  an accessible name ("Edit Introduction"); the Text areas list is the non-visual route through
  the document.
- Small screens: the preview moves under a **Preview** toggle; the Text areas list is the main
  way to pick an area.
- How it works: the renderer keeps an id on each area element in the preview HTML
  (`data-area-id`, in the preview only, never in the output), so preview clicks map to areas.

### Trade-offs of one shared editor

Better than an editor per area: a calm form that does not grow with the number of paragraphs, the
user works from the document they know, one editor instance (lighter, simpler to build), and the
toolbar only shows what the selected area allows.

Costs, and how the design covers them: areas are not all visible as form fields (the Text areas
list and the outlines in the preview), an empty required area is easy to miss (red Required
status, Continue opens it), the user cannot compare two edited paragraphs side by side (they can
read both in the preview), and switching must never lose text (written on every switch, undo per
area).

Editing directly inside the rendered document remains a possible later step; this approach keeps
locked text safe and stays simple to build and keep accessible.

Save draft and Continue work as they do now: Save draft keeps what is valid, Continue checks
required areas, minimum and maximum choices, and maximum lengths.

## 6. Storage

A new column `communications.content_values` (jsonb), next to `field_values`, keyed by area id:

```jsonc
{
  "are_8f2c1a9b0d3e": {                       // editable (key = data-area-id)
    "state": "edited",                        // "standard" | "edited"
    "html": "<p>Following our call of {{date}} …</p>",
    "basedOn": { "itemId": "…", "versionId": "…" }  // the standard text the edit started from
  },
  "are_41b7e6c2f9a0": {                       // choice
    "selected": [
      { "itemId": "…" },                      // unchanged snippet: follows the reference rules
      { "itemId": "…", "html": "<p>…</p>", "basedOn": { "versionId": "…" } }  // edited (data-editable)
    ]
  }
}
```

- Areas the user has not touched have no entry; they render the default or preselected options.
- **Unchanged** text is not copied, so it keeps following the snippet (floating or pinned). An
  **edited** text is a copy that no longer follows the snippet; `basedOn` records which version it
  started from.
- When the standard text changes after the user edited it, the form shows "The standard text has
  changed since you edited it" with Compare and Reset. The edit is kept.
- When the template changes while the communication is a draft (late rendering), values of areas
  that no longer exist are dropped, and chosen snippets that are no longer offered are flagged
  for the user to fix before submitting.

## 7. Approval and audit

- **Lock content at approval** (tenant setting, default on) also resolves the snippets behind
  unchanged areas, so the approved document cannot change afterwards. Resolved versions go into
  `communications.locked_versions` as for the other references; `generated_documents.versions_used`
  records them per document.
- **Approver view**: per area, a status (Standard, Edited, Chosen: *n* of *m*), and for edited text
  a word-level comparison with the standard text. A filter **Show only changes** lets the
  approver skip untouched areas. The same comparison component as version history can be reused.
- **Approve only when changed** (tenant setting, decided): when approval is
  enabled, communications whose areas are all standard text can skip approval. This is a common
  CCM rule: approved content needs no second check, deviations do.
- **Audit**: on submit, approve and reject, a snapshot of `field_values` and `content_values` is
  stored on the `communication_events` row, so every review note refers to the exact text the
  approver saw.

## 8. Rendering

For each recipient, at output time:

1. Resolve the template version and its references (locked versions when the content is locked).
2. Compile the template HTML with Handlebars against the recipient context (`{...userInput,
   ...recipient}`). Area elements pass through untouched.
3. Parse the result as HTML and, for each `data-area` element, build its content: the edited
   copy, or the resolved standard text or chosen options in order. Unchosen options and all
   `data-*` attributes are removed; the element and its classes stay.
4. Sanitise edited copies with the area's formatting profile (author content is trusted).
5. Compile each area's content with Handlebars against the same context, in strict mode so
   unknown fields fail with a clear error, and put it into the element.

Sample data rendering in the template editor uses the same code, with defaults and preselected
options, so the author sees the standard document.

## 9. Later

- **Rules on options**: a condition per choice option ("only when `province` is `ZH`"), or an
  option that is selected automatically by a rule, as in Exstream and Messagepoint.
- **Conditional areas**: show an area in the form only when a field has a value.
- **Sections** (chapters) that group areas, and user-added sections (still open in the
  requirements).
- **Per-recipient edits**: changing the text for one recipient in a batch. Not in v1; a
  communication is one content set.
- **Editing in the document view** (section 5).
- **Privileged areas**: an area editable only by users with a privilege (Empower scopes edit
  areas per role).
- **Translations of snippets** for multi-language output.

## 10. Proposed build steps

1. Template editor: **Content areas** tab (list plus side panel, the data model field list
   pattern) that reads and writes the `data-*` attributes, save-time checks, and rendering with
   sample data.
2. Fill in fields step: the shared editor and choice controls, Modified and Reset, data field chips.
3. Clickable document preview with the Text areas list and the shared area panel (section 5).
4. Approver view with comparisons and **Show only changes**, once the approval flow exists.
5. Rules on options.

## 11. Decisions

Decided (Erik, 2026-12-13):

- **A.** Areas are marked with `data-*` attributes on elements in the template HTML (3.1).
- **C.** Editing a chosen paragraph is off by default, switched on per area (`data-editable`).
- **D.** Tenant setting "Approve only when standard text is changed", default off.
- **E.** Form plus live preview for v1; editing inside the document maybe later. Refined
  2026-12-14: the preview is clickable and the user edits the selected area in one shared editor
  (section 5).
- **B.** Three fixed formatting levels to start: `plain`, `basic` and `extended` (3.4). They set
  which toolbar buttons the user gets, never fonts, colours or sizes. The rich-text
  editor is TipTap (decided 2026-12-14).
- The data model's `richtext` input type stays, for free text that has no standard text.

## 12. Implementation notes

Step 1 (Content areas tab):

- `src/lib/content/areas.ts` reads areas from the template HTML with parse5 (source locations on),
  and writes changes back by splicing the source: only the changed start tags and contents are
  rewritten, everything else stays as the author typed it. Managed attributes are written in a
  fixed order; defaults are left out (`data-formatting="basic"`, `data-fields` unless `off`).
  Other attributes (class, id, …) keep their text and order.
- Saving a template gives every area and option an id where it has none (or a copy has the same
  id twice) and refuses to save while `checkAreas` reports problems; the Content areas tab shows
  them per row and in the side panel.
- A new area is appended at the end of the body; the author moves it on the Design tab.
- Rendering (`src/lib/content/render.ts`): areas are cut out of the template and replaced by
  marker comments, the template is compiled, then each filled-in area is compiled separately
  (strict) and put back. Download HTML/PDF in the template editor use this, with standard texts
  and preselected options. The Design preview fills in the areas without Handlebars and outlines
  them with their label.
- The template editor loads all snippets (latest text) plus the texts of the versions the saved
  template pins (`snippetLibrary` in `src/lib/server/content/load.ts`). A version pinned in the
  editor but not saved yet previews with the latest text until the template is saved.

Steps 2 and 3 (Fill in fields):

- Page: `src/routes/(app)/communications/drafts/[id]/fields`. Left: Letter details (user input
  fields), Text areas list (`text-area-list.svelte`), the area panel (`area-fill-panel.svelte`)
  with Previous/Next. Right: the read-only preview (`document-preview.svelte`): an iframe without
  scripts (sandbox `allow-same-origin` so the page can handle clicks); the body is replaced in
  place on every change, so typing does not reload it. Areas get the dashed outline and the round
  badge (pencil, checklist, radio dot, switch) by CSS; red when required and empty after
  Continue.
- Editor: TipTap (`src/lib/components/rich-text`). One TipTap instance per area, created on first
  visit and moved into the panel, so undo history stays per area and switching never loses
  text. The schema follows the formatting profile, so pasted content is reduced to it.
- Storage differs slightly from section 6: edited text keeps data fields as chips
  (`<span data-field="firstName"></span>`), not as `{{firstName}}`. Rendering turns chips into
  Handlebars and escapes braces the user typed (`chipsToHandlebars` in
  `src/lib/content/rich-text.ts`), so typed text can never become a field. The server sanitises
  every edit with the area's profile (`sanitizeAreaHtml`) and drops edits equal to the standard
  text. Choices are stored as `{ optionId }` for the template's own options and `{ itemId }` for
  snippets from a folder.
- Checks (`checkContentValues`): maximum length and maximum choices always; required areas and
  minimum choices on Continue, which opens the first area with a problem. "Fill in fields" counts
  as done only when the areas pass too.
- The preview shows the first recipient; the record navigator follows in its own PR.
- Not built yet: editing chosen paragraphs (`data-editable`), "the standard text has changed
  since you edited it" (the edit records `basedOn`), snapshots of `content_values` on
  communication events (for the approver view, step 4).
