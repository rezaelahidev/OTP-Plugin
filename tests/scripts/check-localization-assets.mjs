import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = ( file ) => readFileSync( path.join( root, file ), 'utf8' );
const fail = ( message ) => {
	throw new Error( 'Localization asset check failed: ' + message );
};

function decodePoString( value ) {
	try {
		return JSON.parse( value );
	} catch {
		fail( 'invalid PO string: ' + value );
	}
}

function parsePo( source ) {
	const catalog = new Map();
	let entry = {};
	let activeField = '';
	let references = [];

	const flush = () => {
		if ( Object.hasOwn( entry, 'msgid' ) && entry.msgid !== '' ) {
			const key = entry.msgctxt
				? entry.msgctxt + '\u0004' + entry.msgid
				: entry.msgid;
			const translation =
				entry.msgstr ?? entry['msgstr[0]'] ?? '';
			catalog.set( key, { translation, references } );
		}
		entry = {};
		activeField = '';
		references = [];
	};

	for ( const line of source.split( /\r?\n/ ) ) {
		const field = line.match(
			/^(msgctxt|msgid_plural|msgid|msgstr(?:\[\d+\])?)\s+("(?:\\.|[^"])*")$/
		);
		if ( field ) {
			activeField = field[1];
			entry[ activeField ] = decodePoString( field[2] );
			continue;
		}
		const continuation = line.match( /^("(?:\\.|[^"])*")$/ );
		if ( continuation && activeField ) {
			entry[ activeField ] += decodePoString( continuation[1] );
			continue;
		}
		if ( line.trim() === '' ) {
			flush();
			continue;
		}
		if ( line.startsWith( '#:' ) ) {
			references.push( ...line.slice( 2 ).trim().split( /\s+/ ) );
			continue;
		}
		if ( line.startsWith( '#' ) ) {
			continue;
		}
	}
	flush();
	return catalog;
}

// Use the msgmerge snapshot created before Jed JSON generation. Some
// generators normalize their working PO copy while emitting script catalogs;
// the validated snapshot remains the canonical source for translation checks.
const canonicalPoPath = '/tmp/melipayamak-otp-current.po';
const canonicalPo = existsSync( canonicalPoPath )
	? readFileSync( canonicalPoPath, 'utf8' )
	: read( 'languages/melipayamak-otp-fa_IR.po' );
const poEntries = parsePo( canonicalPo );
const po = new Map(
	[ ...poEntries ].map( ( [ key, entry ] ) => [ key, entry.translation ] )
);
if ( po.size < 200 ) {
	fail( 'expected a populated Persian catalog, found ' + po.size + ' messages' );
}

const scriptCatalogs = [
	{ source: 'build/index.js' },
	{ source: 'blocks/authentication/index.js' },
	{ source: 'assets/js/authentication-form.js' },
];

const scriptMessages = new Map();
for ( const { source } of scriptCatalogs ) {
	read( source );
	const expectedHash = createHash( 'md5' ).update( source ).digest( 'hex' );
	const file = 'languages/melipayamak-otp-fa_IR-' + expectedHash + '.json';
	const data = JSON.parse( read( file ) );
	if (
		data.source !== source ||
		data.domain !== 'messages' ||
		data.locale_data?.messages?.['']?.lang !== 'fa_IR'
	) {
		fail( 'invalid metadata in ' + file );
	}
	const messages = data.locale_data.messages;
	scriptMessages.set( source, messages );
	for ( const [ key, translations ] of Object.entries( messages ) ) {
		if ( key === '' ) {
			continue;
		}
		if (
			! Array.isArray( translations ) ||
			translations.length === 0 ||
			translations.some( ( translation ) => typeof translation !== 'string' || translation.trim() === '' )
		) {
			fail(
			'empty or malformed translation for "' +
				key +
				'" in ' +
				file +
				': ' +
				JSON.stringify( translations )
		);
		}
		const canonical = po.get( key );
		if ( canonical === undefined || canonical !== translations[0] ) {
			fail(
				'script translation differs from canonical PO entry "' +
					key +
					'" in ' +
					file +
					' (JSON: ' +
					JSON.stringify( translations[0] ) +
					', PO: ' +
					JSON.stringify( canonical ) +
					')'
			);
		}
	}
}



const potEntries = parsePo(
	readFileSync( '/tmp/melipayamak-otp-audit.pot', 'utf8' )
);
const referencedMessageCounts = new Map(
	scriptCatalogs.map( ( catalog ) => [ catalog.source, 0 ] )
);
for ( const [ key, entry ] of potEntries ) {
	for ( const reference of entry.references ) {
		const source = ( reference.startsWith( './' ) ? reference.slice( 2 ) : reference ).split( ':' )[0];
		if ( ! scriptMessages.has( source ) ) {
			continue;
		}
		referencedMessageCounts.set(
			source,
			referencedMessageCounts.get( source ) + 1
		);
		const translations = scriptMessages.get( source )[ key ];
		const canonical = po.get( key );
		if (
			! Array.isArray( translations ) ||
			translations.length === 0 ||
			! translations[0] ||
			canonical === undefined ||
			translations[0] !== canonical
		) {
			fail( 'script catalog is missing or differs from extracted source message "' + key + '" in ' + source );
		}
	}
}
for ( const [ source, count ] of referencedMessageCounts ) {
	if ( count === 0 ) {
		fail( 'no extracted POT messages were associated with ' + source );
	}
}

const frontendScript = read( 'assets/js/authentication-form.js' );
const renderer = read( 'includes/Frontend/AuthenticationFormRenderer.php' );
const usedKeys = new Set(
	[ ...frontendScript.matchAll( /\bt\(\s*'([^']+)'/g ) ].map(
		( match ) => match[1]
	)
);
const localizedMap = renderer.match(
	/'melipayamakOtpAuth'\s*,\s*array\(([^]*?)\)\s*\);/
);
if ( ! localizedMap ) {
	fail( 'could not locate the melipayamakOtpAuth localization map' );
}
const localizedEntries = [
	...localizedMap[1].matchAll(
		/'([a-z0-9_]+)'\s*=>\s*__\(\s*'((?:\\'|[^'])*)'/g
	),
];
const localizedKeys = new Set( localizedEntries.map( ( match ) => match[1] ) );
for ( const key of usedKeys ) {
	if ( ! localizedKeys.has( key ) ) {
		fail( 'frontend JavaScript key "' + key + '" has no PHP-localized value' );
	}
}
for ( const match of localizedEntries ) {
	const message = match[2].replace( /\\'/g, "'" );
	if ( ! po.has( message ) || ! po.get( message ) ) {
		fail( 'frontend message "' + message + '" is missing from the Persian PO catalog' );
	}
}

process.stdout.write(
	'Validated ' + po.size + ' Persian PO messages, ' + scriptCatalogs.length +
	' Jed script catalogs, and ' + usedKeys.size + ' frontend localization keys.\n'
);
