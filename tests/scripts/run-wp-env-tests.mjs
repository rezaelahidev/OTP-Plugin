import { spawn } from 'node:child_process';

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npxCommand = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const pageSlug = 'otp-auth-e2e';
const pageContent =
	'[melipayamak_otp_auth] ' +
	'[melipayamak_otp_auth template="snapp" content_width="620" accent_color="#1769aa"]';

let pluginDirectory = '';
let pluginSlug = '';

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
					`${command} ${args.join( ' ' )} exited with code ${code ?? 'unknown'}.`
				)
			);
		} );
	} );
}

const wpEnv = ( args, options ) =>
	run( npmCommand, [ 'run', 'wp-env', '--', ...args ], options );

const pluginCommand = ( command, args = [], options ) => {
	if ( ! pluginDirectory ) {
		throw new Error( 'The wp-env plugin mount has not been resolved yet.' );
	}

	return wpEnv(
		[
			'run',
			'cli',
			`--env-cwd=${ pluginDirectory }`,
			command,
			...args,
		],
		options
	);
};

let environmentMayBeRunning = false;
let fixtureId = '';

try {
	console.log( '\n[wp-env] Building the plugin assets.' );
	await run( npmCommand, [ 'run', 'build' ] );

	console.log( '\n[wp-env] Starting the pinned WordPress environment.' );
	environmentMayBeRunning = true;
	await wpEnv( [ 'start' ] );

	console.log( '\n[wp-env] Resetting the isolated development database.' );
	await wpEnv( [ 'reset', 'development' ] );

	console.log( '\n[wp-env] Resolving the plugin mount created from plugins: ["."].' );
	const pluginEntries = await wpEnv(
		[
			'run',
			'cli',
			'sh',
			'-lc',
			'find /var/www/html/wp-content/plugins -mindepth 2 -maxdepth 3 -type f -name otp-plugin.php -print',
		],
		{ capture: true }
	);
	const pluginEntry = pluginEntries
		.split( /\r?\n/ )
		.map( ( line ) => line.trim() )
		.find(
			( line ) =>
				line.startsWith( '/var/www/html/wp-content/plugins/' ) &&
				line.endsWith( '/otp-plugin.php' )
		);

	if ( ! pluginEntry ) {
		throw new Error(
			'wp-env did not mount otp-plugin.php under /var/www/html/wp-content/plugins. ' +
			'Discovered plugin entries:\n' + pluginEntries
		);
	}

	pluginDirectory = pluginEntry
		.slice( '/var/www/html/'.length )
		.slice( 0, -'/otp-plugin.php'.length );
	pluginSlug = pluginDirectory.slice( 'wp-content/plugins/'.length );

	if ( ! /^[a-zA-Z0-9._-]+$/.test( pluginSlug ) ) {
		throw new Error( `Unexpected wp-env plugin directory name: ${ pluginSlug }` );
	}

	const pluginFile = `${ pluginSlug }/otp-plugin.php`;

	console.log( `[wp-env] Resolved plugin directory: ${ pluginDirectory }` );

	console.log( '\n[wp-env] Verifying Composer dependencies and built assets in the mapped plugin directory.' );
	await wpEnv( [
		'run',
		'wordpress',
		'sh',
		'-lc',
		`test -r /var/www/html/${ pluginDirectory }/vendor/autoload.php && test -f /var/www/html/${ pluginDirectory }/build/index.js`,
	] );

	console.log( '\n[wp-env] Ensuring the plugin is active.' );
	await wpEnv( [
		'run',
		'cli',
		'sh',
		'-lc',
		'wp plugin is-active "' + pluginFile + '" || wp plugin activate "' + pluginFile + '"',
	] );
	const adminUsername = process.env.WP_ADMIN_USERNAME ?? 'admin';
	console.log( '\n[wp-env] Ensuring the browser test account has administrator capability.' );
	await wpEnv( [
		'run',
		'cli',
		'wp',
		'user',
		'set-role',
		adminUsername,
		'administrator',
	] );
	const adminRoles = await wpEnv(
		[ 'run', 'cli', 'wp', 'user', 'get', adminUsername, '--field=roles' ],
		{ capture: true }
	);
	console.log( `[wp-env] Browser test account roles: ${ adminRoles.trim() }` );

	const adminMenuDiagnostic = await wpEnv(
		[
			'run',
			'cli',
			'wp',
			'eval',
			`$user = get_user_by( 'login', ${ JSON.stringify( adminUsername ) } ); if ( ! $user ) { exit( 2 ); } wp_set_current_user( $user->ID ); do_action( 'admin_menu' ); global $menu; $registered = false; foreach ( (array) $menu as $item ) { if ( isset( $item[2] ) && 'melipayamak-otp' === $item[2] ) { $registered = true; break; } } echo 'manage_options=' . ( current_user_can( 'manage_options' ) ? 'yes' : 'no' ) . ';menu=' . ( $registered ? 'registered' : 'missing' ) . "\\n";`,
		],
		{ capture: true }
	);
	console.log( `[wp-env] Admin menu diagnostic: ${ adminMenuDiagnostic.trim() }` );
	if ( ! adminMenuDiagnostic.includes( 'manage_options=yes;menu=registered' ) ) {
		throw new Error( 'The admin user lacks manage_options or the plugin admin menu was not registered.' );
	}

	const activeThemeOutput = await wpEnv(
		[ 'run', 'cli', 'wp', 'option', 'get', 'stylesheet' ],
		{ capture: true }
	);
	const activeThemeName = activeThemeOutput
		.split( /\r?\n/ )
		.map( ( line ) => line.trim() )
		.find( ( line ) => /^[a-z0-9][a-z0-9-]*$/i.test( line ) );
	console.log( '[wp-env] Active WordPress theme: ' + ( activeThemeName ?? '(none)' ) );
	if ( ! activeThemeName ) {
		const availableThemes = await wpEnv(
			[ 'run', 'cli', 'wp', 'theme', 'list', '--field=name' ],
			{ capture: true }
		);
		const themeName = availableThemes
			.split( /\r?\n/ )
			.map( ( line ) => line.trim() )
			.find( ( line ) => /^[a-z0-9][a-z0-9-]*$/i.test( line ) );
		if ( ! themeName ) {
			throw new Error( 'The wp-env installation has no available theme for frontend rendering.' );
		}
		await wpEnv( [ 'run', 'cli', 'wp', 'theme', 'activate', themeName ] );
	}
	console.log( '\n[wp-env] Verifying plugin bootstrap in the development environment.' );
	await wpEnv( [
		'run',
		'cli',
		'wp',
		'eval',
		'if ( ! shortcode_exists( "melipayamak_otp_auth" ) ) { fwrite( STDERR, "The OTP plugin is active but its authentication shortcode was not registered.\\n" ); exit( 1 ); } echo "Authentication shortcode is registered.\\n";',
	] );
	const renderedShortcode = await wpEnv(
		[
			'run',
			'cli',
			'wp',
			'eval',
			'echo do_shortcode( "[melipayamak_otp_auth]" );',
		],
		{ capture: true }
	);
	if ( ! renderedShortcode.includes( 'mp-otp-auth' ) ) {
		throw new Error(
			'The shortcode is registered but does not render the authentication form in the CLI runtime. ' +
			'Output:\\n' + renderedShortcode.slice( -2400 )
		);
	}
	console.log( '[wp-env] Shortcode renderer returned the expected authentication markup.' );

	console.log( '\n[wp-env] Verifying plugin activation and shortcode registration in the actual web-server container.' );
	const phpPluginFile = JSON.stringify( pluginFile );
	await wpEnv( [
		'run',
		'wordpress',
		'php',
		'-r',
		`require "/var/www/html/wp-load.php"; $plugin = ${ phpPluginFile }; $active = (array) get_option( "active_plugins", array() ); if ( ! in_array( $plugin, $active, true ) ) { fwrite( STDERR, "The web-server WordPress database does not list the OTP plugin as active. Active plugins: " . implode( ", ", $active ) . "\\n" ); exit( 1 ); } if ( ! shortcode_exists( "melipayamak_otp_auth" ) ) { fwrite( STDERR, "The web-server WordPress runtime did not register melipayamak_otp_auth.\\n" ); exit( 1 ); } echo "Web-server runtime has the OTP plugin active and the authentication shortcode registered.\\n";`,
	] );

	console.log( '\\n[wp-env] Verifying plugin bootstrap as the actual HTTP server user.' );
	const wwwDataPhp = `require "/var/www/html/wp-load.php"; $plugin = ${ JSON.stringify( pluginFile ) }; $active = (array) get_option( "active_plugins", array() ); if ( ! in_array( $plugin, $active, true ) ) { fwrite( STDERR, "www-data cannot load the active OTP plugin.\\n" ); exit( 1 ); } if ( ! shortcode_exists( "melipayamak_otp_auth" ) ) { fwrite( STDERR, "www-data did not register the authentication shortcode.\\n" ); exit( 1 ); } $user = get_user_by( "login", ${ JSON.stringify( adminUsername ) } ); wp_set_current_user( $user->ID ); do_action( "admin_menu" ); global $menu; $registered = false; foreach ( (array) $menu as $item ) { if ( isset( $item[2] ) && "melipayamak-otp" === $item[2] ) { $registered = true; break; } } if ( ! current_user_can( "manage_options" ) || ! $registered ) { fwrite( STDERR, "www-data runtime cannot access the plugin admin menu.\\n" ); exit( 1 ); } echo "www-data can load the plugin, render its shortcode, and register its admin page.\\n";`;
	await wpEnv( [
		'run',
		'wordpress',
		'su',
		'-s',
		'/bin/sh',
		'-c',
		`php -r '${ wwwDataPhp }'`,
		'www-data',
	] );
	console.log( '\n[wp-env] Running isolated unit and real WordPress integration tests.' );
	await pluginCommand( 'composer', [ 'phpunit' ] );

	console.log( '\n[wp-env] Checking PHP syntax.' );
	await pluginCommand( 'sh', [
		'-lc',
		"find includes tests -name '*.php' -print0 | xargs -0 -n1 php -l",
	] );

	console.log( '\n[wp-env] Running scoped and repository-wide WordPress coding standards.' );
	await pluginCommand( 'vendor/bin/phpcs', [
		'--standard=phpcs.xml',
		'includes/Phone',
		'includes/Authentication',
		'includes/Frontend',
		'includes/Logging',
		'includes/Plugin.php',
		'otp-plugin.php',
	] );
	await pluginCommand( 'composer', [ 'phpcs' ] );

	console.log( '\n[wp-env] Creating a deterministic shortcode page fixture.' );
	const existingIds = await wpEnv(
		[
			'run',
			'cli',
			'wp',
			'post',
			'list',
			'--post_type=page',
			`--name=${ pageSlug }`,
			'--field=ID',
		],
		{ capture: true }
	);
	const existingId = existingIds.trim().split( /\s+/ ).find( ( value ) => /^\d+$/.test( value ) );

	if ( existingId ) {
		fixtureId = existingId;
		await wpEnv( [
			'run',
			'cli',
			'wp',
			'post',
			'update',
			fixtureId,
			'--post_status=publish',
			`--post_content=${ pageContent }`,
		] );
	} else {
		const created = await wpEnv(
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
				`--post_content=${ pageContent }`,
				'--porcelain',
			],
			{ capture: true }
		);
		fixtureId = created.trim().split( /\s+/ ).filter( ( value ) => /^\d+$/.test( value ) ).at( -1 ) ?? '';
	}

	if ( ! fixtureId ) {
		throw new Error( 'wp-env could not create or identify the frontend E2E page.' );
	}

	const fixtureContent = await wpEnv(
		[ 'run', 'cli', 'wp', 'post', 'get', fixtureId, '--field=post_content' ],
		{ capture: true }
	);
	const shortcodeOccurrences = fixtureContent.split( '[melipayamak_otp_auth' ).length - 1;
	if ( 2 !== shortcodeOccurrences ) {
		throw new Error(
			`The frontend fixture should contain two authentication shortcodes; found ${ shortcodeOccurrences }. Content:\\n` +
			fixtureContent.slice( -1600 )
		);
	}
	const port = process.env.WP_ENV_PORT ?? '8888';
	const baseUrl = process.env.WP_BASE_URL ?? `http://localhost:${ port }`;

	console.log( '\n[wp-env] Running Playwright against the real WordPress site.' );
	await run(
		npxCommand,
		[ 'playwright', 'test', '--config=playwright.config.ts' ],
		{
			env: {
				WP_BASE_URL: baseUrl,
				WP_ADMIN_USERNAME: adminUsername,
				WP_ADMIN_PASSWORD: process.env.WP_ADMIN_PASSWORD ?? 'password',
				WP_E2E_PAGE_ID: fixtureId,
			},
		}
	);

	console.log( '\n[wp-env] All WordPress integration and browser E2E checks passed.' );
} catch ( error ) {
	console.error( error );
	process.exitCode = 1;
} finally {
	if ( environmentMayBeRunning ) {
		try {
			console.log( '\\n[wp-env] Collecting WordPress runtime diagnostics before shutdown.' );
			await wpEnv( [
				'run',
				'wordpress',
				'sh',
				'-lc',
				'for file in /var/www/html/wp-content/debug.log /var/log/apache2/error.log; do if [ -f "$file" ]; then echo "--- $file ---"; tail -n 100 "$file"; fi; done',
			] );
		} catch ( error ) {
			console.error( 'Could not collect WordPress runtime diagnostics:', error );
		}

		if ( fixtureId ) {
			try {
				console.log( '\n[wp-env] Removing the temporary frontend fixture.' );
				await wpEnv( [ 'run', 'cli', 'wp', 'post', 'delete', fixtureId, '--force' ] );
			} catch ( error ) {
				console.error( 'Could not remove the temporary E2E fixture:', error );
				process.exitCode = 1;
			}
		}

		try {
			console.log( '\n[wp-env] Stopping the isolated environment.' );
			await wpEnv( [ 'stop' ] );
		} catch ( error ) {
			console.error( 'Could not stop wp-env:', error );
			process.exitCode = 1;
		}
	}
}
