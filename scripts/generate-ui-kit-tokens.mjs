#!/usr/bin/env node
/**
 * Generates the plugin's scoped UI Kit token snapshot from the canonical
 * melipayamak-ui-kit/styles/tokens.css file.
 *
 * Usage:
 * node scripts/generate-ui-kit-tokens.mjs <tokens.css> <source-commit-sha> [output.css]
 */

import fs from 'node:fs';
import path from 'node:path';

const [
	sourceFile,
	sourceRevision,
	outputFile = 'assets/css/ui-kit-tokens.css',
] = process.argv.slice( 2 );

if (
	! sourceFile ||
	! sourceRevision ||
	! /^[a-f0-9]{40}$/i.test( sourceRevision )
) {
	console.error(
		'Usage: node scripts/generate-ui-kit-tokens.mjs <tokens.css> <40-character-source-commit-sha> [output.css]'
	);
	process.exit( 1 );
}

const source = fs.readFileSync( sourceFile, 'utf8' );
const rootMatch = source.match( /:root\s*\{([\s\S]*?)\}/ );

if ( ! rootMatch ) {
	throw new Error( 'The source CSS does not contain a :root token block.' );
}

const declarations = [
	...rootMatch[ 1 ].matchAll( /^\s*(--mp-[\w-]+)\s*:\s*([^;]+);\s*$/gm ),
];

if ( declarations.length === 0 ) {
	throw new Error( 'No --mp-* design token declarations were found.' );
}

const names = declarations.map( ( [ , name ] ) => name );
if ( new Set( names ).size !== names.length ) {
	throw new Error( 'The source CSS contains duplicate --mp-* token names.' );
}

const tokenBlock = declarations
	.map( ( [ , name, value ] ) => `\t${ name }: ${ value.trim() };` )
	.join( '\n' );

const output = `/**
 * GENERATED FILE — DO NOT EDIT.
 *
 * Source: rezaelahidev/melipayamak-ui-kit
 * File: styles/tokens.css
 * Revision: ${ sourceRevision }
 * Generator: scripts/generate-ui-kit-tokens.mjs
 *
 * Regenerate with:
 * node scripts/generate-ui-kit-tokens.mjs <path-to-ui-kit>/styles/tokens.css ${ sourceRevision }
 *
 * Only design-token custom properties are included. UI Kit font-face rules,
 * global selectors, and component styles are intentionally excluded.
 */

#otp-plugin-admin-app,
.otp-app__logs-filter-modal,
.otp-app__logs-modal,
.otp-app__reset-modal {
${ tokenBlock }
}
`;

const destination = path.resolve( outputFile );
fs.mkdirSync( path.dirname( destination ), { recursive: true } );
fs.writeFileSync( destination, output );
console.log(
	`Generated ${ declarations.length } UI Kit tokens in ${ destination }`
);
