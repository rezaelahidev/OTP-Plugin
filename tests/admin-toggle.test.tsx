import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { ToggleControl } from '../src/admin/components/SettingsControls';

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
		expect( input ).toHaveAttribute(
			'aria-describedby',
			'test-toggle-description'
		);
		expect(
			container.querySelector( '.screen-reader-text' )
		).not.toBeInTheDocument();
	} );

	it( 'dispatches exactly one checked change when the visible label is clicked', () => {
		const { input, label, onChange } = renderToggle();

		act( () => label.click() );

		expect( input.checked ).toBe( true );
		expect( onChange ).toHaveBeenCalledTimes( 1 );
		expect( onChange ).toHaveBeenCalledWith( true );
	} );

	it( 'dispatches exactly one checked change when the native switch input is clicked', () => {
		const { input, onChange } = renderToggle();

		act( () => input.click() );

		expect( input.checked ).toBe( true );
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
