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
		{
			label: __( 'Occasion-based (Yalda)', 'melipayamak-otp' ),
			value: 'occasion',
		},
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
	 * Returns a locally bundled Tabler icon for a Gutenberg inspector section.
	 *
	 * @param {string} name Tabler icon filename without its extension.
	 * @return {Object} Decorative icon element.
	 */
	function panelIcon( name ) {
		return el( 'span', {
			className: 'otp-auth-block__panel-icon',
			'data-icon': name,
			'aria-hidden': true,
		} );
	}

	/**
	 * Keeps the Tabler icon inside the PanelBody heading content.
	 *
	 * @param {string} name  Tabler icon filename without its extension.
	 * @param {string} label Translated panel heading.
	 * @return {Object} Panel heading with a decorative icon.
	 */
	function panelTitle( name, label ) {
		return el(
			'span',
			{ className: 'otp-auth-block__panel-title' },
			panelIcon( name ),
			el( 'span', {}, label )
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
		const pages =
			wp.data.useSelect(
				( select ) =>
					select( 'core' ).getEntityRecords( 'postType', 'page', {
						per_page: 100,
						status: 'publish',
					} ),
				[]
			) || [];
		const pageOptions = [
			{ label: __( 'Use site default', 'melipayamak-otp' ), value: '0' },
			...( pages || [] ).map( ( page ) => ( {
				label: page.title.rendered,
				value: String( page.id ),
			} ) ),
		];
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
					title: panelTitle(
						'user',
						__( 'Form and registration', 'melipayamak-otp' )
					),
					initialOpen: true,
					className: 'otp-auth-block__inspector',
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
					title: panelTitle(
						'photo',
						__( 'Logo and branding', 'melipayamak-otp' )
					),
					initialOpen: false,
					className: 'otp-auth-block__inspector',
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
					label: __( 'Logo alignment', 'melipayamak-otp' ),
					value: attributes.logo_alignment || '',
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
					onChange: ( value ) => set( 'logo_alignment', value ),
				} ),
				el( TextControl, {
					label: __( 'Instance site name', 'melipayamak-otp' ),
					help: __(
						'Leave empty to inherit the site-wide name.',
						'melipayamak-otp'
					),
					value: attributes.site_name || '',
					maxLength: 100,
					onChange: ( value ) => set( 'site_name', value ),
				} ),
				el( SelectControl, {
					label: __( 'Site-name position', 'melipayamak-otp' ),
					value: attributes.site_name_position || '',
					options: [
						{
							label: __( 'Use site default', 'melipayamak-otp' ),
							value: '',
						},
						{
							label: __( 'Before logo', 'melipayamak-otp' ),
							value: 'before',
						},
						{
							label: __( 'After logo', 'melipayamak-otp' ),
							value: 'after',
						},
						{
							label: __( 'Above logo', 'melipayamak-otp' ),
							value: 'above',
						},
						{
							label: __( 'Below logo', 'melipayamak-otp' ),
							value: 'below',
						},
					],
					onChange: ( value ) => set( 'site_name_position', value ),
				} ),
				el( SelectControl, {
					label: __( 'Terms and conditions page', 'melipayamak-otp' ),
					value: String( attributes.terms_page_id || 0 ),
					options: pageOptions,
					onChange: ( value ) =>
						set( 'terms_page_id', Number( value ) || 0 ),
				} )
			),
			el(
				PanelBody,
				{
					title: panelTitle(
						'file-text',
						__( 'Copyright and attribution', 'melipayamak-otp' )
					),
					initialOpen: false,
					className: 'otp-auth-block__inspector',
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
					title: panelTitle(
						'palette',
						__( 'Colors', 'melipayamak-otp' )
					),
					initialOpen: true,
					className: 'otp-auth-block__inspector',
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
					title: panelTitle(
						'layout-dashboard',
						__( 'Layout and shape', 'melipayamak-otp' )
					),
					initialOpen: false,
					className: 'otp-auth-block__inspector',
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
					title: panelTitle(
						'typography',
						__( 'Typography and spacing', 'melipayamak-otp' )
					),
					initialOpen: false,
					className: 'otp-auth-block__inspector',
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
