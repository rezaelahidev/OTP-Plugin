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
	| 'phone'
	| 'undo-2'
	| 'plus'
	| 'trash'
	| 'arrow-up'
	| 'arrow-down';

/**
 * Renders an SVGRepo Eva outline asset through a local CSS mask.
 *
 * The original SVG remains bundled in assets/icons/svgrepo/eva; CSS applies
 * currentColor so the same source artwork works across themes and states.
 *
 * @param props      Icon properties.
 * @param props.name Semantic icon name.
 * @param props.size Icon dimensions in pixels.
 * @return Decorative, locally bundled SVGRepo icon.
 */
export function AdminIcon( props: { name: AdminIconName; size?: number } ) {
	const { name, size = 18 } = props;

	return (
		<span
			aria-hidden="true"
			className={ `otp-app__icon otp-app__icon--${ name }` }
			data-icon={ name }
			style={ { width: size, height: size } }
		/>
	);
}
