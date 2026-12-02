( ( wp ) => {
	'use strict';

	if (
		! wp ||
		! wp.blocks ||
		! wp.element ||
		! wp.components ||
		! wp.blockEditor
	) {
		return;
	}

	const el = wp.element.createElement;
	const Fragment = wp.element.Fragment;
	const { InspectorControls, MediaUpload, MediaUploadCheck } =
		wp.blockEditor;
	const {
		PanelBody,
		SelectControl,
		TextControl,
		RangeControl,
		ColorPalette,
		Button,
	} = wp.components;
	const ServerSideRender = wp.serverSideRender;
	const { __ } = wp.i18n;

	const templateOptions = [
		{ label: __( 'Use site default', 'melipayamak-otp' ), value: '' },
		{ label: __( 'Basic', 'melipayamak-otp' ), value: 'basic' },
		{
			label: __( 'Digikala-inspired', 'melipayamak-otp' ),
			value: 'digikala',
		},
		{ label: __( 'Snapp-inspired', 'melipayamak-otp' ), value: 'snapp' },
		{ label: __( 'Tapsi-inspired', 'melipayamak-otp' ), value: 'tapsi' },
	];

	const visibilityOptions = [
		{ label: __( 'Use site default', 'melipayamak-otp' ), value: '' },
		{ label: __( 'Show', 'melipayamak-otp' ), value: 'show' },
		{ label: __( 'Hide', 'melipayamak-otp' ), value: 'hide' },
	];

	const palette = [
		{ name: __( 'Blue', 'melipayamak-otp' ), color: '#1769aa' },
		{ name: __( 'Red', 'melipayamak-otp' ), color: '#e5322a' },
		{ name: __( 'Green', 'melipayamak-otp' ), color: '#16a34a' },
		{ name: __( 'Dark', 'melipayamak-otp' ), color: '#202833' },
		{ name: __( 'White', 'melipayamak-otp' ), color: '#ffffff' },
		{ name: __( 'Light gray', 'melipayamak-otp' ), color: '#f3f4f6' },
	];

	/**
	 * Gutenberg React component for the customizable authentication embed.
	 *
	 * Site-wide authentication policy remains authoritative. These controls
	 * customize only this instance's presentation and branding.
	 *
	 * @param {Object} props Block editor props.
	 * @return {Object} React element tree.
	 */
	function AuthenticationBlockEdit( props ) {
		const attributes = props.attributes;
		const set = ( key, value ) =>
			props.setAttributes( { [ key ]: value } );

		const preview = ServerSideRender
			? el( ServerSideRender, {
					block: 'melipayamak-otp/authentication',
					attributes,
			  } )
			: el(
					'p',
					{},
					__(
						'The authentication preview is unavailable in this editor context.',
						'melipayamak-otp'
					)
			  );

		const settingsInspector = el(
			InspectorControls,
			{ group: 'settings' },
			el(
				PanelBody,
				{
					title: __( 'Authentication settings', 'melipayamak-otp' ),
					initialOpen: true,
				},
				el( SelectControl, {
					label: __( 'Template', 'melipayamak-otp' ),
					help: __(
						'Choose a template or inherit the site-wide template.',
						'melipayamak-otp'
					),
					value: attributes.template || '',
					options: templateOptions,
					onChange: ( value ) => set( 'template', value ),
				} ),
				el( SelectControl, {
					label: __( 'Registration form', 'melipayamak-otp' ),
					help: __(
						'You can hide registration for this instance. The site-wide setting can still disable it globally.',
						'melipayamak-otp'
					),
					value: attributes.registration_visibility || '',
					options: visibilityOptions,
					onChange: ( value ) =>
						set( 'registration_visibility', value ),
				} ),
				el( SelectControl, {
					label: __( 'Logo visibility', 'melipayamak-otp' ),
					help: __(
						'Override the logo visibility configured in plugin settings.',
						'melipayamak-otp'
					),
					value: attributes.logo_visibility || '',
					options: visibilityOptions,
					onChange: ( value ) => set( 'logo_visibility', value ),
				} ),
				MediaUploadCheck
					? el(
							MediaUploadCheck,
							{},
							el( MediaUpload, {
								allowedTypes: [ 'image' ],
								value: attributes.logo_id || 0,
								render: ( media ) =>
									el(
										Button,
										{
											variant: 'secondary',
											onClick: media.open,
										},
										attributes.logo_id
											? __(
												'Replace instance logo',
												'melipayamak-otp'
											  )
											: __(
												'Choose instance logo',
												'melipayamak-otp'
											  )
									),
								onSelect: ( image ) =>
									props.setAttributes( {
										logo_id: image ? image.id : 0,
										logo_visibility: image ? 'show' : '',
									} ),
							} )
						)
					: null,
				attributes.logo_id
					? el(
							Button,
							{
								variant: 'tertiary',
								onClick: () =>
									props.setAttributes( {
										logo_id: 0,
										logo_visibility: '',
									} ),
							},
							__( 'Use site logo', 'melipayamak-otp' )
						)
					: null,
				el( SelectControl, {
					label: __( 'Copyright visibility', 'melipayamak-otp' ),
					help: __(
						'Override the copyright visibility configured in plugin settings.',
						'melipayamak-otp'
					),
					value: attributes.copyright_visibility || '',
					options: visibilityOptions,
					onChange: ( value ) =>
						set( 'copyright_visibility', value ),
				} ),
				el( TextControl, {
					label: __( 'Instance copyright text', 'melipayamak-otp' ),
					help: __(
						'Leave empty to use the site-wide copyright text.',
						'melipayamak-otp'
					),
					value: attributes.copyright_text || '',
					maxLength: 250,
					onChange: ( value ) =>
						set( 'copyright_text', value ),
				} )
			)
		);

		const colorControl = ( key, label, help ) =>
			el(
				Fragment,
				{ key },
				el(
					'p',
					{ className: 'components-base-control__label' },
					label
				),
				el( ColorPalette, {
					colors: palette,
					value: attributes[ key ] || undefined,
					clearable: true,
					onChange: ( value ) => set( key, value || '' ),
				} ),
				help
					? el(
							'p',
							{ className: 'components-base-control__help' },
							help
						)
					: null
			);

		const stylesInspector = el(
			InspectorControls,
			{ group: 'styles' },
			el(
				PanelBody,
				{
					title: __( 'Form appearance', 'melipayamak-otp' ),
					initialOpen: true,
				},
				colorControl(
					'background_color',
					__( 'Background color', 'melipayamak-otp' ),
					__(
						'Leave empty to keep the theme or template background.',
						'melipayamak-otp'
					)
				),
				colorControl(
					'text_color',
					__( 'Text color', 'melipayamak-otp' )
				),
				colorControl(
					'accent_color',
					__( 'Accent and button color', 'melipayamak-otp' )
				),
				colorControl(
					'border_color',
					__( 'Field and border color', 'melipayamak-otp' )
				),
				el( RangeControl, {
					label: __( 'Border radius', 'melipayamak-otp' ),
					help: __(
						'When unchanged, the selected template keeps its own radius.',
						'melipayamak-otp'
					),
					value:
						attributes.border_radius < 0
							? 12
							: attributes.border_radius,
					min: 0,
					max: 40,
					onChange: ( value ) => set( 'border_radius', value ),
				} ),
				el(
					Button,
					{
						variant: 'tertiary',
						onClick: () => set( 'border_radius', -1 ),
					},
					__( 'Use template default radius', 'melipayamak-otp' )
				),
				el( RangeControl, {
					label: __( 'Form width', 'melipayamak-otp' ),
					help: __(
						'Use the button below to inherit the template width.',
						'melipayamak-otp'
					),
					value: attributes.content_width === 0 ? 544 : attributes.content_width,
					min: 280,
					max: 1000,
					step: 10,
					onChange: ( value ) => set( 'content_width', value ),
				} ),
				el(
					Button,
					{
						variant: 'tertiary',
						onClick: () => set( 'content_width', 0 ),
					},
					__( 'Use template width', 'melipayamak-otp' )
				),
				el( RangeControl, {
					label: __( 'Field spacing', 'melipayamak-otp' ),
					value: attributes.spacing,
					min: 8,
					max: 48,
					onChange: ( value ) => set( 'spacing', value ),
				} ),
				el( RangeControl, {
					label: __( 'Base font size', 'melipayamak-otp' ),
					value: attributes.font_size,
					min: 12,
					max: 24,
					onChange: ( value ) => set( 'font_size', value ),
				} ),
				el( SelectControl, {
					label: __( 'Form alignment', 'melipayamak-otp' ),
					value: attributes.alignment || 'center',
					options: [
						{ label: __( 'Left', 'melipayamak-otp' ), value: 'left' },
						{ label: __( 'Center', 'melipayamak-otp' ), value: 'center' },
						{ label: __( 'Right', 'melipayamak-otp' ), value: 'right' },
					],
					onChange: ( value ) => set( 'alignment', value ),
				} )
			)
		);

		return el(
			Fragment,
			{},
			settingsInspector,
			stylesInspector,
			preview
		);
	}

	wp.blocks.registerBlockType( 'melipayamak-otp/authentication', {
		edit: AuthenticationBlockEdit,
		save() {
			return null;
		},
	} );
} )( window.wp );
