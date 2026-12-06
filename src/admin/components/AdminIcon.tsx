import type { ReactNode } from 'react';

export type AdminIconName =
	| 'layout-dashboard'
	| 'settings'
	| 'users'
	| 'shield-check'
	| 'palette'
	| 'shopping-bag'
	| 'scroll-text'
	| 'send'
	| 'sliders-horizontal'
	| 'user-round'
	| 'image'
	| 'badge-check'
	| 'type'
	| 'save'
	| 'rotate-ccw'
	| 'arrow-left'
	| 'arrow-right'
	| 'key-round'
	| 'undo-2'
	| 'plus'
	| 'trash-2'
	| 'arrow-up'
	| 'arrow-down';

const iconArtwork: Record< AdminIconName, ReactNode > = {
	'layout-dashboard': <><rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="5" rx="1" /><rect x="13" y="10" width="8" height="11" rx="1" /><rect x="3" y="13" width="8" height="8" rx="1" /></>,
	settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" /></>,
	users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
	'shield-check': <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
	palette: <><circle cx="13.5" cy="6.5" r=".5" /><circle cx="17.5" cy="10.5" r=".5" /><circle cx="8.5" cy="7.5" r=".5" /><circle cx="6.5" cy="12.5" r=".5" /><path d="M12 22a10 10 0 1 1 10-10c0 1.7-1.3 3-3 3h-1.8a1.2 1.2 0 0 0-.9 2c.4.5.7 1 .7 1.6A3.4 3.4 0 0 1 14 22Z" /></>,
	'shopping-bag': <><path d="M6 7h12l1 14H5L6 7Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></>,
	'scroll-text': <><path d="M8 21h12a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H8" /><path d="M4 3h4v18H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M12 8h6M12 12h6M12 16h4" /></>,
	send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
	'sliders-horizontal': <><path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3" /><path d="M2 14h4m4-6h4m4 8h4" /></>,
	'user-round': <><circle cx="12" cy="8" r="5" /><path d="M20 21a8 8 0 0 0-16 0" /></>,
	image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
	'badge-check': <><path d="m12 3 2.2 1.3 2.6-.1 1.3 2.2 2.2 1.3-.1 2.6L21.5 12l-1.3 2.2.1 2.6-2.2 1.3-1.3 2.2-2.6-.1L12 21.5l-2.2-1.3-2.6.1-1.3-2.2-2.2-1.3.1-2.6L2.5 12l1.3-2.2-.1-2.6 2.2-1.3 1.3-2.2 2.6.1Z" /><path d="m8 12 2.5 2.5L16 9" /></>,
	type: <><path d="M4 7V4h16v3M9 20h6M12 4v16" /></>,
	save: <><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" /><path d="M17 21v-8H7v8M7 3v5h8" /></>,
	'rotate-ccw': <><path d="M3 7v6h6" /><path d="M3.5 13a9 9 0 1 0 2.1-6.1L3 13" /></>,
	'arrow-left': <><path d="m12 19-7-7 7-7M5 12h14" /></>,
	'arrow-right': <><path d="m12 5 7 7-7 7M19 12H5" /></>,
	'key-round': <><circle cx="7.5" cy="15.5" r="5.5" /><path d="m21 2-9.6 9.6M15.5 7.5l3 3M18.5 4.5l3 3" /></>,
	'undo-2': <><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-2" /></>,
	plus: <><path d="M12 5v14M5 12h14" /></>,
	'trash-2': <><path d="M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6" /><path d="M10 11v6M14 11v6" /></>,
	'arrow-up': <><path d="m18 15-6-6-6 6M12 9v12" /></>,
	'arrow-down': <><path d="m6 9 6 6 6-6M12 15V3" /></>,
};

/**
 * Render a decorative, locally bundled Lucide-style SVG icon.
 *
 * @param {Object} props Icon properties.
 * @param {AdminIconName} props.name Icon name.
 * @param {number} [props.size=18] Icon dimensions in pixels.
 * @return {JSX.Element} Accessible decorative SVG.
 */
export function AdminIcon( {
	name,
	size = 18,
}: {
	name: AdminIconName;
	size?: number;
} ) {
	return (
		<svg
			aria-hidden="true"
			focusable="false"
			width={ size }
			height={ size }
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			{ iconArtwork[ name ] }
		</svg>
	);
}
