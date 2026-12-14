import { fieldTypeLabel } from '#lib/data-models/messages.js';
import type { FieldType } from '#lib/data-models/definition.js';
import { m } from '#lib/paraglide/messages.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import { parseChangeSummary, type SummaryEntry, type SummaryParam } from './types.js';

/**
 * Turns a stored change summary into text in the reader's language. Entries are joined with a
 * comma: "Added 2 fields, modified 3 fields". Unknown codes (e.g. from a newer version of the
 * app) are skipped; a summary with nothing readable left gives ''.
 */
export function formatChangeSummary(raw: unknown): string {
	const parsed = parseChangeSummary(raw);
	if (!parsed) return '';
	const locale = getLocale();
	const parts = parsed.entries.map(formatEntry).filter((t): t is string => !!t);
	return parts.map((t, i) => (i === 0 ? upperFirst(t, locale) : lowerFirst(t, locale))).join(', ');
}

const str = (v: SummaryParam | undefined) => (typeof v === 'string' ? v : String(v ?? ''));
const num = (v: SummaryParam | undefined) => (typeof v === 'number' ? v : Number(v) || 0);

type ByResource = Record<string, (() => string) | undefined>;
const pick = (table: ByResource, resource: SummaryParam | undefined) => table[str(resource)]?.();

const fallback: ByResource = {
	data_model: m.vs_sum_fallback_data_model,
	template: m.vs_sum_fallback_template,
	snippet: m.vs_sum_fallback_snippet,
	style: m.vs_sum_fallback_style,
	media: m.vs_sum_fallback_media,
	attachment: m.vs_sum_fallback_attachment
};
const nouns: ByResource = {
	data_model: m.vs_noun_data_model,
	template: m.vs_noun_template,
	snippet: m.vs_noun_snippet,
	style: m.vs_noun_style,
	media: m.vs_noun_media,
	attachment: m.vs_noun_attachment
};
const aspects: ByResource = {
	content: m.vs_aspect_content,
	properties: m.vs_aspect_properties,
	configuration: m.vs_aspect_configuration,
	style_ref: m.vs_aspect_style_ref,
	data_model: m.vs_aspect_data_model,
	alt_text: m.vs_aspect_alt_text,
	file_name: m.vs_aspect_file_name,
	sample_data: m.vs_aspect_sample_data,
	template_styles: m.vs_aspect_template_styles
};
const contentUpdated: ByResource = {
	template: m.vs_sum_content_template,
	snippet: m.vs_sum_content_snippet,
	style: m.vs_sum_content_style
};
const propertiesUpdated: ByResource = {
	template: m.vs_sum_properties_template,
	snippet: m.vs_sum_properties_snippet,
	style: m.vs_sum_properties_style,
	media: m.vs_sum_properties_media,
	attachment: m.vs_sum_properties_attachment
};
const configUpdated: ByResource = {
	template: m.vs_sum_config_template,
	snippet: m.vs_sum_config_snippet,
	style: m.vs_sum_config_style
};

const typeLabel = (v: SummaryParam | undefined) =>
	fieldTypeLabel[str(v) as FieldType]?.() ?? str(v);

const simple: Record<string, () => string> = {
	initial: m.vs_sum_initial,
	data_model_linked: m.vs_sum_data_model_linked,
	data_model_unlinked: m.vs_sum_data_model_unlinked,
	data_model_changed: m.vs_sum_data_model_changed,
	style_ref_added: m.vs_sum_style_ref_added,
	style_ref_removed: m.vs_sum_style_ref_removed,
	style_ref_changed: m.vs_sum_style_ref_changed,
	sample_data_updated: m.vs_sum_sample_data_updated,
	template_styles_updated: m.vs_sum_template_styles_updated,
	alt_text_updated: m.vs_sum_alt_text_updated,
	attachment_renamed: m.vs_sum_attachment_renamed,
	fields_reordered: m.vs_sum_fields_reordered,
	groups_reordered: m.vs_sum_groups_reordered
};

const withName: Record<string, (p: { name: string }) => string> = {
	field_added: m.vs_sum_field_added,
	field_removed: m.vs_sum_field_removed,
	field_label: m.vs_sum_field_label,
	field_required: m.vs_sum_field_required,
	field_optional: m.vs_sum_field_optional,
	field_ungrouped: m.vs_sum_field_ungrouped,
	field_options: m.vs_sum_field_options,
	field_default: m.vs_sum_field_default,
	field_config: m.vs_sum_field_config,
	field_modified: m.vs_sum_field_modified,
	group_added: m.vs_sum_group_added,
	group_removed: m.vs_sum_group_removed,
	group_modified: m.vs_sum_group_modified
};

const withCount: Record<string, (p: { count: number }) => string> = {
	fields_added: m.vs_sum_fields_added,
	fields_removed: m.vs_sum_fields_removed,
	fields_modified: m.vs_sum_fields_modified,
	groups_added: m.vs_sum_groups_added,
	groups_removed: m.vs_sum_groups_removed,
	groups_modified: m.vs_sum_groups_modified
};

function formatEntry({ code, params = {} }: SummaryEntry): string | undefined {
	if (simple[code]) return simple[code]();
	if (withName[code]) return withName[code]({ name: str(params.name) });
	if (withCount[code]) return withCount[code]({ count: num(params.count) });
	switch (code) {
		case 'restored':
			return m.vs_sum_restored({ version: num(params.version) });
		case 'fallback':
			return pick(fallback, params.resource);
		case 'content_updated':
			return pick(contentUpdated, params.resource);
		case 'properties_updated':
			return pick(propertiesUpdated, params.resource);
		case 'config_updated':
			return pick(configUpdated, params.resource);
		case 'updated_aspects': {
			const list = (Array.isArray(params.aspects) ? params.aspects : [])
				.map((a) => aspects[a]?.())
				.filter((t): t is string => !!t);
			const resource = pick(nouns, params.resource);
			if (!list.length || !resource) return pick(fallback, params.resource);
			return m.vs_sum_updated_aspects({ resource, aspects: joinList(list) });
		}
		case 'file_replaced':
			return params.resource === 'attachment'
				? m.vs_sum_replaced_attachment()
				: params.image
					? m.vs_sum_replaced_image()
					: m.vs_sum_replaced_media();
		case 'replaced_and_updated':
			return params.resource === 'attachment'
				? m.vs_sum_replaced_attachment_updated()
				: params.image
					? m.vs_sum_replaced_image_updated()
					: m.vs_sum_replaced_media_updated();
		case 'field_renamed':
			return m.vs_sum_field_renamed({ from: str(params.from), to: str(params.to) });
		case 'field_type':
			return m.vs_sum_field_type({
				name: str(params.name),
				from: typeLabel(params.from),
				to: typeLabel(params.to)
			});
		case 'field_source':
			return m.vs_sum_field_source({
				name: str(params.name),
				source: params.source === 'userinput' ? m.dm_tab_userinput() : m.dm_tab_data()
			});
		case 'field_group':
			return m.vs_sum_field_group({ name: str(params.name), group: str(params.group) });
		case 'group_renamed':
			return m.vs_sum_group_renamed({ from: str(params.from), to: str(params.to) });
		default:
			return undefined;
	}
}

function joinList(items: string[]): string {
	try {
		return new Intl.ListFormat(getLocale(), { type: 'conjunction' }).format(items);
	} catch {
		return items.join(', ');
	}
}

function upperFirst(text: string, locale: string) {
	return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/**
 * Later entries continue the sentence. Only a leading capital letter followed by a lower-case
 * letter is lowered, so names and abbreviations at the start keep their case.
 */
function lowerFirst(text: string, locale: string) {
	return /^\p{Lu}\p{Ll}/u.test(text)
		? text.charAt(0).toLocaleLowerCase(locale) + text.slice(1)
		: text;
}
