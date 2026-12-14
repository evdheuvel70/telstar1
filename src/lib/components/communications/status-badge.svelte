<script lang="ts">
	import { statusLabel, statusVariant, type CommStatus } from '#lib/communications/lifecycle.js';
	import { Badge } from '#lib/components/ui/badge/index.js';

	let { status, class: className }: { status: CommStatus; class?: string } = $props();
</script>

<Badge variant={statusVariant[status]} class={className}>{statusLabel[status]()}</Badge>
