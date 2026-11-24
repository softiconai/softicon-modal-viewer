<?php
/**
 * "View in your room" on a computer: a QR code that opens the page on a phone, at the model, for the block
 * and the WooCommerce popup. The code is made in the browser by src/utils/ar-qr.js; nothing is sent anywhere.
 *
 * @package SofticonModelViewer
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The data-ar-qr attribute of a viewer with AR: the QR popup's strings, which also turn the QR code on.
 *
 * @return string The attribute with a leading space, escaped, or '' when the softicon_model_viewer_ar_qr filter turns it off.
 */
function softicon_model_viewer_ar_qr_attr() {
	/**
	 * Whether computers get a QR code for "View in your room".
	 *
	 * @param bool $show Default true.
	 */
	if ( ! apply_filters( 'softicon_model_viewer_ar_qr', true ) ) {
		return '';
	}

	$strings = array(
		'title' => __( 'See it in your room', 'softicon-model-viewer' ),
		'text'  => __( 'Point your phone’s camera at this code. This page opens on your phone, ready to place the model in your room.', 'softicon-model-viewer' ),
		'close' => __( 'Close', 'softicon-model-viewer' ),
	);

	return ' data-ar-qr="' . esc_attr( wp_json_encode( $strings ) ) . '"';
}
