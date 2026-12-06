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

const iconPaths: Record< AdminIconName, string[] > = {
	'layout-dashboard': [
		'M3 3h8v8H3z',
		'M13 3h8v5h-8z',
		'M13 10h8v11h-8z',
		'M3 13h8v8H3z',
	],
	settings: [
		'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
		'm19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z',
	],
	users: [
		'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2',
		'M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
		'M20 21v-2a4 4 0 0 0-3-3.87',
		'M16 3.13a4 4 0 0 1 0 7.75',
	],
	'shield-check': [
		'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z',
		'm9 12 2 2 4-4',
	],
	palette: [
		'M12 22a10 10 0 1 1 10-10c0 1.7-1.3 3-3 3h-1.8a1.2 1.2 0 0 0-.9 2c.4.5.7 1 .7 1.6A3.4 3.4 0 0 1 14 22Z',
		'M13.5 6.5h.01',
		'M17.5 10.5h.01',
		'M8.5 7.5h.01',
		'M6.5 12.5h.01',
	],
	'shopping-bag': [
		'M6 7h12l1 14H5L6 7Z',
		'M9 9V6a3 3 0 0 1 6 0v3',
	],
	'scroll-text': [
		'M8 21h12a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H8',
		'M4 3h4v18H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z',
		'M12 8h6M12 12h6M12 16h4',
	],
	send: ['m22 2-7 20-4-9-9-4Z', 'M22 2 11 13'],
	'sliders-horizontal': [
		'M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3',
		'M2 14h4m4-6h4m4 8h4',
	],
	'user-round': [
		'M20 21a8 8 0 0 0-16 0',
		'M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z',
	],
	image: [
		'M3 3h18v18H3z',
		'm21 15-5-5L5 21',
		'M8.5 8.5h.01',
	],
	'badge-check': [
		'm12 3 2.2 1.3 2.6-.1 1.3 2.2 2.2 1.3-.1 2.6L21.5 12l-1.3 2.2.1 2.6-2.2 1.3-1.3 2.2-2.6-.1L12 21.5l-2.2-1.3-2.6.1-1.3-2.2-2.2-1.3.1-2.6L2.5 12l1.3-2.2-.1-2.6 2.2-1.3 1.3-2.2 2.6.1Z',
		'm8 12 2.5 2.5L16 9',
	],
	type: ['M4 7V4h16v3', 'M9 20h6', 'M12 4v16'],
	save: [
		'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z',
		'M17 21v-8H7v8M7 3v5h8',
	],
	'rotate-ccw': [
		'M3 7v6h6',
		'M3.5 13a9 9 0 1 0 2.1-6.1L3 13',
	],
	'arrow-left': ['m12 19-7-7 7-7', 'M5 12h14'],
	'arrow-right': ['m12 5 7 7-7 7', 'M19 12H5'],
	'key-round': [
		'M7.5 10a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z',
		'M21 2 11.5 11.5',
		'M15.5 7.5l3 3M18.5 4.5l3 3',
	],
	'undo-2': ['M9 14 4 9l5-5', 'M4 9h10a6 6 0 0 1 0 12h-2'],
	plus: ['M12 5v14', 'M5 12h14'],
	'trash-2': [
		'M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6',
		'M10 11v6M14 11v6',
	],
	'arrow-up': ['m18 15-6-6-6 6', 'M12 9v12'],
	'arrow-down': ['m6 9 6 6 6-6', 'M12 15V3'],
};

/**
 * Render a decorative, locally bundled Lucide-style SVG icon.
 *
 * @param {Object} props Icon properties.
 * @param {AdminIconName} props.name Icon name.
 * @param {number} [props.size=18] Icon dimensions in pixels.
 * @return {JSX.Element} Decorative SVG icon.
 */
export function AdminIcon( {
	name,
	size = 18,
}: {
	name: AdminIconName;
	size?: number;
} ) {
	const paths: ReactNode = iconPaths[ name ].map( ( path ) => (
		<path d={ path } key={ path } />
	) );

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
			{ paths }
		</svg>
	);
}
