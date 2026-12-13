import type { DataModelDefinition } from '#lib/data-models/definition.js';
import { generateAttachmentSummary } from './summaries/attachment.js';
import type { ContentState } from './summaries/content.js';
import { generateDataModelSummary } from './summaries/data-model.js';
import type { FileState } from './summaries/file.js';
import { generateMediaSummary } from './summaries/media.js';
import { generateSnippetSummary } from './summaries/snippet.js';
import { generateStyleSummary } from './summaries/style.js';
import { generateTemplateSummary } from './summaries/template.js';
import {
	summary,
	type ChangeSummary,
	type ResourceType,
	type SummaryContext,
	type SummaryGenerator
} from './types.js';

/**
 * Shared change summary service. Saving code calls `generateChangeSummary` with the previous
 * and the new saved state; the comparison itself is resource specific and lives in
 * ./summaries/<resource>.ts. To change what is detected for one resource, change only its
 * function: the save flow and the version history stay as they are.
 *
 * Deterministic, local comparison only (no AI, no external services).
 */
export type ResourceStates = {
	data_model: DataModelDefinition;
	template: ContentState;
	snippet: ContentState;
	style: ContentState;
	media: FileState;
	attachment: FileState;
};

const generators: { [R in ResourceType]: SummaryGenerator<ResourceStates[R]> } = {
	data_model: generateDataModelSummary,
	template: generateTemplateSummary,
	snippet: generateSnippetSummary,
	style: generateStyleSummary,
	media: generateMediaSummary,
	attachment: generateAttachmentSummary
};

/** Summary of the very first version of a resource. */
export const initialSummary = (): ChangeSummary => summary({ code: 'initial' });

/** Summary of a version that restores an older one. */
export const restoredSummary = (versionNo: number): ChangeSummary =>
	summary({ code: 'restored', params: { version: versionNo } });

/** Used when a detailed comparison is not possible: "Updated data model", "Updated template"… */
export const fallbackSummary = (resource: ResourceType): ChangeSummary =>
	summary({ code: 'fallback', params: { resource } });

/**
 * What changed between two saved states. `previous` is null for the first version. Never
 * throws: if the comparison fails, the resource's fallback summary is returned, so a summary
 * can never block an otherwise valid save.
 */
export function generateChangeSummary<R extends ResourceType>(
	resourceType: R,
	previous: ResourceStates[R] | null,
	current: ResourceStates[R],
	context: SummaryContext = {}
): ChangeSummary {
	if (previous === null) return initialSummary();
	try {
		const result = generators[resourceType](previous, current, context);
		return result.entries.length ? result : fallbackSummary(resourceType);
	} catch (err) {
		console.error(`Change summary for ${resourceType} failed`, err);
		return fallbackSummary(resourceType);
	}
}
