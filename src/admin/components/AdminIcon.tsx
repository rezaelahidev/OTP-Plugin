export type AdminIconName =
	| 'home-2'
	| 'settings'
	| 'users'
	| 'shield-check'
	| 'palette'
	| 'shopping-bag'
	| 'file-text'
	| 'send'
	| 'adjustments-horizontal';

/**
 * Renders a locally bundled Tabler outline icon for settings navigation.
 *
 * @param props      Icon properties.
 * @param props.name Semantic icon name.
 * @param props.size Icon dimensions in pixels.
 * @return Decorative, locally bundled Tabler icon.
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
