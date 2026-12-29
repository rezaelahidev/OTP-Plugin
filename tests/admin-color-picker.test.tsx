jest.mock( '@wordpress/i18n', () => ( {
	__: ( message: string ) => message,
} ) );

jest.mock( '@wordpress/components', () => ( {
	ColorPicker: jest.fn( () => null ),
} ) );

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { ColorPicker } from '@wordpress/components';
import { ColorPickerControl } from '../src/admin/components/SettingsControls';

const mockedColorPicker = jest.mocked( ColorPicker );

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

describe( 'ColorPickerControl', () => {
	let container: HTMLDivElement;
	let root: ReturnType< typeof createRoot >;

	function renderControl(
		value = '',
		onChange = jest.fn(),
		error?: string
	) {
		act( () => {
			root.render(
				<ColorPickerControl
					error={ error }
						id="test-color"
						label="Background color"
						onChange={ onChange }
						value={ value }
				/>
			);
		} );

		return {
			onChange,
			trigger: container.querySelector(
				'button#test-color'
			)!,
		};
	}

	beforeEach( () => {
		container = document.createElement( 'div' );
		document.body.appendChild( container );
		root = createRoot( container );
		mockedColorPicker.mockClear();
	} );

	afterEach( () => {
		act( () => root.unmount() );
		container.remove();
	} );

	it( 'keeps an empty color inherited until the picker emits a selected color', () => {
		const { trigger, onChange } = renderControl();

		expect( trigger.textContent ).toContain( '—' );
		expect( trigger.getAttribute( 'aria-expanded' ) ).toBe( 'false' );
		expect( mockedColorPicker ).not.toHaveBeenCalled();
		expect( onChange ).not.toHaveBeenCalled();

		act( () => trigger.click() );

		expect( trigger.getAttribute( 'aria-expanded' ) ).toBe( 'true' );
		expect( mockedColorPicker ).toHaveBeenCalledTimes( 1 );
		const pickerProps = mockedColorPicker.mock.calls[ 0 ][ 0 ];
		expect( pickerProps.color ).toBeUndefined();
		expect( pickerProps.enableAlpha ).toBe( false );
		expect( pickerProps.copyFormat ).toBe( 'hex' );
		expect( onChange ).not.toHaveBeenCalled();

		act( () => pickerProps.onChange?.( '#ABCDEF' ) );

		expect( onChange ).toHaveBeenCalledTimes( 1 );
		expect( onChange ).toHaveBeenCalledWith( '#abcdef' );
	} );

	it( 'passes an explicit saved color to the picker and can reset it to inheritance', () => {
		const { trigger, onChange } = renderControl( '#123456' );

		act( () => trigger.click() );

		const pickerProps = mockedColorPicker.mock.calls[ 0 ][ 0 ];
		expect( pickerProps.color ).toBe( '#123456' );

		const resetButton = container.querySelector(
			'.otp-app__color-reset'
		) as HTMLButtonElement;
		expect( resetButton.textContent ).toBe( 'Reset' );

		act( () => resetButton.click() );

		expect( onChange ).toHaveBeenCalledTimes( 1 );
		expect( onChange ).toHaveBeenCalledWith( '' );
		expect( trigger.getAttribute( 'aria-expanded' ) ).toBe( 'false' );
	} );

	it( 'associates the color trigger with its validation error', () => {
		const { trigger } = renderControl( '', jest.fn(), 'Invalid color.' );

		expect( trigger.getAttribute( 'aria-invalid' ) ).toBe( 'true' );
		expect( trigger.getAttribute( 'aria-describedby' ) ).toBe(
			'test-color-error'
		);
		expect(
			container.querySelector( '#test-color-error' )?.textContent
		).toBe( 'Invalid color.' );
	} );

	it( 'ignores color formats outside the existing hexadecimal contract', () => {
		const { trigger, onChange } = renderControl();

		act( () => trigger.click() );
		const pickerProps = mockedColorPicker.mock.calls[ 0 ][ 0 ];

		act( () => pickerProps.onChange?.( 'rgba(0, 0, 0, 0.5)' ) );

		expect( onChange ).not.toHaveBeenCalled();
	} );
} );
