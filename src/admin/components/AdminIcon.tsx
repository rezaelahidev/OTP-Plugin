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
	| 'trash'
	| 'arrow-up'
	| 'arrow-down';

const iconArtwork: Record< AdminIconName, ReactNode > = {
	'layout-dashboard': (
		<>
			<rect width="7" height="9" x="3" y="3" rx="1" />
			<rect width="7" height="5" x="14" y="3" rx="1" />
			<rect width="7" height="9" x="14" y="12" rx="1" />
			<rect width="7" height="5" x="3" y="16" rx="1" />
		</>
	),
	settings: (
		<>
			<path
				d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"
			/>
			<circle cx="12" cy="12" r="3" />
		</>
	),
	users: (
		<>
			<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
			<path d="M16 3.128a4 4 0 0 1 0 7.744" />
			<path d="M22 21v-2a4 4 0 0 0-3-3.87" />
			<circle cx="9" cy="7" r="4" />
		</>
	),
	'shield-check': (
		<>
			<path
				d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"
			/>
			<path d="m9 12 2 2 4-4" />
		</>
	),
	palette: (
		<>
			<path
				d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"
			/>
			<circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
			<circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
			<circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
			<circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
		</>
	),
	'shopping-bag': (
		<>
			<path d="M16 10a4 4 0 0 1-8 0" />
			<path d="M3.103 6.034h17.794" />
			<path
				d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"
			/>
		</>
	),
	'scroll-text': (
		<>
			<path d="M15 12h-5" />
			<path d="M15 8h-5" />
			<path d="M19 17V5a2 2 0 0 0-2-2H4" />
			<path
				d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"
			/>
		</>
	),
	send: (
		<>
			<path
				d="M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z"
			/>
			<path d="M20.7 3.3 9.34 14.66" />
		</>
	),
	'sliders-horizontal': (
		<>
			<path d="M10 5H3" />
			<path d="M12 19H3" />
			<path d="M14 3v4" />
			<path d="M16 17v4" />
			<path d="M21 12h-9" />
			<path d="M21 19h-5" />
			<path d="M21 5h-7" />
			<path d="M8 10v4" />
			<path d="M8 12H3" />
		</>
	),
	'user-round': (
		<>
			<circle cx="12" cy="8" r="5" />
			<path d="M20 21a8 8 0 0 0-16 0" />
		</>
	),
	image: (
		<>
			<rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
			<circle cx="9" cy="9" r="2" />
			<path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
		</>
	),
	'badge-check': (
		<>
			<path
				d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76"
			/>
			<path d="m16 9-5.5 5.5L8 12" />
		</>
	),
	type: (
		<>
			<path d="M12 4v16" />
			<path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2" />
			<path d="M9 20h6" />
		</>
	),
	save: (
		<>
			<path
				d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"
			/>
			<path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7" />
			<path d="M7 3v4a1 1 0 0 0 1 1h7" />
		</>
	),
	'rotate-ccw': (
		<>
			<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
			<path d="M3 3v5h5" />
		</>
	),
	'arrow-left': (
		<>
			<path d="m12 19-7-7 7-7" />
			<path d="M19 12H5" />
		</>
	),
	'arrow-right': (
		<>
			<path d="M5 12h14" />
			<path d="m12 5 7 7-7 7" />
		</>
	),
	'key-round': (
		<>
			<path
				d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"
			/>
			<circle cx="16.5" cy="7.5" r=".5" fill="currentColor" />
		</>
	),
	'undo-2': (
		<>
			<path d="M9 14 4 9l5-5" />
			<path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11" />
		</>
	),
	plus: (
		<>
			<path d="M5 12h14" />
			<path d="M12 5v14" />
		</>
	),
	trash: (
		<>
			<path d="M10 11v6" />
			<path d="M14 11v6" />
			<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
			<path d="M3 6h18" />
			<path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
		</>
	),
	'arrow-up': (
		<>
			<path d="m5 12 7-7 7 7" />
			<path d="M12 19V5" />
		</>
	),
	'arrow-down': (
		<>
			<path d="M12 5v14" />
			<path d="m19 12-7 7-7-7" />
		</>
	),
};

/**
 * Render a decorative, locally bundled Lucide SVG icon.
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
	return (
		<svg
			aria-hidden="true"
			focusable="false"
			width={ size }
			height={ size }
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			{ iconArtwork[ name ] }
		</svg>
	);
}
