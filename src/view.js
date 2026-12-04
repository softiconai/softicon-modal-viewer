// the block on the page: its animation and play/pause button, full screen, color buttons, dimensions and the AR QR code
// listens on the document, so viewers added later (Elementor's preview, a popup) work too
import { setupArQr } from './utils/ar-qr';
import { addDimensions, readDimensions } from './utils/dimensions';

const VIEWER = '.wp-block-softicon-model-viewer model-viewer';

setupArQr();

// material variants: a button for each, built once the model has loaded and its variants are known
const addVariantButtons = viewer => {
	const variants = viewer.availableVariants || [];
	if (!viewer.hasAttribute('data-variant-buttons') || !variants.length || viewer.querySelector(':scope > .softicon-model-viewer__variants')) {
		return;
	}
	const group = document.createElement('div');
	group.className = 'softicon-model-viewer__variants';
	group.setAttribute('role', 'group');
	group.setAttribute('aria-label', viewer.dataset.variantButtons);
	const mark = () => group.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', button.dataset.variant === viewer.variantName ? 'true' : 'false'));
	variants.forEach(name => {
		const button = document.createElement('button');
		button.type = 'button';
		button.dataset.variant = name;
		button.textContent = name;
		button.addEventListener('click', event => {
			event.stopPropagation();
			viewer.variantName = name;
			mark();
		});
		group.appendChild(button);
	});
	mark();
	viewer.appendChild(group);
};

// full screen: the whole figure, so hotspots and buttons come along; hidden where the browser cannot (iPhone)
const fullscreenOf = viewer => viewer.querySelector(':scope > .softicon-model-viewer__fullscreen');
const canFullscreen = document.fullscreenEnabled || document.webkitFullscreenEnabled;
document.querySelectorAll(VIEWER).forEach(viewer => {
	const button = fullscreenOf(viewer);
	if (button && canFullscreen) {
		button.hidden = false;
	}
});

const onFullscreen = () => {
	const current = document.fullscreenElement || document.webkitFullscreenElement;
	document.querySelectorAll('.softicon-model-viewer__fullscreen').forEach(button => {
		const on = !!current && current.contains(button);
		button.classList.toggle('is-fullscreen', on);
		button.setAttribute('aria-label', button.dataset[on ? 'labelExit' : 'labelEnter']);
	});
};
document.addEventListener('fullscreenchange', onFullscreen);
document.addEventListener('webkitfullscreenchange', onFullscreen);

document.addEventListener('click', event => {
	const button = event.target instanceof Element ? event.target.closest('.softicon-model-viewer__fullscreen') : null;
	const figure = button?.closest('.wp-block-softicon-model-viewer');
	if (!figure) {
		return;
	}
	event.stopPropagation();
	if (document.fullscreenElement || document.webkitFullscreenElement) {
		(document.exitFullscreen || document.webkitExitFullscreen).call(document);
	} else {
		(figure.requestFullscreen || figure.webkitRequestFullscreen).call(figure);
	}
});

const buttonOf = viewer => viewer.querySelector(':scope > .softicon-model-viewer__play');

const play = viewer => viewer.play(viewer.hasAttribute('data-animation-once') ? { repetitions: 1 } : undefined);

const show = (viewer, playing) => {
	const button = buttonOf(viewer);
	if (button) {
		button.classList.toggle('is-playing', playing);
		button.setAttribute('aria-label', button.dataset[playing ? 'labelPause' : 'labelPlay']);
	}
};

const ready = viewer => {
	addVariantButtons(viewer);
	// width, height and depth, only when the block turns them on; measured again on each load by addDimensions
	if (viewer.hasAttribute('data-dimensions')) {
		addDimensions(viewer, readDimensions(viewer));
	}
	// a viewer added after this script ran (Elementor's preview)
	if (fullscreenOf(viewer) && canFullscreen) {
		fullscreenOf(viewer).hidden = false;
	}
	// a model without animations keeps its button hidden
	if (!viewer.availableAnimations?.length) {
		return;
	}
	const button = buttonOf(viewer);
	if (button) {
		button.hidden = false;
	}
	if (viewer.hasAttribute('data-animation-autoplay')) {
		play(viewer);
	}
	show(viewer, !viewer.paused);
};

// model-viewer's events do not bubble, so they are caught on the way down
const on = (type, callback) => document.addEventListener(type, event => {
	if (event.target instanceof Element && event.target.matches(VIEWER)) {
		callback(event.target);
	}
}, true);

on('load', ready);
on('play', viewer => show(viewer, true));
on('pause', viewer => show(viewer, false));
on('finished', viewer => show(viewer, false));

document.addEventListener('click', event => {
	const button = event.target instanceof Element ? event.target.closest('.softicon-model-viewer__play') : null;
	const viewer = button?.closest(VIEWER);
	if (!viewer) {
		return;
	}
	if (button.classList.contains('is-playing')) {
		viewer.pause();
	} else {
		play(viewer);
	}
});

// a model that finished loading before this script ran
document.querySelectorAll(VIEWER).forEach(viewer => viewer.loaded && ready(viewer));
