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

  const { createElement: el, Fragment } = wp.element;
  const { InspectorControls } = wp.blockEditor;
  const { PanelBody, SelectControl } = wp.components;
  const ServerSideRender = wp.serverSideRender;
  const { __ } = wp.i18n;

  const templateOptions = [
    { label: __( 'Use site default', 'melipayamak-otp' ), value: '' },
    { label: __( 'Basic', 'melipayamak-otp' ), value: 'basic' },
    {
      label: __( 'Digikala-inspired', 'melipayamak-otp' ),
      value: 'digikala'
    },
    { label: __( 'Snapp-inspired', 'melipayamak-otp' ), value: 'snapp' },
    { label: __( 'Tapsi-inspired', 'melipayamak-otp' ), value: 'tapsi' }
  ];

  wp.blocks.registerBlockType( 'melipayamak-otp/authentication', {
    edit( props ) {
      const preview = ServerSideRender
        ? el( ServerSideRender, {
            block: 'melipayamak-otp/authentication',
            attributes: props.attributes
          } )
        : el(
            'p',
            {},
            __(
              'The authentication preview is unavailable in this editor context.',
              'melipayamak-otp'
            )
          );

      return el(
        Fragment,
        {},
        el(
          InspectorControls,
          {},
          el(
            PanelBody,
            {
              title: __(
                'Authentication presentation',
                'melipayamak-otp'
              ),
              initialOpen: true
            },
            el( SelectControl, {
              label: __( 'Template', 'melipayamak-otp' ),
              value: props.attributes.template || '',
              options: templateOptions,
              onChange( template ) {
                props.setAttributes( { template } );
              }
            } )
          )
        ),
        preview
      );
    },
    save() {
      return null;
    }
  } );
} )( window.wp );
