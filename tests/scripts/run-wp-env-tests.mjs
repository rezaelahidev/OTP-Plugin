import { spawn } from 'node:child_process';

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npxCommand = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const pageSlug = 'otp-auth-e2e';
const pageContent =
	'[melipayamak_otp_auth] ' +
	'[melipayamak_otp_auth template="snapp" content_width="620" accent_color="#1769aa"]';

function run( command, args, options = {} ) {
	const { capture = false, env = {} } = options;

	return new Promise( ( resolve, reject ) => {
		const child = spawn( command, args, {
			env: { ...process.env, ...env },
			stdio: capture ? [ 'inherit', 'pipe', 'inherit' ] : 'inherit',
			shell: process.platform === 'win32',
		} );
		let output = '';

		if ( capture ) {
			child.stdout.setEncoding( 'utf8' );
			child.stdout.on( 'data', ( chunk ) => {
				output += chunk;
				process.stdout.write( chunk );
			} );
		}

		child.on( 'error', reject );
		child.on( 'close', ( code ) => {
			if ( code === 0 ) {
				resolve( output );
				return;
			}

			reject(
				new Error(
					`${ command } ${ args.join( ' ' ) } exited with code ${ code ?? 'unknown' }.`
				)
			);
		} );
	} );
}

const wpEnv = ( args, options ) =>
	run( npmCommand, [ 'run', 'wp-env', '--', ...args ], options );

let environmentMayBeRunning = false;
let fixtureId = '';

try {
	console.log( '\n[wp-env] Building plugin assets.' );
	await run( npmCommand, [ 'run', 'build' ] );

	console.log( '\n[wp-env] Starting the isolated WordPress environment.' );
	environmentMayBeRunning = true;
	await wpEnv( [ 'start' ] );
	await wpEnv( [ 'reset', 'development' ] );

	console.log( '\n[wp-env] Installing PHP dependencies and running PHP quality checks.' );
	await wpEnv( [
		'run',
		'cli',
		'sh',
		'-lc',
		[
			'plugin_file="$(find /var/www/html/wp-content/plugins -type f -name otp-plugin.php -print -quit)"',
			'test -n "$plugin_file"',
			'plugin_dir="$(dirname "$plugin_file")"',
			'cd "$plugin_dir"',
			'composer update yoast/wp-test-utils --with-dependencies --no-install --no-interaction --prefer-dist --no-progress',
			'composer install --no-interaction --prefer-dist --no-progress',
			'plugin_path="${plugin_file#/var/www/html/wp-content/plugins/}"',
			'wp plugin activate "$plugin_path" --quiet',
			'wp user update admin --role=administrator --user_pass=password',
			`wp eval 'if ( ! shortcode_exists( "melipayamak_otp_auth" ) ) { WP_CLI::error( "Authentication shortcode was not registered by the active plugin." ); }'`,
			'composer phpunit',
			"find includes tests -name '*.php' -print0 | xargs -0 -n1 php -l",
			'vendor/bin/phpcs --standard=phpcs.xml includes/Phone includes/Authentication includes/Frontend includes/Logging includes/Plugin.php otp-plugin.php',
			'composer phpcs',
		].join( ' && ' ),
	] );

	console.log( '\n[wp-env] Creating the temporary frontend test page.' );
	const createdPage = await wpEnv(
		[
			'run',
			'cli',
			'wp',
			'post',
			'create',
			'--post_type=page',
			'--post_status=publish',
			`--post_name=${ pageSlug }`,
			'--post_title=OTP Authentication E2E',
			'--post_content=otp-auth-e2e-fixture',
			'--porcelain',
		],
		{ capture: true }
	);
	fixtureId = createdPage.trim().split( /\\s+/ ).at( -1 ) ?? '';

	if ( ! /^\\d+$/.test( fixtureId ) ) {
		throw new Error( `Could not determine the E2E fixture page ID: ${ createdPage }` );
	}

	const encodedPageContent = Buffer.from( pageContent, 'utf8' ).toString( 'base64' );
	await wpEnv( [
		'run',
		'cli',
		'wp',
		'eval',
		`wp eval 'wp_update_post( array( "ID" => ${ fixtureId }, "post_content" => base64_decode( "${ encodedPageContent }" ) ) );'`,
	] );

	const baseUrl =
		process.env.WP_BASE_URL ??
		`http://localhost:${ process.env.WP_ENV_PORT ?? '8888' }`;

	console.log( '\n[wp-env] Running Playwright against the real WordPress site.' );
	await run(
		npxCommand,
		[ 'playwright', 'test', '--config=playwright.config.ts' ],
		{
			env: {
				WP_BASE_URL: baseUrl,
				WP_ADMIN_USERNAME: process.env.WP_ADMIN_USERNAME ?? 'admin',
				WP_ADMIN_PASSWORD: process.env.WP_ADMIN_PASSWORD ?? 'password',
				WP_E2E_PAGE_ID: fixtureId,
			},
		}
	);

	console.log( '\n[wp-env] All WordPress integration and E2E checks passed.' );
} catch ( error ) {
	console.error( error );
	process.exitCode = 1;
} finally {
	if ( environmentMayBeRunning ) {
		if ( fixtureId ) {
			try {
				console.log( '\n[wp-env] Removing the temporary frontend test page.' );
				await wpEnv( [ 'run', 'cli', 'wp', 'post', 'delete', fixtureId, '--force' ] );
			} catch ( error ) {
				console.error( 'Could not remove the temporary E2E page:', error );
				process.exitCode = 1;
			}
		}

		try {
			console.log( '\n[wp-env] Stopping the isolated WordPress environment.' );
			await wpEnv( [ 'stop' ] );
		} catch ( error ) {
			console.error( 'Could not stop wp-env:', error );
			process.exitCode = 1;
		}
	}
}
