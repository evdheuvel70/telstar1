<script lang="ts">
	import * as Table from '#lib/components/ui/table/index.js';
	import { translate, type FieldDefinition } from '#lib/data-models/definition.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	/** The first recipients with the database fields as columns (the mapping applied). */
	type Props = {
		fields: FieldDefinition[];
		rows: Record<string, string>[];
		defaultLocale: string;
	};
	let { fields, rows, defaultLocale }: Props = $props();
	const locale = getLocale();
</script>

<div class="overflow-x-auto rounded-lg border">
	<Table.Root>
		<Table.Header>
			<Table.Row>
				{#each fields as f (f.id)}
					<Table.Head>{translate(f.label, locale, defaultLocale) || f.name}</Table.Head>
				{/each}
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each rows as row, i (i)}
				<Table.Row>
					{#each fields as f (f.id)}
						<Table.Cell>{row[f.name] ?? ''}</Table.Cell>
					{/each}
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>
