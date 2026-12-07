# Data models

A data model lists the fields a template can use. Each field has a **source**:

- `data`: recipient fields, one value per recipient, from a data collection, a CSV upload
  or an integration (for example `firstName`, `policyNumber`).
- `userinput`: fields the user fills in once per communication in the new-communication
  form (for example `subject`, `letterDate`).

Templates refer to fields by name: `{{firstName}}`. Names are letters and digits, start
with a letter, and are unique within a model (case-insensitive).

## Where it lives

| What                           | Where                                                         |
| ------------------------------ | ------------------------------------------------------------- |
| Tables, RLS, save functions    | `supabase/migrations/20261207120000_folders_and_data_models.sql` |
| Definition types, validation   | `src/lib/data-models/definition.ts`                           |
| Version compare                | `src/lib/data-models/compare.ts`                              |
| Sample CSV                     | `src/lib/data-models/sample-csv.ts`                           |
| Pages                          | `src/routes/(app)/management/data-models/`                    |
| Template usage (stub for now)  | `src/lib/server/data-models/usage.ts`                         |

## Versions

`data_models` holds the name, description and folder (not versioned).
`data_model_versions` holds every saved state of the fields; rows are never changed or
deleted. Saving goes through `save_data_model_version()`, which takes the version the
editor started from and refuses the save if someone else saved in the meantime.
`data_models.latest_version_id` is what a floating reference resolves to.

## Definition JSON

```json
{
	"groups": [
		{
			"id": "grp_letter",
			"title": { "en": "Letter details", "nl": "Briefgegevens" },
			"description": { "en": "Shown at the top of the letter" }
		}
	],
	"fields": [
		{
			"id": "fld_firstname",
			"name": "firstName",
			"label": { "en": "First name", "nl": "Voornaam" },
			"type": "text",
			"source": "data",
			"required": true,
			"groupId": null
		},
		{
			"id": "fld_salutation",
			"name": "salutation",
			"label": { "en": "Salutation", "nl": "Aanhef" },
			"type": "list",
			"source": "data",
			"required": true,
			"groupId": null,
			"options": [{ "value": "mr", "label": { "en": "Mr", "nl": "Dhr." } }]
		},
		{
			"id": "fld_subject",
			"name": "subject",
			"label": { "en": "Subject", "nl": "Onderwerp" },
			"type": "text",
			"source": "userinput",
			"required": true,
			"groupId": "grp_letter",
			"input": {
				"type": "plain",
				"help": { "en": "Shown in the letter heading" },
				"default": "",
				"validation": { "maxLength": 80 }
			}
		}
	]
}
```

- **Types**: `text`, `number`, `date`, `boolean`, `email`, `list`.
- **Ids** are stable across versions, so a rename is recognised as a rename (not a remove
  plus add) when comparing versions and when warning about fields templates use.
- **Order**: the `fields` array is in display order: fields without a group first, then
  each group's fields in group order.
- **Groups** render as fieldsets in the new-communication form. Paged forms can be added
  later by giving groups a page (a `pages` array plus a `pageId` per group) without
  touching fields.
- **Input types** for `userinput` fields come from a registry (`INPUT_TYPES` in
  `definition.ts`): plain, multiline, richtext, number, date, checkbox, email, select,
  radio. Each lists which field types it suits and which validation rules apply. Add an
  entry there (plus its label in `messages/*.json`) to introduce a new input type.

## Translations

Labels, help texts, group titles, list option labels and validation messages are stored
as a map per locale (`{ "en": "...", "nl": "..." }`), the common approach for
user-defined content (also used by e.g. Contentful, Strapi and Directus). Display
fallback: the user's language, then the tenant's default language
(`tenants.settings.default_locale`), then any filled-in language. Empty translations are
not stored.

## Not built yet

- Template usage: `usage.ts` always returns "not used". The list page column, the
  rename/remove warnings and the delete check already call it.
- Repeating recipient data (for example several policies per customer) is parked.
