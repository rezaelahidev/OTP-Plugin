import { useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { resolveActiveTabId } from '../tabs';
import { SectionNavigation } from './SectionNavigation';
import { SectionPanels } from './SectionPanels';

type TextDirection = 'ltr' | 'rtl';

type AdminShellProps = {
	direction: TextDirection;
};

export function AdminShell( { direction }: AdminShellProps ) {
	const [ activeTabId, setActiveTabId ] = useState( () =>
		resolveActiveTabId( window.location.hash.slice( 1 ) )
	);
	const [ mobilePanelVisible, setMobilePanelVisible ] = useState( false );
	const backButtonRef = useRef< HTMLButtonElement | null >( null );
	const previousMobilePanelVisible = useRef( mobilePanelVisible );

	useEffect( () => {
		const onHashChange = () => {
			setActiveTabId(
				resolveActiveTabId( window.location.hash.slice( 1 ) )
			);
		};

		window.addEventListener( 'hashchange', onHashChange );
		return () => window.removeEventListener( 'hashchange', onHashChange );
	}, [] );

	useEffect( () => {
		if (
			previousMobilePanelVisible.current !== mobilePanelVisible &&
			mobilePanelVisible
		) {
			backButtonRef.current?.focus();
		}

		previousMobilePanelVisible.current = mobilePanelVisible;
	}, [ mobilePanelVisible ] );

	function activateTab( tabId: string ): void {
		const safeTabId = resolveActiveTabId( tabId );
		setActiveTabId( safeTabId );
		window.history.replaceState( null, '', `#${ safeTabId }` );
		setMobilePanelVisible( true );
	}

	return (
		<div
			className={ `otp-app ${
				mobilePanelVisible ? 'is-mobile-panel' : 'is-mobile-navigation'
			}` }
			dir={ direction }
		>
			<div className="otp-app__layout">
				<SectionNavigation
					activeTabId={ activeTabId }
					mobilePanelVisible={ mobilePanelVisible }
					onActivate={ activateTab }
				/>

				<main className="otp-app__main">
					<button
						className="otp-app__mobile-back"
						onClick={ () => setMobilePanelVisible( false ) }
						ref={ backButtonRef }
						type="button"
					>
						<span aria-hidden="true">
							{ direction === 'rtl' ? '→' : '←' }
						</span>
						{ __( 'Back to sections', 'melipayamak-otp' ) }
					</button>

					<header className="otp-app__page-header">
						<p className="otp-app__eyebrow">
							{ __( 'MeliPayamak OTP', 'melipayamak-otp' ) }
						</p>
						<h1>
							{ __( 'Settings overview', 'melipayamak-otp' ) }
						</h1>
						<p>
							{ __(
								'Explore the planned sections. This screen is a static interface preview.',
								'melipayamak-otp'
							) }
						</p>
					</header>

					<SectionPanels activeTabId={ activeTabId } />
				</main>
			</div>
		</div>
	);
}
