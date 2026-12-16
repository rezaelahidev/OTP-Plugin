type LogsTablerIconName =
	| 'adjustments-horizontal'
	| 'calendar'
	| 'check'
	| 'chevron-left'
	| 'chevron-right'
	| 'refresh'
	| 'trash';

export function LogsTablerIcon( { name }: { name: LogsTablerIconName } ) {
	return (
		<span
			aria-hidden="true"
			className={ `otp-app__logs-icon otp-app__logs-icon--${ name }` }
		/>
	);
}
