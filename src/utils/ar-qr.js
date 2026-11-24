// "View in your room" on a computer: a QR code that opens this page on a phone, at this model, ready for AR
// shared by the block (view.js) and the WooCommerce popup (woocommerce/view.js); runs once per page
// the strings come from data-ar-qr on the viewer (softicon_model_viewer_ar_qr_attr() in includes/ar-qr.php)
const VIEWER = '.wp-block-softicon-model-viewer model-viewer[ar][data-ar-qr]';
const HASH = '#smv-ar-';

const srcOf = viewer => viewer.getAttribute('src') || viewer.dataset.src || '';

// a short id for the model, the same on the computer and on the phone
const idOf = viewer => {
	let hash = 5381;
	for (const char of srcOf(viewer)) {
		hash = ((hash << 5) + hash + char.charCodeAt(0)) >>> 0;
	}
	return hash.toString(36);
};

const stringsOf = viewer => {
	try {
		return JSON.parse(viewer.dataset.arQr) || {};
	} catch (e) {
		return {};
	}
};

const isComputer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// the page's QR popup, made the first time it is needed
let dialog = null;
const dialogFor = strings => {
	if (!dialog) {
		dialog = document.createElement('dialog');
		dialog.className = 'softicon-model-viewer-qr';
		dialog.innerHTML = '<button type="button" class="softicon-model-viewer-qr__close">&times;</button><h2 class="softicon-model-viewer-qr__title" id="softicon-model-viewer-qr-title"></h2><div class="softicon-model-viewer-qr__code"></div><p class="softicon-model-viewer-qr__text"></p>';
		dialog.setAttribute('aria-labelledby', 'softicon-model-viewer-qr-title');
		dialog.querySelector('.softicon-model-viewer-qr__close').addEventListener('click', () => dialog.close());
		dialog.addEventListener('click', event => event.target === dialog && dialog.close());
		document.body.appendChild(dialog);
	}
	dialog.querySelector('.softicon-model-viewer-qr__close').setAttribute('aria-label', strings.close || 'Close');
	dialog.querySelector('.softicon-model-viewer-qr__title').textContent = strings.title || '';
	dialog.querySelector('.softicon-model-viewer-qr__text').textContent = strings.text || '';
	return dialog;
};

const openQr = async viewer => {
	const popup = dialogFor(stringsOf(viewer));
	const code = popup.querySelector('.softicon-model-viewer-qr__code');
	code.textContent = '';
	popup.showModal();

	// the QR library loads only now, from the plugin folder
	const { default: qrcode } = await import(/* webpackChunkName: "qrcode" */ 'qrcode-generator');
	const qr = qrcode(0, 'M');
	qr.addData(window.location.href.split('#')[0] + HASH + idOf(viewer));
	qr.make();
	code.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
	code.querySelector('svg')?.setAttribute('aria-hidden', 'true');
};

// on a computer the AR button stays hidden (model-viewer shows it only where AR works), so a copy opens the QR code
const addQrButton = viewer => {
	if (!viewer.matches(VIEWER) || viewer.canActivateAR || !isComputer() || viewer.querySelector(':scope > .softicon-model-viewer__ar--qr')) {
		return;
	}
	const original = viewer.querySelector(':scope > [slot="ar-button"]');
	const button = original ? original.cloneNode(true) : document.createElement('button');
	button.removeAttribute('slot');
	button.type = 'button';
	button.classList.add('softicon-model-viewer__ar', 'softicon-model-viewer__ar--qr');
	button.setAttribute('aria-haspopup', 'dialog');
	button.addEventListener('click', event => {
		event.stopPropagation();
		openQr(viewer);
	});
	viewer.appendChild(button);
};

// on the phone: the page opened from the QR code shows the model and offers AR with one tap
// (AR needs a tap from the visitor, so it cannot start by itself)
const arrive = () => {
	const match = window.location.hash.match(/^#smv-ar-([a-z0-9]+)$/);
	const viewer = match && [...document.querySelectorAll(VIEWER)].find(item => idOf(item) === match[1]);
	if (!viewer) {
		return;
	}
	window.history.replaceState(null, '', window.location.href.split('#')[0]);

	// a model in the WooCommerce popup or gallery: its script opens it
	viewer.dispatchEvent(new CustomEvent('softicon-model-viewer-reveal'));
	if (!viewer.getAttribute('src') && viewer.dataset.src) {
		viewer.setAttribute('src', viewer.dataset.src);
	}
	viewer.scrollIntoView({ block: 'center' });

	const offer = () => {
		if (!viewer.canActivateAR || viewer.querySelector(':scope > .softicon-model-viewer__ar-go')) {
			return;
		}
		const original = viewer.querySelector(':scope > [slot="ar-button"]');
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'softicon-model-viewer__ar-go';
		button.textContent = original ? original.textContent.trim() : '';
		button.addEventListener('click', event => {
			event.stopPropagation();
			button.remove();
			viewer.activateAR();
		});
		viewer.appendChild(button);
	};
	if (viewer.loaded) {
		offer();
	} else {
		viewer.addEventListener('load', offer, { once: true });
	}
};

export const setupArQr = () => {
	if (window.softiconModelViewerArQr) {
		return;
	}
	window.softiconModelViewerArQr = true;

	// model-viewer's load event does not bubble, so it is caught on the way down
	document.addEventListener('load', event => {
		if (event.target instanceof Element && event.target.matches(VIEWER)) {
			addQrButton(event.target);
		}
	}, true);
	document.querySelectorAll(VIEWER).forEach(viewer => viewer.loaded && addQrButton(viewer));

	// after every script on the page, so the WooCommerce popup can open
	let done = false;
	const once = () => {
		if (!done) {
			done = true;
			arrive();
		}
	};
	if ('complete' === document.readyState) {
		once();
	} else {
		document.addEventListener('DOMContentLoaded', () => setTimeout(once));
		window.addEventListener('load', once);
	}
};
