jest.mock( '@wordpress/i18n', () => ( {
	__: ( message: string ) => message,
} ) );

jest.mock( '@wordpress/components', () => {
	return {
		ColorPicker: jest.fn( () => null ),
		Dropdown: jest.fn( () => null ),
		RadioControl: jest.fn( () => null ),
		RangeControl: jest.fn( () => null ),
	};
} );

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { ToggleControl } from '../src/admin/components/SettingsControls';

let previousActEnvironment: boolean | undefined;

beforeAll( () => {
	const environment = globalThis as typeof globalThis & {
		IS_REACT_ACT_ENVIRONMENT?: boolean;
	};
	previousActEnvironment = environment.IS_REACT_ACT_ENVIRONMENT;
	environment.IS_REACT_ACT_ENVIRONMENT = true;
} );

afterAll( () => {
	const environment = globalThis as typeof globalThis & {
		IS_REACT_ACT_ENVIRONMENT?: boolean;
	};
	if ( previousActEnvironment === undefined ) {
		delete environment.IS_REACT_ACT_ENVIRONMENT;
	} else {
		environment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
	}
} );

describe( 'ToggleControl', () => {
	let container: HTMLDivElement;
	let root: ReturnType< typeof createRoot >;

	function renderToggle( onChange = jest.fn(), disabled = false ) {
		act( () => {
			root.render(
				<ToggleControl
					checked={ false }
					description="A test description."
					disabled={ disabled }
					id="test-toggle"
					label="Enable test feature"
					onChange={ onChange }
				/>
			);
		} );
		return {
			onChange,
			input: container.querySelector( 'input[type="checkbox"]' )!,
			label: container.querySelector( 'label[for="test-toggle"]' )!,
		};
	}

	beforeEach( () => {
		container = document.createElement( 'div' );
		document.body.appendChild( container );
		root = createRoot( container );
	} );

	afterEach( () => {
		act( () => root.unmount() );
		container.remove();
	} );

	it( 'uses the visible label as the checkbox accessible name and describes it', () => {
		const { input, label } = renderToggle();

		expect( label.textContent ).toBe( 'Enable test feature' );
		expect( input.labels ).toHaveLength( 1 );
		expect( input.labels?.[ 0 ] ).toBe( label );
		expect( input.getAttribute( 'aria-describedby' ) ).toBe(
			'test-toggle-description'
		);
		expect(
			container.querySelector( '.screen-reader-text' )
		).toBeNull();
	} );

	it( 'dispatches exactly one checked change when the visible label is clicked', () => {
		const { label, onChange } = renderToggle();

		act( () => label.click() );

		expect( onChange ).toHaveBeenCalledTimes( 1 );
		expect( onChange ).toHaveBeenCalledWith( true );
	} );

	it( 'dispatches exactly one checked change when the native switch input is clicked', () => {
		const { input, onChange } = renderToggle();

		act( () => input.click() );

		expect( onChange ).toHaveBeenCalledTimes( 1 );
		expect( onChange ).toHaveBeenCalledWith( true );
	} );

	it( 'does not activate when disabled', () => {
		const { input, label, onChange } = renderToggle( jest.fn(), true );

		expect( input.disabled ).toBe( true );
		act( () => {
			label.click();
			input.click();
		} );

		expect( onChange ).not.toHaveBeenCalled();
	} );
} );
