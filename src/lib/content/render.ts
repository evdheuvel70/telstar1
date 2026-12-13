import Handlebars from 'handlebars';
import type { SampleData, SampleRecord } from './sample-data.js';

/**
 * Personalization with Handlebars. A recipient is rendered with the user input and its own
 * fields combined (`{ ...userInput, ...recipient }`), so templates use field names directly.
 * Values are HTML-escaped unless the template uses triple braces ({{{field}}}).
 */
export type RenderResult = { ok: true; html: string } | { ok: false; error: string };

export function recipientContext(sample: SampleData, index: number): SampleRecord | null {
	const recipient = sample.recipients[index];
	return recipient ? { ...sample.userInput, ...recipient } : null;
}

export function renderTemplate(html: string, context: SampleRecord): RenderResult {
	try {
		// A separate environment, so helpers registered elsewhere never leak in.
		const env = Handlebars.create();
		return { ok: true, html: env.compile(html)(context) };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}
