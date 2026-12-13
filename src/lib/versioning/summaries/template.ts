import { parseTemplateMeta } from '#lib/content/template-meta.js';
import {
	combineAspects,
	contentAspect,
	stableJson,
	type ContentAspect,
	type ContentState
} from './content.js';

/**
 * Template versions: content (HTML), template styles (CSS), links (stylesheet and data model)
 * and sample data, the last three stored in meta. Versions from before template styles have
 * page settings instead; they are read as template styles (see parseTemplateMeta). Snippet, media and
 * attachment references are not stored on templates yet; add aspects here when they are.
 */
export function generateTemplateSummary(previous: ContentState, current: ContentState) {
	const a = parseTemplateMeta(previous.meta);
	const b = parseTemplateMeta(current.meta);

	const reference = (
		aspect: string,
		before: string | null,
		after: string | null,
		codes: { added: string; removed: string; changed: string }
	): ContentAspect | null => {
		if (before === after) return null;
		const code = !before ? codes.added : !after ? codes.removed : codes.changed;
		return { aspect, entry: { code } };
	};

	// Settings this version of the app does not know about yet still count as configuration.
	const known = new Set(['styleId', 'dataModelId', 'css', 'page', 'sampleData']);
	const rest = (meta: unknown) =>
		stableJson(
			Object.fromEntries(
				Object.entries(
					meta && typeof meta === 'object' ? (meta as Record<string, unknown>) : {}
				).filter(([k]) => !known.has(k))
			)
		);

	return combineAspects('template', [
		contentAspect('template', previous, current),
		a.css === b.css
			? null
			: { aspect: 'template_styles', entry: { code: 'template_styles_updated' } },
		reference('data_model', a.dataModelId, b.dataModelId, {
			added: 'data_model_linked',
			removed: 'data_model_unlinked',
			changed: 'data_model_changed'
		}),
		stableJson(a.sampleData) === stableJson(b.sampleData)
			? null
			: { aspect: 'sample_data', entry: { code: 'sample_data_updated' } },
		reference('style_ref', a.styleId, b.styleId, {
			added: 'style_ref_added',
			removed: 'style_ref_removed',
			changed: 'style_ref_changed'
		}),
		rest(previous.meta) === rest(current.meta)
			? null
			: {
					aspect: 'configuration',
					entry: { code: 'config_updated', params: { resource: 'template' } }
				}
	]);
}
