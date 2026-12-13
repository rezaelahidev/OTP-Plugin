import {
	getSetupWizardStep,
	getSetupWizardStepIndex,
	normalizeSetupWizardState,
	SETUP_WIZARD_STEPS,
} from '../src/admin/setupWizard';

describe( 'setup wizard state contract', () => {
	it( 'defines the shared five-step onboarding sequence', () => {
		expect( SETUP_WIZARD_STEPS ).toEqual( [
			'welcome',
			'provider',
			'authentication',
			'appearance',
			'review',
		] );
	} );

	it( 'moves between steps without leaving the supported range', () => {
		expect( getSetupWizardStep( 'welcome', 'previous' ) ).toBe( 'welcome' );
		expect( getSetupWizardStep( 'welcome', 'next' ) ).toBe( 'provider' );
		expect( getSetupWizardStep( 'review', 'next' ) ).toBe( 'review' );
		expect( getSetupWizardStep( 'review', 'previous' ) ).toBe( 'appearance' );
		expect( getSetupWizardStepIndex( 'authentication' ) ).toBe( 2 );
	} );

	it( 'normalizes invalid persisted state without trusting unsupported values', () => {
		expect(
			normalizeSetupWizardState( {
				status: 'unknown' as never,
				current_step: 'credentials' as never,
				completed_steps: [ 'welcome', 'credentials' as never ],
				updated_at: 'yesterday' as never,
			} )
		).toEqual( {
			status: 'skipped',
			current_step: 'welcome',
			completed_steps: [ 'welcome' ],
			updated_at: 0,
		} );
	} );

	it( 'keeps only valid completed steps in the canonical sequence', () => {
		expect(
			normalizeSetupWizardState( {
				status: 'in_progress',
				current_step: 'appearance',
				completed_steps: [ 'review', 'provider', 'welcome' ],
				updated_at: 123,
			} ).completed_steps
		).toEqual( [ 'welcome', 'provider', 'review' ] );
	} );
} );
