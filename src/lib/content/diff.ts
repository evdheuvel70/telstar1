/** Line diff between two versions of a text, for the Compare page. */

export type DiffLine =
	| { kind: 'same'; text: string; from: number; to: number }
	| { kind: 'removed'; text: string; from: number }
	| { kind: 'added'; text: string; to: number };

/** Above this many cells (changed lines × changed lines) the middle part is not aligned. */
const MAX_CELLS = 4_000_000;

/**
 * Longest-common-subsequence diff by line. The common start and end are matched first, so the
 * table only covers the part that changed. Line numbers are 1-based.
 */
export function diffLines(fromText: string, toText: string): DiffLine[] {
	const a = fromText ? fromText.split('\n') : [];
	const b = toText ? toText.split('\n') : [];

	let start = 0;
	while (start < a.length && start < b.length && a[start] === b[start]) start++;
	let endA = a.length;
	let endB = b.length;
	while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
		endA--;
		endB--;
	}

	const out: DiffLine[] = [];
	for (let i = 0; i < start; i++) out.push({ kind: 'same', text: a[i], from: i + 1, to: i + 1 });

	const n = endA - start;
	const k = endB - start;
	if (n * k > MAX_CELLS) {
		for (let i = start; i < endA; i++) out.push({ kind: 'removed', text: a[i], from: i + 1 });
		for (let j = start; j < endB; j++) out.push({ kind: 'added', text: b[j], to: j + 1 });
	} else {
		// lcs[i][j] = LCS length of a[start+i..endA) and b[start+j..endB), stored row by row.
		const w = k + 1;
		const lcs = new Uint32Array((n + 1) * w);
		for (let i = n - 1; i >= 0; i--) {
			for (let j = k - 1; j >= 0; j--) {
				lcs[i * w + j] =
					a[start + i] === b[start + j]
						? lcs[(i + 1) * w + j + 1] + 1
						: Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
			}
		}
		let i = 0;
		let j = 0;
		while (i < n || j < k) {
			const ai = start + i;
			const bj = start + j;
			if (i < n && j < k && a[ai] === b[bj]) {
				out.push({ kind: 'same', text: a[ai], from: ai + 1, to: bj + 1 });
				i++;
				j++;
			} else if (i < n && (j === k || lcs[(i + 1) * w + j] >= lcs[i * w + j + 1])) {
				out.push({ kind: 'removed', text: a[ai], from: ai + 1 });
				i++;
			} else {
				out.push({ kind: 'added', text: b[bj], to: bj + 1 });
				j++;
			}
		}
	}

	for (let i = endA, j = endB; i < a.length; i++, j++) {
		out.push({ kind: 'same', text: a[i], from: i + 1, to: j + 1 });
	}
	return out;
}
