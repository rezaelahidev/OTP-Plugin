import { render } from '@wordpress/element';
import { AdminShell } from './components/AdminShell';
import '../../assets/css/admin.css';

const mountNode = document.getElementById( 'otp-plugin-admin-app' );

if ( mountNode ) {
	const direction = mountNode.getAttribute( 'dir' ) === 'rtl' ? 'rtl' : 'ltr';
	render( <AdminShell direction={ direction } />, mountNode );
}
