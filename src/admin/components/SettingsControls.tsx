import type { ChangeEvent, ReactNode } from 'react';
import { AdminIcon } from './AdminIcon';

type FieldProps = {
	id: string;
	label: string;
	description?: string;
	error?: string;
	children: ReactNode;
};

function descriptionId( id: string, description?: string, error?: string ) {
	const ids = [];
	if ( description ) {
		ids.push( `${ id }-description` );
	}
	if ( error ) {
		ids.push( `${ id }-error` );
	}
	return ids.length ? ids.join( ' ' ) : undefined;
}

export function SettingsField( {
	id,
	label,
	description,
	error,
	children,
}: FieldProps ) {
	return (
		<div className="otp-app__field">
			<label className="otp-app__field-label" htmlFor={ id }>
				{ label }
			</label>
			{ description && (
				<p
					className="otp-app__field-description"
					id={ `${ id }-description` }
				>
					{ description }
				</p>
			) }
			{ children }
			{ error && (
				<p className="otp-app__field-error" id={ `${ id }-error` }>
					{ error }
				</p>
			) }
		</div>
	);
}

type TextControlProps = {
	id: string;
	label: string;
	value: string;
	onChange: ( value: string ) => void;
	description?: string;
	error?: string;
	type?: 'text' | 'email' | 'password' | 'tel' | 'url';
	autoComplete?: string;
	disabled?: boolean;
};

export function TextControl( {
	id,
	label,
	value,
	onChange,
	description,
	error,
	type = 'text',
	autoComplete,
	disabled = false,
}: TextControlProps ) {
	return (
		<SettingsField
			description={ description }
			error={ error }
			id={ id }
			label={ label }
		>
			<input
				aria-describedby={ descriptionId( id, description, error ) }
				aria-invalid={ error ? true : undefined }
				autoComplete={ autoComplete }
				className="otp-app__input"
				disabled={ disabled }
				id={ id }
				onChange={ ( event: ChangeEvent< HTMLInputElement > ) =>
					onChange( event.currentTarget.value )
				}
				type={ type }
				value={ value }
			/>
		</SettingsField>
	);
}

type NumberControlProps = {
	id: string;
	label: string;
	value: number;
	onChange: ( value: number ) => void;
	min: number;
	max: number;
	unit?: string;
	error?: string;
	description?: string;
};

export function NumberControl( {
	id,
	label,
	value,
	onChange,
	min,
	max,
	unit,
	error,
	description,
}: NumberControlProps ) {
	return (
		<SettingsField
			description={ description }
			error={ error }
			id={ id }
			label={ label }
		>
			<div className="otp-app__number-control">
				<input
					aria-describedby={ descriptionId( id, description, error ) }
					aria-invalid={ error ? true : undefined }
					className="otp-app__input"
					id={ id }
					max={ max }
					min={ min }
					onChange={ ( event: ChangeEvent< HTMLInputElement > ) =>
						onChange(
							event.currentTarget.value === ''
								? 0
								: Number( event.currentTarget.value )
						)
					}
					type="number"
					value={ value }
				/>
				{ unit && (
					<span className="otp-app__input-unit">{ unit }</span>
				) }
			</div>
		</SettingsField>
	);
}

type SelectOption = {
	value: string;
	label: string;
};

type SelectControlProps = {
	id: string;
	label: string;
	value: string;
	options: SelectOption[];
	onChange: ( value: string ) => void;
	description?: string;
	error?: string;
	disabled?: boolean;
};

export function SelectControl( {
	id,
	label,
	value,
	options,
	onChange,
	description,
	error,
	disabled = false,
}: SelectControlProps ) {
	return (
		<SettingsField
			description={ description }
			error={ error }
			id={ id }
			label={ label }
		>
			<select
				aria-describedby={ descriptionId( id, description, error ) }
				aria-invalid={ error ? true : undefined }
				className="otp-app__select"
				disabled={ disabled }
				id={ id }
				onChange={ ( event: ChangeEvent< HTMLSelectElement > ) =>
					onChange( event.currentTarget.value )
				}
				value={ value }
			>
				{ options.map( ( option ) => (
					<option key={ option.value } value={ option.value }>
						{ option.label }
					</option>
				) ) }
			</select>
		</SettingsField>
	);
}

type ToggleControlProps = {
	id: string;
	label: string;
	checked: boolean;
	onChange: ( checked: boolean ) => void;
	description?: string;
	disabled?: boolean;
};

export function ToggleControl( {
	id,
	label,
	checked,
	onChange,
	description,
	disabled = false,
}: ToggleControlProps ) {
	const onChangeToggle = ( event: ChangeEvent< HTMLInputElement > ) =>
		onChange( event.currentTarget.checked );

	return (
		<div className="otp-app__toggle-row">
			<div className="otp-app__toggle-copy">
				<label
					aria-disabled={ disabled }
					className="otp-app__toggle-label"
					htmlFor={ id }
				>
					{ label }
				</label>
				{ description && (
					<p
						className="otp-app__field-description"
						id={ `${ id }-description` }
					>
						{ description }
					</p>
				) }
			</div>
			<span className="otp-app__switch">
				<input
					aria-describedby={
						description ? `${ id }-description` : undefined
					}
					checked={ checked }
					disabled={ disabled }
					id={ id }
					onChange={ onChangeToggle }
					type="checkbox"
				/>
				<span className="otp-app__switch-track" aria-hidden="true" />
			</span>
		</div>
	);
}

export function SettingsCard( {
	title,
	description,
	icon,
	wide = false,
	children,
}: {
	title: string;
	description?: string;
	icon?: import( './AdminIcon' ).AdminIconName;
	wide?: boolean;
	children: ReactNode;
} ) {
	return (
		<section
			aria-label={ title }
			className={ `otp-app__card ${ wide ? 'otp-app__card--wide' : '' }` }
		>
			<header className="otp-app__card-header">
				<div className="otp-app__card-title">
					{ icon && <AdminIcon name={ icon } size={ 20 } /> }
					<h3>{ title }</h3>
				</div>
				{ description && (
					<p className="otp-app__card-description">{ description }</p>
				) }
			</header>
			<div className="otp-app__card-body">{ children }</div>
		</section>
	);
}
