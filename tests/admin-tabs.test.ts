import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

jest.mock( '@wordpress/i18n', () => ( {
	__: ( message: string, domain: string ) => `${ domain }::${ message }`,
} ) );

import {
	getNextTabId,
	resolveActiveTabId,
	TAB_DEFINITIONS,
	TAB_IDS,
} from '../src/admin/tabs';

describe( 'admin shell tab state', () => {
	it( 'contains the ten tabs in the approved order', () => {
		expect( TAB_IDS ).toEqual( [
			'dashboard',
			'general',
			'login-register',
			'security',
			'otp-settings',
			'styles',
			'woocommerce',
			'logs',
			'test',
			'advanced',
		] );
	} );

	it( 'passes every tab label and checklist string through the plugin text domain', () => {
		const strings = TAB_DEFINITIONS.flatMap( ( tab ) => [
			tab.label,
			tab.description,
			...tab.sections.flatMap( ( section ) => [
				section.heading,
				...section.items,
			] ),
		] );

		expect(
			strings.every( ( string ) =>
				string.startsWith( 'melipayamak-otp::' )
			)
		).toBe( true );
	} );

	it( 'uses literal message IDs and text domains for every WordPress translation call', () => {
		const sourceFiles = [
			'../src/admin/tabs.ts',
			'../src/admin/components/AdminShell.tsx',
			'../src/admin/components/SectionNavigation.tsx',
			'../src/admin/components/SectionPanels.tsx',
		];
		const sources = sourceFiles.map( ( file ) =>
			readFileSync( resolve( __dirname, file ), 'utf8' )
		);
		const allCalls = sources.join( '\n' ).match( /__\s*\(/g ) ?? [];
		const literalCalls = sources.flatMap( ( source ) =>
			Array.from(
				source.matchAll(
					/__\s*\(\s*(['"])(.*?)\1\s*,\s*(['"])(.*?)\3\s*\)/gs
				)
			)
		);

		expect( literalCalls ).toHaveLength( allCalls.length );
		expect(
			literalCalls.every( ( call ) => call[ 4 ] === 'melipayamak-otp' )
		).toBe( true );
	} );

	it( 'removes received-SMS presentation from the dashboard', () => {
		const dashboardSource = readFileSync(
			resolve( __dirname, '../src/admin/components/SectionPanels.tsx' ),
			'utf8'
		);
		const tabSource = readFileSync(
			resolve( __dirname, '../src/admin/tabs.ts' ),
			'utf8'
		);

		expect( dashboardSource ).not.toContain( 'SMS received today' );
		expect( tabSource ).not.toContain( 'Today SMS received (counter)' );
		expect( dashboardSource ).not.toContain( 'Credits and entitlements' );
		expect( dashboardSource ).not.toContain( 'Purchased credentials' );
		expect( tabSource ).not.toContain( 'Purchased credentials' );
		expect( dashboardSource ).toContain( 'snapshot.dedicated_lines.items' );
		expect( dashboardSource ).toContain( 'accountOverviewRefreshUrl' );
		expect( dashboardSource ).toContain( "method: 'POST'" );
	} );

	it( 'keeps a valid requested tab', () => {
		expect( resolveActiveTabId( 'styles' ) ).toBe( 'styles' );
	} );

	it( 'falls back to the default tab for missing or unknown state', () => {
		expect( resolveActiveTabId( null ) ).toBe( 'dashboard' );
		expect( resolveActiveTabId( '' ) ).toBe( 'dashboard' );
		expect( resolveActiveTabId( 'not-a-tab' ) ).toBe( 'dashboard' );
	} );

	it( 'wraps keyboard navigation and handles Home and End', () => {
		expect( getNextTabId( 'advanced', 'ArrowDown' ) ).toBe( 'dashboard' );
		expect( getNextTabId( 'dashboard', 'ArrowUp' ) ).toBe( 'advanced' );
		expect( getNextTabId( 'styles', 'Home' ) ).toBe( 'dashboard' );
		expect( getNextTabId( 'dashboard', 'End' ) ).toBe( 'advanced' );
		expect( getNextTabId( 'dashboard', 'Enter' ) ).toBeNull();
		expect( getNextTabId( 'missing', 'ArrowDown' ) ).toBeNull();
	} );
} );
