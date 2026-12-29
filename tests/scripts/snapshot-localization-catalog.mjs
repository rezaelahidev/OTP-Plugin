import { copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const source = path.resolve( 'languages/melipayamak-otp-fa_IR.po' );
const snapshot = path.join( tmpdir(), 'melipayamak-otp-fa_IR-source.po' );

copyFileSync( source, snapshot );
process.stdout.write( 'Snapshotted the committed Persian PO catalog before localization generation.\\n' );
