<script>
	import favicon from '$lib/assets/favicon.svg';
	import { afterNavigate } from '$app/navigation';
	import { base } from '$app/paths';
	import { rememberRoute } from '$lib/main/session.js';

	let { children } = $props();

	afterNavigate(({ type, to }) => {
		if (to?.url) rememberRoute(to.url.pathname.slice(base.length).replace(/\/$/, '') || '/', type === 'enter');
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}

<style>
	:global(:where(body)) {
		font-family: 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif;
	}

	:global(:where(button, input, select, textarea)) {
		font-family: inherit;
	}

	:global(select:not([multiple]):not([size])) {
		-webkit-appearance: none;
		appearance: none;
		padding-right: 20px !important;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%2364748b' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") !important;
		background-repeat: no-repeat !important;
		background-position: right 7px center !important;
		background-size: 10px 6px !important;
		text-overflow: ellipsis;
		cursor: pointer;
	}

	:global(:where(select:not([multiple]):not([size]))) {
		height: 28px;
		padding: 2px 8px;
		border: 1px solid #cbd5e1;
		border-radius: 6px;
		background-color: #ffffff;
		font-size: 12px;
		color: #0f172a;
		box-sizing: border-box;
		transition: border-color 0.15s, box-shadow 0.15s;
	}

	:global(select:not([multiple]):not([size]):not(:disabled):hover) {
		border-color: #94a3b8;
	}

	:global(:where(select:not([multiple]):not([size])):focus-visible) {
		outline: none;
		border-color: #2563eb;
		box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2);
	}

	:global(select:disabled) {
		cursor: default;
		opacity: 0.6;
	}

	@supports (appearance: base-select) {
		:global(select:not([multiple]):not([size])) {
			appearance: base-select;
			align-items: center;
			min-width: 0;
			white-space: nowrap;
			/* Cuts long text at the padding, so it never runs under the arrow. */
			overflow: clip;
			overflow-clip-margin: content-box;
		}

		:global(select:not([multiple]):not([size]) > button),
		:global(select:not([multiple]):not([size]) selectedcontent) {
			display: block;
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		:global(select:not([multiple]):not([size])::picker-icon) {
			display: none;
		}

		:global(select:not([multiple]):not([size])::picker(select)) {
			appearance: base-select;
			margin-top: 4px;
			padding: 4px;
			border: 1px solid #e2e8f0;
			border-radius: 8px;
			background: #ffffff;
			box-shadow: 0 12px 32px rgba(15, 23, 42, 0.14);
			max-height: 320px;
		}

		:global(select:not([multiple]):not([size]) option) {
			padding: 6px 10px;
			border-radius: 5px;
			font-size: 12px;
			color: #0f172a;
			cursor: pointer;
		}

		:global(select:not([multiple]):not([size]) option::checkmark) {
			display: none;
		}

		:global(select:not([multiple]):not([size]) option:hover),
		:global(select:not([multiple]):not([size]) option:focus-visible) {
			outline: none;
			background: #eff6ff;
			color: #1d4ed8;
		}

		:global(select:not([multiple]):not([size]) option:checked) {
			font-weight: 600;
			color: #1d4ed8;
		}
	}
</style>
