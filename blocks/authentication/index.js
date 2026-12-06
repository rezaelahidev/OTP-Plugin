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

	const iconShapes = {
		'user-round': [
			{ tag: 'circle', attributes: { cx: 12, cy: 8, r: 5 } },
			{
				tag: 'path',
				attributes: { d: 'M20 21a8 8 0 0 0-16 0' },
			},
		],
		image: [
			{
				tag: 'rect',
				attributes: {
					width: 18,
					height: 18,
					x: 3,
					y: 3,
					rx: 2,
					ry: 2,
				},
			},
			{ tag: 'circle', attributes: { cx: 9, cy: 9, r: 2 } },
			{
				tag: 'path',
				attributes: {
					d: 'm21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21',
				},
			},
		],
		'badge-check': [
			{
				tag: 'path',
				attributes: {
					d: 'M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76',
				},
			},
			{
				tag: 'path',
				attributes: { d: 'm16 9-5.5 5.5L8 12' },
			},
		],
		palette: [
			{
				tag: 'path',
				attributes: {
					d: 'M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z',
				},
			},
			{
				tag: 'circle',
				attributes: { cx: 13.5, cy: 6.5, r: 0.5, fill: 'currentColor' },
			},
			{
				tag: 'circle',
				attributes: {
					cx: 17.5,
					cy: 10.5,
					r: 0.5,
					fill: 'currentColor',
				},
			},
			{
				tag: 'circle',
				attributes: { cx: 6.5, cy: 12.5, r: 0.5, fill: 'currentColor' },
			},
			{
				tag: 'circle',
				attributes: { cx: 8.5, cy: 7.5, r: 0.5, fill: 'currentColor' },
			},
		],
		'layout-dashboard': [
			{
				tag: 'rect',
				attributes: { width: 7, height: 9, x: 3, y: 3, rx: 1 },
			},
			{
				tag: 'rect',
				attributes: { width: 7, height: 5, x: 14, y: 3, rx: 1 },
			},
			{
				tag: 'rect',
				attributes: { width: 7, height: 9, x: 14, y: 12, rx: 1 },
			},
			{
				tag: 'rect',
				attributes: { width: 7, height: 5, x: 3, y: 16, rx: 1 },
			},
		],
		type: [
			{ tag: 'path', attributes: { d: 'M12 4v16' } },
			{
				tag: 'path',
				attributes: { d: 'M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2' },
			},
			{ tag: 'path', attributes: { d: 'M9 20h6' } },
		],
		'undo-2': [
			{ tag: 'path', attributes: { d: 'M9 14 4 9l5-5' } },
			{
				tag: 'path',
				attributes: {
					d: 'M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11',
				},
			},
		],
		'rotate-ccw': [
			{
				tag: 'path',
				attributes: {
					d: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8',
				},
			},
			{ tag: 'path', attributes: { d: 'M3 3v5h5' } },
		],
	};

	/**
	 * Returns a locally bundled decorative Lucide SVG icon.
	 *
	 * @param {string} name Icon name.
	 * @return {Object} SVG icon element.
	 */
	function panelIcon( name ) {
		const shapes = iconShapes[ name ] || [];
		return el(
			'svg',
			{
				className: 'otp-auth-block__panel-icon',
				viewBox: '0 0 24 24',
				width: 18,
				height: 18,
				fill: 'none',
				stroke: 'currentColor',
				strokeWidth: 2,
				strokeLinecap: 'round',
				strokeLinejoin: 'round',
				'aria-hidden': true,
				focusable: false,
			},
			...shapes.map( ( shape, index ) =>
				el( shape.tag, { ...shape.attributes, key: index } )
			)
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
