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
	const { InspectorControls, MediaUpload, MediaUploadCheck } = wp.blockEditor;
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

	const iconPaths = {
		'user-round': [
			'M20 21a8 8 0 0 0-16 0',
			'M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z',
		],
		image: [ 'M3 3h18v18H3z', 'm21 15-5-5L5 21', 'M8.5 8.5h.01' ],
		'badge-check': [
			'm12 3 2.2 1.3 2.6-.1 1.3 2.2 2.2 1.3-.1 2.6L21.5 12l-1.3 2.2.1 2.6-2.2 1.3-1.3 2.2-2.6-.1L12 21.5l-2.2-1.3-2.6.1-1.3-2.2-2.2-1.3.1-2.6L2.5 12l1.3-2.2-.1-2.6 2.2-1.3 1.3-2.2 2.6.1Z',
			'm8 12 2.5 2.5L16 9',
		],
		palette: [
			'M12 22a10 10 0 1 1 10-10c0 1.7-1.3 3-3 3h-1.8a1.2 1.2 0 0 0-.9 2c.4.5.7 1 .7 1.6A3.4 3.4 0 0 1 14 22Z',
			'M13.5 6.5h.01',
			'M17.5 10.5h.01',
			'M8.5 7.5h.01',
			'M6.5 12.5h.01',
		],
		'layout-dashboard': [
			'M3 3h8v8H3z',
			'M13 3h8v5h-8z',
			'M13 10h8v11h-8z',
			'M3 13h8v8H3z',
		],
		type: [ 'M4 7V4h16v3', 'M9 20h6', 'M12 4v16' ],
		send: [ 'm22 2-7 20-4-9-9-4Z', 'M22 2 11 13' ],
		'rotate-ccw': [
			'M3 7v6h6',
			'M3.5 13a9 9 0 1 0 2.1-6.1L3 13',
		],
		'undo-2': [
			'M9 14 4 9l5-5',
			'M4 9h10a6 6 0 0 1 0 12h-2',
		],
	};

	/**
	 * Returns a locally defined decorative SVG icon.
	 *
	 * @param {string} name Icon name.
	 * @return {Object} SVG icon element.
	 */
	function panelIcon( name ) {
		const paths = iconPaths[ name ] || [];
		return el(
			'svg',
			{
				className: 'otp-auth-block__panel-icon',
				viewBox: '0 0 24 24',
				width: 18,
				height: 18,
				fill: 'none',
				stroke: 'currentColor',
				strokeWidth: 1.8,
				strokeLinecap: 'round',
				strokeLinejoin: 'round',
				'aria-hidden': true,
				focusable: false,
			},
			...paths.map( ( d ) => el( 'path', { d, key: d } ) )
		);
	}

	function colorControl( attributes, set, key, label, help ) {
		return el(
			'div',
			{ className: 'otp-auth-block__color-control', key },
			el( 'p', { className: 'components-base-control__label' }, label ),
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
	}

	function AuthenticationBlockEdit( props ) {
		const attributes = props.attributes;
		const blockProps = wp.blockEditor.useBlockProps( {
			className: 'otp-auth-block',
		} );
		const set = ( key, value ) => props.setAttributes( { [ key ]: value } );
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
					title: __( 'Form and registration', 'melipayamak-otp' ),
					icon: panelIcon( 'user-round' ),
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
						'You can hide registration here. The site-wide setting can still disable it globally.',
						'melipayamak-otp'
					),
					value: attributes.registration_visibility || '',
					options: visibilityOptions,
					onChange: ( value ) =>
						set( 'registration_visibility', value ),
				} )
			),
			el(
				PanelBody,
				{
					title: __( 'Logo and branding', 'melipayamak-otp' ),
					icon: panelIcon( 'image' ),
					initialOpen: false,
				},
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
								onSelect: ( media ) =>
									props.setAttributes( {
										logo_id: media ? media.id : 0,
										logo_visibility: media ? 'show' : '',
									} ),
								render: ( media ) =>
									el(
										Button,
										{
											variant: 'secondary',
											icon: panelIcon( 'image' ),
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
							} )
					  )
					: null,
				attributes.logo_id
					? el(
							Button,
							{
								variant: 'tertiary',
								icon: panelIcon( 'undo-2' ),
								onClick: () =>
									props.setAttributes( {
										logo_id: 0,
										logo_visibility: '',
									} ),
							},
							__( 'Use site logo', 'melipayamak-otp' )
					  )
					: null
			),
			el(
				PanelBody,
				{
					title: __( 'Copyright and attribution', 'melipayamak-otp' ),
					icon: panelIcon( 'badge-check' ),
					initialOpen: false,
				},
				el( SelectControl, {
					label: __( 'Copyright visibility', 'melipayamak-otp' ),
					value: attributes.copyright_visibility || '',
					options: visibilityOptions,
					onChange: ( value ) => set( 'copyright_visibility', value ),
				} ),
				el( TextControl, {
					label: __( 'Instance copyright text', 'melipayamak-otp' ),
					help: __(
						'Leave empty to use the site-wide copyright text.',
						'melipayamak-otp'
					),
					value: attributes.copyright_text || '',
					maxLength: 250,
					onChange: ( value ) => set( 'copyright_text', value ),
				} )
			)
		);

		const stylesInspector = el(
			InspectorControls,
			{ group: 'styles' },
			el(
				PanelBody,
				{
					title: __( 'Colors', 'melipayamak-otp' ),
					icon: panelIcon( 'palette' ),
					initialOpen: true,
				},
				colorControl(
					attributes,
					set,
					'background_color',
					__( 'Background color', 'melipayamak-otp' ),
					__(
						'Clear to inherit the theme or template background.',
						'melipayamak-otp'
					)
				),
				colorControl(
					attributes,
					set,
					'text_color',
					__( 'Text color', 'melipayamak-otp' )
				),
				colorControl(
					attributes,
					set,
					'accent_color',
					__( 'Accent and button color', 'melipayamak-otp' )
				),
				colorControl(
					attributes,
					set,
					'border_color',
					__( 'Field and border color', 'melipayamak-otp' )
				)
			),
			el(
				PanelBody,
				{
					title: __( 'Layout and shape', 'melipayamak-otp' ),
					icon: panelIcon( 'layout-dashboard' ),
					initialOpen: false,
				},
				el( RangeControl, {
					label: __( 'Border radius', 'melipayamak-otp' ),
					help: __(
						'The template radius is used when this value is reset.',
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
				el( Button, {
					variant: 'tertiary',
					icon: panelIcon( 'rotate-ccw' ),
					onClick: () => set( 'border_radius', -1 ),
					children: __(
						'Use template default radius',
						'melipayamak-otp'
					),
				} ),
				el( RangeControl, {
					label: __( 'Form width', 'melipayamak-otp' ),
					value:
						attributes.content_width === 0
							? 544
							: attributes.content_width,
					min: 280,
					max: 1000,
					step: 10,
					onChange: ( value ) => set( 'content_width', value ),
				} ),
				el( Button, {
					variant: 'tertiary',
					icon: panelIcon( 'rotate-ccw' ),
					onClick: () => set( 'content_width', 0 ),
					children: __( 'Use template width', 'melipayamak-otp' ),
				} ),
				el( SelectControl, {
					label: __( 'Form alignment', 'melipayamak-otp' ),
					value: attributes.alignment || '',
					options: [
						{
							label: __( 'Use site default', 'melipayamak-otp' ),
							value: '',
						},
						{
							label: __( 'Left', 'melipayamak-otp' ),
							value: 'left',
						},
						{
							label: __( 'Center', 'melipayamak-otp' ),
							value: 'center',
						},
						{
							label: __( 'Right', 'melipayamak-otp' ),
							value: 'right',
						},
					],
					onChange: ( value ) => set( 'alignment', value ),
				} )
			),
			el(
				PanelBody,
				{
					title: __( 'Typography and spacing', 'melipayamak-otp' ),
					icon: panelIcon( 'type' ),
					initialOpen: false,
				},
				el( RangeControl, {
					label: __( 'Field spacing', 'melipayamak-otp' ),
					value: attributes.spacing || 16,
					min: 8,
					max: 48,
					onChange: ( value ) => set( 'spacing', value ),
				} ),
				el( Button, {
					variant: 'tertiary',
					icon: panelIcon( 'rotate-ccw' ),
					onClick: () => set( 'spacing', 0 ),
					children: __(
						'Use site default spacing',
						'melipayamak-otp'
					),
				} ),
				el( RangeControl, {
					label: __( 'Base font size', 'melipayamak-otp' ),
					value: attributes.font_size || 16,
					min: 12,
					max: 24,
					onChange: ( value ) => set( 'font_size', value ),
				} ),
				el( Button, {
					variant: 'tertiary',
					icon: panelIcon( 'rotate-ccw' ),
					onClick: () => set( 'font_size', 0 ),
					children: __(
						'Use site default font size',
						'melipayamak-otp'
					),
				} )
			)
		);

		return el(
			'div',
			blockProps,
			settingsInspector,
			stylesInspector,
			el(
				'div',
				{
					className: 'otp-auth-block__preview',
					'aria-hidden': true,
					inert: '',
				},
				preview
			)
		);
	}

	wp.blocks.registerBlockType( 'melipayamak-otp/authentication', {
		edit: AuthenticationBlockEdit,
		save() {
			return null;
		},
	} );
} )( window.wp );
