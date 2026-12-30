import { Button } from '@wordpress/components';
import { useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import type { KeyboardEvent } from 'react';
import type { SaveLifecycle } from '../settingsState';

type SaveNotice = { status: 'success' | 'error'; message: string };

type SettingsActionBarProps = {
	activeTabId: string;
	activeTabLabel: string;
	dirty: boolean;
	lifecycle: SaveLifecycle;
	saveDisabled: boolean;
	saveNotice: SaveNotice | null;
	onSave: () => void;
	onResetAll: () => void;
	onResetTab: () => void;
};

export function SettingsActionBar( {
	activeTabId,
	activeTabLabel,
	dirty,
	lifecycle,
	saveDisabled,
	saveNotice,
	onSave,
	onResetAll,
	onResetTab,
}: SettingsActionBarProps ) {
	const [ menuOpen, setMenuOpen ] = useState( false );
	const menuRootRef = useRef< HTMLDivElement | null >( null );
	const triggerRef = useRef< HTMLButtonElement | null >( null );
	const firstItemRef = useRef< HTMLButtonElement | null >( null );
	const focusMenuOnOpenRef = useRef( false );
	const openedByHoverRef = useRef( false );
	const canResetTab = ! [ 'dashboard', 'test' ].includes( activeTabId );

	useEffect( () => {
		if ( ! menuOpen ) {
			return undefined;
		}

		if ( focusMenuOnOpenRef.current ) {
			firstItemRef.current?.focus();
			focusMenuOnOpenRef.current = false;
		}

		const closeOnOutsideInteraction = ( event: Event ) => {
			if (
				event.target instanceof Node &&
				! menuRootRef.current?.contains( event.target )
			) {
				setMenuOpen( false );
			}
		};

		document.addEventListener( 'pointerdown', closeOnOutsideInteraction );
		document.addEventListener( 'focusin', closeOnOutsideInteraction );
		return () => {
			document.removeEventListener(
				'pointerdown',
				closeOnOutsideInteraction
			);
			document.removeEventListener(
				'focusin',
				closeOnOutsideInteraction
			);
		};
	}, [ menuOpen ] );

	function closeMenu( restoreFocus = false ): void {
		openedByHoverRef.current = false;
		setMenuOpen( false );
		if ( restoreFocus ) {
			triggerRef.current?.focus();
		}
	}

	function handleResetMenuMouseEnter(): void {
		if ( ! menuOpen ) {
			openedByHoverRef.current = true;
			setMenuOpen( true );
		}
	}

	function handleResetMenuMouseLeave(): void {
		openedByHoverRef.current = false;
		if ( ! menuRootRef.current?.contains( document.activeElement ) ) {
			setMenuOpen( false );
		}
	}

	function handleResetTriggerClick(): void {
		// Pointer entry opens the menu before click. Keep it open for that first
		// click; subsequent clicks still toggle it normally.
		if ( openedByHoverRef.current ) {
			openedByHoverRef.current = false;
			setMenuOpen( true );
			return;
		}

		setMenuOpen( ( open ) => ! open );
	}

	function handleTriggerKeyDown(
		event: KeyboardEvent< HTMLButtonElement >
	): void {
		if ( event.key === 'Escape' && menuOpen ) {
			event.preventDefault();
			closeMenu( true );
			return;
		}

		if ( event.key === 'ArrowDown' || event.key === 'ArrowUp' ) {
			event.preventDefault();
			focusMenuOnOpenRef.current = true;
			if ( menuOpen ) {
				firstItemRef.current?.focus();
				focusMenuOnOpenRef.current = false;
			} else {
				setMenuOpen( true );
			}
		}
	}

	function handleMenuKeyDown( event: KeyboardEvent< HTMLDivElement > ): void {
		if ( event.key === 'Escape' ) {
			event.preventDefault();
			closeMenu( true );
			return;
		}

		if (
			! [ 'ArrowDown', 'ArrowUp', 'Home', 'End' ].includes( event.key )
		) {
			return;
		}

		event.preventDefault();
		const items = Array.from(
			event.currentTarget.querySelectorAll< HTMLButtonElement >(
				'[role="menuitem"]'
			)
		);
		if ( ! items.length ) {
			return;
		}

		const currentIndex = items.indexOf(
			document.activeElement as HTMLButtonElement
		);
		let nextIndex = currentIndex;

		if ( event.key === 'Home' ) {
			nextIndex = 0;
		} else if ( event.key === 'End' ) {
			nextIndex = items.length - 1;
		} else if ( event.key === 'ArrowDown' ) {
			nextIndex = ( currentIndex + 1 ) % items.length;
		} else {
			nextIndex = ( currentIndex - 1 + items.length ) % items.length;
		}

		items[ nextIndex ]?.focus();
	}

	function handleResetAll(): void {
		closeMenu( true );
		onResetAll();
	}

	function handleResetTab(): void {
		closeMenu( true );
		onResetTab();
	}

	const saveButtonLabel =
		lifecycle === 'saving'
			? __( 'Saving…', 'melipayamak-otp' )
			: __( 'Save settings', 'melipayamak-otp' );

	return (
		<div className="otp-app__action-bar">
			<div className="otp-app__action-controls">
				<div
					className="otp-app__reset-menu"
					ref={ menuRootRef }
					onMouseEnter={ handleResetMenuMouseEnter }
					onMouseLeave={ handleResetMenuMouseLeave }
				>
					<button
						aria-controls="otp-settings-reset-menu"
						aria-expanded={ menuOpen }
						aria-haspopup="menu"
						className="button otp-app__reset-menu-trigger"
						onClick={ handleResetTriggerClick }
						onKeyDown={ handleTriggerKeyDown }
						ref={ triggerRef }
						type="button"
					>
						<span>{ __( 'Reset', 'melipayamak-otp' ) }</span>
						<span
							aria-hidden="true"
							className="otp-app__action-icon otp-app__action-icon--chevron-down"
						/>
					</button>

					{ menuOpen && (
						<div
							aria-label={ __( 'Reset', 'melipayamak-otp' ) }
							className="otp-app__reset-menu-list"
							id="otp-settings-reset-menu"
							onKeyDown={ handleMenuKeyDown }
							role="menu"
						>
							{ canResetTab && (
								<button
									className="otp-app__reset-menu-item otp-app__reset-menu-item--tab"
									onClick={ handleResetTab }
									ref={ firstItemRef }
									role="menuitem"
									type="button"
								>
									<span
										aria-hidden="true"
										className="otp-app__action-icon otp-app__action-icon--refresh"
									/>
									<span>
										{ __( 'Reset', 'melipayamak-otp' ) }{ ' ' }
										{ activeTabLabel }
									</span>
								</button>
							) }
							<button
								className="otp-app__reset-menu-item otp-app__reset-menu-item--all"
								onClick={ handleResetAll }
								ref={ canResetTab ? undefined : firstItemRef }
								role="menuitem"
								type="button"
							>
								<span
									aria-hidden="true"
									className="otp-app__action-icon otp-app__action-icon--refresh-alert"
								/>
								<span>
									{ __( 'Reset all', 'melipayamak-otp' ) }
								</span>
							</button>
						</div>
					) }
				</div>
				<Button
					className={ `button button-primary otp-app__save-button ${
						dirty ? 'is-dirty' : 'is-clean'
					}` }
					variant="primary"
					isBusy={ lifecycle === 'saving' }
					disabled={ saveDisabled }
					onClick={ onSave }
					type="button"
				>
					{ saveButtonLabel }
				</Button>
			</div>

			<div className="otp-app__action-feedback">
				{ saveNotice && (
					<div
						className={ `otp-app__save-feedback is-${ saveNotice.status }` }
						role={
							saveNotice.status === 'error' ? 'alert' : 'status'
						}
						aria-live={
							saveNotice.status === 'error'
								? 'assertive'
								: 'polite'
						}
					>
						<span
							aria-hidden="true"
							className={ `otp-app__action-icon otp-app__action-icon--${ saveNotice.status }` }
						/>
						<span>{ saveNotice.message }</span>
					</div>
				) }
				{ ! saveNotice && lifecycle === 'saving' && (
					<p
						className="otp-app__save-feedback is-saving"
						role="status"
						aria-live="polite"
					>
						{ __( 'Saving settings…', 'melipayamak-otp' ) }
					</p>
				) }
			</div>
		</div>
	);
}
