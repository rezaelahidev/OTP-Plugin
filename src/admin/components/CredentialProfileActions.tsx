/**
 * External dependencies
 */
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import type { CredentialProfile } from '../settings';

export function CredentialStatusLine( {
	configured,
	label,
}: {
	configured: boolean;
	label: string;
} ) {
	return (
		<p
			className="otp-app__field-description otp-app__error-notice"
			role="status"
		>
			{ label }:{ ' ' }
			{ ! configured && __( 'Not configured.', 'melipayamak-otp' ) }
		</p>
	);
}

export function CredentialProfileActions( {
	profile,
	hasSavedCredentials,
	hasInput,
	stagedClear,
	saving,
	saveAllowed,
	onClear,
	onCancel,
}: {
	profile: CredentialProfile;
	hasSavedCredentials: boolean;
	hasInput: boolean;
	stagedClear: boolean;
	saving: boolean;
	saveAllowed: boolean;
	onClear: ( profile: CredentialProfile ) => void;
	onCancel: ( profile: CredentialProfile ) => void;
} ) {
	if ( ! hasSavedCredentials && ! hasInput && ! stagedClear ) {
		return null;
	}

	return (
		<div className="otp-app__credential-actions">
			{ stagedClear && (
				<p className="otp-app__field-description" role="status">
					{ __(
						'This profile will be cleared when you save settings.',
						'melipayamak-otp'
					) }
				</p>
			) }
			<button
				className={
					stagedClear
						? 'button button-secondary'
						: 'button otp-app__button--danger'
				}
				disabled={ saving || ! saveAllowed }
				onClick={ () =>
					stagedClear ? onCancel( profile ) : onClear( profile )
				}
				type="button"
			>
				{ stagedClear
					? __( 'Undo staged clear', 'melipayamak-otp' )
					: __( 'Clear profile credentials', 'melipayamak-otp' ) }
			</button>
		</div>
	);
}
