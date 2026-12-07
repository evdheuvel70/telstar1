<script lang="ts">
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
</script>

<div class="flex min-h-[60svh] flex-col items-center justify-center gap-3 p-6 text-center">
	<p class="text-sm text-muted-foreground">{page.status}</p>
	<h1 class="text-xl font-semibold">{page.error?.message}</h1>
	<Button href="/" variant="outline">Telstar1</Button>
</div>
