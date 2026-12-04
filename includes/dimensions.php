<?php
/**
 * Dimensions: the model's width, height and depth as lines with a label on each, for the block and the
 * WooCommerce popup. The sizes are read from the model in the browser by src/utils/dimensions.js.
 *
 * @package SofticonModelViewer
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The data-dimensions attribute of a viewer that shows its dimensions: the unit, the show/hide button and its strings.
 *
 * @param string $unit   cm, mm, m, in or ft; anything else is cm.
 * @param bool   $button Whether visitors get a button that shows and hides them.
 * @param array  $values Optional sizes in metres for the labels instead of the measured ones (the lines still follow
 *                       the model): width, height and depth, all three above 0, or they are left out.
 * @return string The attribute with a leading space, escaped.
 */
function softicon_model_viewer_dimensions_attr( $unit = 'cm', $button = true, $values = array() ) {
	$data = array(
		'unit'   => in_array( $unit, array( 'cm', 'mm', 'm', 'in', 'ft' ), true ) ? $unit : 'cm',
		'button' => (bool) $button,
		'labels' => array(
			'button' => __( 'Dimensions', 'softicon-model-viewer' ),
			'width'  => __( 'Width', 'softicon-model-viewer' ),
			'height' => __( 'Height', 'softicon-model-viewer' ),
			'depth'  => __( 'Depth', 'softicon-model-viewer' ),
		),
	);

	$sizes = array();
	foreach ( array( 'width', 'height', 'depth' ) as $key ) {
		$size = isset( $values[ $key ] ) && is_numeric( $values[ $key ] ) ? round( (float) $values[ $key ], 6 ) : 0;
		if ( $size > 0 && is_finite( $size ) ) {
			$sizes[ $key ] = $size;
		}
	}
	if ( 3 === count( $sizes ) ) {
		$data['values'] = $sizes;
	}

	return ' data-dimensions="' . esc_attr( wp_json_encode( $data ) ) . '"';
}
