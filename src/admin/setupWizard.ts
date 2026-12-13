export const SETUP_WIZARD_STEPS = [
	'welcome',
	'provider',
	'authentication',
	'appearance',
	'review',
] as const;

export type SetupWizardStep = ( typeof SETUP_WIZARD_STEPS )[ number ];
export type SetupWizardStatus = 'in_progress' | 'skipped' | 'completed';

export interface SetupWizardState {
	status: SetupWizardStatus;
	current_step: SetupWizardStep;
	completed_steps: SetupWizardStep[];
	updated_at: number;
}

export function getSetupWizardStepIndex( step: SetupWizardStep ): number {
	return SETUP_WIZARD_STEPS.indexOf( step );
}

export function getSetupWizardStep(
	step: SetupWizardStep,
	direction: 'next' | 'previous'
): SetupWizardStep {
	const index = getSetupWizardStepIndex( step );
	const nextIndex =
		direction === 'next'
			? Math.min( index + 1, SETUP_WIZARD_STEPS.length - 1 )
			: Math.max( index - 1, 0 );

	return SETUP_WIZARD_STEPS[ nextIndex ];
}

export function normalizeSetupWizardState(
	state: Partial< SetupWizardState > | undefined
): SetupWizardState {
	const currentStep = SETUP_WIZARD_STEPS.includes(
		state?.current_step as SetupWizardStep
	)
		? ( state?.current_step as SetupWizardStep )
		: 'welcome';
	const completedSteps = Array.isArray( state?.completed_steps )
		? SETUP_WIZARD_STEPS.filter(
				( step ) => state.completed_steps?.includes( step )
		  )
		: [];
	const status =
		state?.status === 'in_progress' ||
		state?.status === 'skipped' ||
		state?.status === 'completed'
			? state.status
			: 'skipped';

	return {
		status,
		current_step: currentStep,
		completed_steps: completedSteps,
		updated_at:
			typeof state?.updated_at === 'number' ? state.updated_at : 0,
	};
}
