# Interactive content: editable and selectable paragraphs

Status: **design proposal**, nothing built yet. Builds on the new communication flow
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

### 3.1 Content areas

A **content area** is a named place in a template where interactive content goes. It is defined
on the template (not in the data model), and placed in the template HTML with a helper:

```handlebars
<p>Dear {{firstName}},</p>
{{area "intro"}}
<h2>Conditions</h2>
{{area "clauses"}}
<p>Kind regards,</p>
{{> sender}}
```

Why on the template and not in the data model:

- The data model describes **data** (values with a type). Paragraph options are **content**:
  they belong to a layout, reference snippets, and follow the same floating/pinned and
  lock-at-approval rules as the template's other references.
- One data model can be shared by several templates that each offer different clauses.
- Formatting rules (which toolbar buttons are allowed) depend on the layout.

The data model keeps its `richtext` input type for simple free text that is not based on a
standard text (see open choice A).

### 3.2 Area types

The registry is extensible, like `INPUT_TYPES` for data model fields. Launch types:

| Type | What the user does | Value |
|---|---|---|
| `editable` | Edits a paragraph that starts from a default snippet (or empty). Can reset to the standard text. | Unchanged, or edited HTML |
| `choice` | Picks paragraphs from a list of snippets. Single choice (radio), multiple choice (checkboxes), or one optional paragraph (an include switch). | The chosen snippets, in order |

Rule-driven content needs no new type at first: template authors use Handlebars conditions
(`{{#if}}`) around fixed text or areas. Rules on choice options come later (section 9).

### 3.3 Area configuration

Stored in the template version's `meta.areas` (versioned with the template). Sketch:

```jsonc
{
  "areas": [
    {
      "id": "are_8f2c1a9b0d3e",         // stable across versions, like data model field ids
      "key": "intro",                    // used in {{area "intro"}}; letters + digits, unique
      "type": "editable",
      "label": { "en": "Introduction", "nl": "Inleiding" },
      "help": { "en": "Explain why you are writing." },
      "required": true,                  // must not be empty at submit
      "default": { "itemId": "…", "pinnedVersionId": null },  // snippet; null = starts empty
      "formatting": "basic",             // toolbar profile, see 3.4
      "maxLength": 1500,                 // characters of text, optional
      "allowFields": true                // user may insert data fields
    },
    {
      "id": "are_41b7e6c2f9a0",
      "key": "clauses",
      "type": "choice",
      "label": { "en": "Optional clauses", "nl": "Aanvullende bepalingen" },
      "mode": "multiple",                // single | multiple | optional
      "options": [                       // explicit snippets, in display order …
        { "itemId": "…", "pinnedVersionId": null, "preselected": true },
        { "itemId": "…", "pinnedVersionId": "…" }
      ],
      "folder": null,                    // … or every snippet in a folder: { "folderId": "…" }
      "min": 0, "max": 3,                // multiple only
      "reorder": false,                  // user may change the order of chosen paragraphs
      "allowEdit": false,                // user may edit a chosen paragraph (see open choice C)
      "separator": null                  // optional HTML between chosen paragraphs
    }
  ]
}
```

Area keys must not clash with field names of the template's data model, so `{{area "intro"}}`
and `{{intro}}` can never be confused. Saving a template fails when the HTML uses an area key
that is not defined, and warns about defined areas that the HTML does not use.

The option label the user sees is the snippet's name, with its description as a hint. Users never
see versions, as decided for all references.

### 3.4 Formatting profiles

Editable text is edited with TipTap. Each area picks a profile that limits what the user can do,
so the output stays on brand. Proposed profiles:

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
  source with `folder`.
- A choice area with a `folder` picks up new snippets added to that folder (floating
  membership). With an explicit `options` list the set is fixed.
- References follow the existing rules: floating by default, pinned per option or default.
- When content approval is enabled later, only approved snippet versions are offered (floating
  then means "latest approved").

## 5. What the user sees: the Fill in fields step

The step from PR 18 gets a second part. Proposed layout (Erik will specify the details):

- **Left: the guided form.** First the data model's user input fields (as today), then the content
  areas in the order they appear in the template HTML, each as a card with label and help text.
  - `editable`: TipTap editor with the profile's toolbar and Insert field, a character counter
    when there is a maximum, a **Modified** badge once the text differs from the standard text,
    and **Reset to standard text**.
  - `choice` single: radio cards, each showing the snippet name and the first lines of its text,
    with a **Preview** to read it in full.
  - `choice` multiple: the same as checkboxes, with "choose up to 3" when limited; when
    `reorder` is on, chosen paragraphs can be dragged into order.
  - `choice` optional: one switch, "Include *Late payment clause*", with the text below it.
- **Right: live document preview** for a chosen recipient (the recipient picker from the preview
  feature). Locked text is shown normally; interactive areas get a subtle outline, and clicking
  one scrolls the form to it (and the other way round). This is the "document view with
  highlighted parts" that Inspire and Empower use, without the cost of editing inside the page
  layout.

Editing directly inside the rendered document is a possible later step; the form-plus-preview
approach works on smaller screens and is far simpler to build and keep accessible.

Save draft and Continue work as they do now: Save draft keeps what is valid, Continue checks
required areas, minimum and maximum choices, and maximum lengths.

## 6. Storage

A new column `communications.content_values` (jsonb), next to `field_values`, keyed by area id:

```jsonc
{
  "are_8f2c1a9b0d3e": {                       // editable
    "state": "edited",                        // "standard" | "edited"
    "html": "<p>Following our call of {{date}} …</p>",
    "basedOn": { "itemId": "…", "versionId": "…" }  // the standard text the edit started from
  },
  "are_41b7e6c2f9a0": {                       // choice
    "selected": [
      { "itemId": "…" },                      // unchanged snippet: follows the reference rules
      { "itemId": "…", "html": "<p>…</p>", "basedOn": { "versionId": "…" } }  // edited (allowEdit)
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
- **Approve only when changed** (proposed tenant setting, see open choice D): when approval is
  enabled, communications whose areas are all standard text can skip approval. This is a common
  CCM rule: approved content needs no second check, deviations do.
- **Audit**: on submit, approve and reject, a snapshot of `field_values` and `content_values` is
  stored on the `communication_events` row, so every review note refers to the exact text the
  approver saw.

## 8. Rendering

For each recipient, at output time:

1. Resolve the template version and its references (locked versions when the content is locked).
2. For each area, build its HTML: the edited copy, or the resolved snippet(s), joined in order
   with the separator.
3. Sanitise the HTML with the area's formatting profile (snippet HTML from authors is trusted and
   only sanitised for edited copies).
4. Compile the area HTML with Handlebars against the recipient context (`{...userInput,
   ...recipient}`), with strict mode so unknown fields fail with a clear error.
5. The `area` helper returns the result as a safe string into the template.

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
   pattern), the `{{area}}` helper and rendering with sample data.
2. Fill in fields step: editable and choice areas, Modified and Reset, data field chips in TipTap.
3. Live document preview beside the form.
4. Approver view with comparisons and **Show only changes**, once the approval flow exists.
5. Rules on options.

## 11. Open choices

- **A. Where areas are defined.** Recommended: on the template (this document). Alternative: as
  new input types in the data model, which is simpler but mixes content with data and makes
  per-template libraries impossible. If areas go on the template, should the data model's
  `richtext` input type stay for free text without a standard text?
- **B. Formatting profiles.** Are `plain`, `basic` and `extended` the right set?
- **C. Editing chosen paragraphs.** Recommended: off by default, a per-area switch (`allowEdit`).
  Chosen clauses are usually legal text that must stay intact.
- **D. Approval only when changed.** Add the tenant setting "Approve only when standard text is
  changed"? Recommended: yes, default off.
- **E. Form plus preview** (recommended for v1) versus editing inside the document.
