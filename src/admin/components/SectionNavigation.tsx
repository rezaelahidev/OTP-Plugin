import { useEffect, useRef } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import type { KeyboardEvent } from 'react';
import { getNextTabId, TAB_DEFINITIONS } from '../tabs';

type SectionNavigationProps = {
	activeTabId: string;
	mobilePanelVisible: boolean;
	onActivate: ( tabId: string ) => void;
};

export function SectionNavigation( {
	activeTabId,
	mobilePanelVisible,
	onActivate,
}: SectionNavigationProps ) {
	const tabRefs = useRef< Record< string, HTMLButtonElement | null > >( {} );
	const previousMobilePanelVisible = useRef( mobilePanelVisible );

	useEffect( () => {
		if ( previousMobilePanelVisible.current && ! mobilePanelVisible ) {
			tabRefs.current[ activeTabId ]?.focus();
		}

		previousMobilePanelVisible.current = mobilePanelVisible;
	}, [ activeTabId, mobilePanelVisible ] );

	function handleTabKeyDown(
		event: KeyboardEvent< HTMLButtonElement >,
		tabId: string
	): void {
		const nextTabId = getNextTabId( tabId, event.key );

		if ( ! nextTabId ) {
			return;
		}

		event.preventDefault();
		onActivate( nextTabId );
		tabRefs.current[ nextTabId ]?.focus();
	}

	return (
		<aside className="otp-app__sidebar">
			<div className="otp-app__brand">
				<span
					aria-hidden="true"
					className={ `otp-app__icon otp-app__icon--melipayamak-mark-color` }
				/>
				<p className="otp-app__eyebrow">
					{ __( 'MeliPayamak', 'melipayamak-otp' ) }
				</p>
				<p className="otp-app__brand-title">
					{ __( 'OTP plugin', 'melipayamak-otp' ) }
				</p>
			</div>

			<nav aria-label={ __( 'Settings sections', 'melipayamak-otp' ) }>
				<div
					className="otp-app__tablist"
					role="tablist"
					aria-orientation="vertical"
				>
					{ TAB_DEFINITIONS.map( ( tab ) => (
						<button
							aria-controls={ `otp-panel-${ tab.id }` }
							aria-selected={ activeTabId === tab.id }
							className="otp-app__tab"
							id={ `otp-tab-${ tab.id }` }
							key={ tab.id }
							onClick={ () => onActivate( tab.id ) }
							onKeyDown={ ( event ) =>
								handleTabKeyDown( event, tab.id )
							}
							ref={ ( element ) => {
								tabRefs.current[ tab.id ] = element;
							} }
							role="tab"
							tabIndex={ activeTabId === tab.id ? 0 : -1 }
							type="button"
						>
							<span
								aria-hidden="true"
								className={ `otp-app__icon otp-app__icon--${ tab.icon }` }
							/>
							{ tab.label }
						</button>
					) ) }
				</div>
			</nav>

		</aside>
	);
}
