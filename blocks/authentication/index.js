( function ( wp ) {
	'use strict';

	if ( ! wp || ! wp.blocks || ! wp.element || ! wp.components || ! wp.blockEditor ) {
		return;
	}

	var el = wp.element.createElement;
	var Fragment = wp.element.Fragment;
	var InspectorControls = wp.blockEditor.InspectorControls;
	var PanelBody = wp.components.PanelBody;
	var SelectControl = wp.components.SelectControl;
	var ServerSideRender = wp.serverSideRender;
	var __ = wp.i18n.__;

	var templateOptions = [
		{ label: __( 'Use site default', 'melipayamak-otp' ), value: '' },
		{ label: __( 'Basic', 'melipayamak-otp' ), value: 'basic' },
		{ label: __( 'Digikala-inspired', 'melipayamak-otp' ), value: 'digikala' },
		{ label: __( 'Snapp-inspired', 'melipayamak-otp' ), value: 'snapp' },
		{ label: __( 'Tapsi-inspired', 'melipayamak-otp' ), value: 'tapsi' },
	];

	wp.blocks.registerBlockType( 'melipayamak-otp/authentication', {
		edit: function ( props ) {
			var preview = ServerSideRender
				? el( ServerSideRender, {
					block: 'melipayamak-otp/authentication',
					attributes: props.attributes,
				} )
				: el( 'p', {}, __( 'The authentication preview is unavailable in this editor context.', 'melipayamak-otp' ) );

			return el(
				Fragment,
				{},
				el(
					InspectorControls,
					{},
					el(
						PanelBody,
						{
							title: __( 'Authentication presentation', 'melipayamak-otp' ),
							initialOpen: true,
						},
						el( SelectControl, {
							label: __( 'Template', 'melipayamak-otp' ),
							value: props.attributes.template || '',
							options: templateOptions,
							onChange: function ( template ) {
								props.setAttributes( { template: template } );
							},
						} )
					)
				),
				preview
			);
		},
		save: function () {
			return null;
		},
	} );
} )( window.wp );
