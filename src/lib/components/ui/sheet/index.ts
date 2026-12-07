import { Dialog as SheetPrimitive } from 'bits-ui';
import Content from './sheet-content.svelte';
import Description from './sheet-description.svelte';
import Footer from './sheet-footer.svelte';
import Header from './sheet-header.svelte';
import Overlay from './sheet-overlay.svelte';
import Title from './sheet-title.svelte';

const Root = SheetPrimitive.Root;
const Close = SheetPrimitive.Close;

export {
	Root,
	Close,
	Content,
	Description,
	Footer,
	Header,
	Overlay,
	Title,
	Root as Sheet,
	Content as SheetContent,
	Title as SheetTitle
};
