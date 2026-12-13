/**
 * App-wide toast notifications, in the style of shadcn-svelte's Sonner (which needs a package
 * the app does not have; it can replace this later with the same `toast` calls).
 * `<Toaster />` is mounted once in the app layout.
 */
export type ToastAction = { label: string; onClick: () => void };
export type ToastOptions = {
	/** Milliseconds before it closes by itself. Default 8000. */
	duration?: number;
	action?: ToastAction;
};
export type Toast = {
	id: number;
	kind: 'success' | 'error' | 'info';
	message: string;
	action?: ToastAction;
	duration: number;
};

let nextId = 1;
// Timers are bookkeeping, not UI state.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const timers = new Map<number, ReturnType<typeof setTimeout>>();

export const toasts = $state<Toast[]>([]);

function show(kind: Toast['kind'], message: string, options: ToastOptions = {}): number {
	const id = nextId++;
	toasts.push({ id, kind, message, action: options.action, duration: options.duration ?? 8000 });
	// At most three at a time; the oldest goes first.
	while (toasts.length > 3) dismissToast(toasts[0].id);
	resumeToast(id);
	return id;
}

export function dismissToast(id: number) {
	clearTimeout(timers.get(id));
	timers.delete(id);
	const i = toasts.findIndex((t) => t.id === id);
	if (i >= 0) toasts.splice(i, 1);
}

/** Hovering or focusing a toast keeps it open; leaving restarts its timer. */
export function pauseToast(id: number) {
	clearTimeout(timers.get(id));
	timers.delete(id);
}

export function resumeToast(id: number) {
	const t = toasts.find((x) => x.id === id);
	if (!t || typeof window === 'undefined') return;
	clearTimeout(timers.get(id));
	timers.set(
		id,
		setTimeout(() => dismissToast(id), t.duration)
	);
}

export const toast = {
	success: (message: string, options?: ToastOptions) => show('success', message, options),
	error: (message: string, options?: ToastOptions) => show('error', message, options),
	info: (message: string, options?: ToastOptions) => show('info', message, options),
	dismiss: dismissToast
};
