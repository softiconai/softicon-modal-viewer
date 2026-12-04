// the dimensions overlay: the model's width, height and depth as lines along the edges of its box, with a label on each
// shared by the block (view.js and the editor), ready for the WooCommerce popup; no React here
// the options come from data-dimensions on the viewer (softicon_model_viewer_dimensions_attr() in includes/dimensions.php)
// sizes are read from the model (glTF is in metres) once it loads; a model that changes size while it animates keeps
// its first size. The lines move to the edges that face the camera, so all three stay in sight and never go behind it.

const PREFIX = 'softicon-model-viewer__dim';
// model-viewer only tracks children whose slot starts with "hotspot"; "hotspot-dim-" keeps the corners apart from
// the block's own hotspots (hotspot-1 on the site, hotspot-<id> in the editor), which never contain a dash after it
const SLOT = 'hotspot-dim-';
const SVG_NS = 'http://www.w3.org/2000/svg';
// the line from corner i to corner i + 1, and the size it shows
const SEGMENTS = [['width', 'x'], ['depth', 'z'], ['height', 'y']];

// a ruler, 24x24 like the full screen icon
const ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/></svg>';

// metres in a unit, for Intl's unit names
const UNITS = {
	mm: { name: 'millimeter', per: 1000 },
	cm: { name: 'centimeter', per: 100 },
	m: { name: 'meter', per: 1 },
	in: { name: 'inch', per: 1 / 0.0254 }
};

// a number with its unit in the page's language ("182 cm", "1,82 m"); without Intl's units, the plain symbol
const withUnit = (value, name, digits, lang, narrow = false) => {
	try {
		return new Intl.NumberFormat(lang || undefined, { style: 'unit', unit: name, unitDisplay: narrow ? 'narrow' : 'short', minimumFractionDigits: 'meter' === name ? digits : 0, maximumFractionDigits: digits }).format(value);
	} catch (e) {
		const symbols = { millimeter: ' mm', centimeter: ' cm', meter: ' m', inch: narrow ? '″' : ' in', foot: '′' };
		return value.toFixed(digits).replace(/\.0+$/, '') + symbols[name];
	}
};

// a length in metres for the label: mm whole, cm and in whole (one decimal under 10), m with two decimals,
// ft as feet and inches (5′ 11″), only inches under a foot
export const formatLength = (metres, unit = 'cm', lang = '') => {
	if ('ft' === unit) {
		const inches = metres * UNITS.in.per;
		if (inches < 11.5) {
			return withUnit(inches, 'inch', inches < 10 ? 1 : 0, lang, true);
		}
		const total = Math.round(inches);
		return withUnit(Math.floor(total / 12), 'foot', 0, lang, true) + ' ' + withUnit(total % 12, 'inch', 0, lang, true);
	}
	const { name, per } = UNITS[unit] || UNITS.cm;
	const value = metres * per;
	return withUnit(value, name, 'meter' === name ? 2 : ('millimeter' !== name && value < 10 ? 1 : 0), lang);
};

// the options saved by render.php or the WooCommerce product: { unit, button, labels: { button, width, height, depth },
// values: { width, height, depth } } (values only from the product's Shipping tab)
export const readDimensions = viewer => {
	try {
		return JSON.parse(viewer.dataset.dimensions) || {};
	} catch (e) {
		return {};
	}
};

const overlays = new WeakMap();
// the labels keep this far inside the viewer, so they are never cut off at its edges
const MARGIN = 6;
// what a label moves off: the viewer's buttons (AR, play, full screen, the ruler, colors) and the hotspots with their
// labels and open text; only those seen count (a hidden one has no size, closed text is visibility: hidden)
const OBSTACLES = ':scope > button, :scope > .softicon-model-viewer__variants, .softicon-model-viewer__hotspot-label, .softicon-model-viewer__hotspot-text';
// where a label may sit along its line, the middle first
const STOPS = [0.5, 0.35, 0.65, 0.2, 0.8];
// two boxes { x, y, w, h } that overlap, with a little room between them
const overlap = (a, b) => a.x < b.x + b.w + 4 && b.x < a.x + a.w + 4 && a.y < b.y + b.h + 4 && b.y < a.y + a.h + 4;

// draws the overlay on a viewer and returns a function that takes it off again; a second call keeps the first one.
// values (metres) are shown on the labels instead of the measured sizes, the lines still follow the model;
// avoid: more elements the labels keep off (outside the viewer, over it), or a function that returns them
export const addDimensions = (viewer, { unit = 'cm', button = true, labels = {}, values = null, avoid = null } = {}) => {
	if (overlays.has(viewer)) {
		return overlays.get(viewer);
	}
	// drawn already by another script with its own copy of this file (the block's view.js and the WooCommerce one on one page)
	if (viewer.querySelector(`:scope > .${PREFIX}-lines`)) {
		return () => {};
	}
	// all three sizes or none
	const given = values && ['width', 'height', 'depth'].every(axis => Number.isFinite(values[axis]) && values[axis] > 0) ? values : null;
	// the editor's viewer is in the canvas iframe, and model-viewer only takes elements made by its own document
	const doc = viewer.ownerDocument;
	const win = doc.defaultView;
	const lang = viewer.closest('[lang]')?.getAttribute('lang') || '';
	const make = (tag, className, slot) => {
		const element = doc.createElement(tag);
		element.className = className;
		if (slot) {
			element.slot = slot;
		}
		return element;
	};
	const svgPart = (tag, className) => {
		const element = doc.createElementNS(SVG_NS, tag);
		if (className) {
			element.setAttribute('class', className);
		}
		return element;
	};

	// the four corners the lines join (never seen, model-viewer only tracks where they are on screen)
	const corners = [0, 1, 2, 3].map(i => make('span', `${PREFIX}-corner`, `${SLOT}corner-${i}`));

	// the lines in an SVG over the model, drawn twice: a light edge under a dark line, seen on any background
	const svg = svgPart('svg', `${PREFIX}-lines`);
	svg.setAttribute('aria-hidden', 'true');
	svg.setAttribute('focusable', 'false');
	svg.setAttribute('hidden', '');
	const halo = svgPart('polyline', `${PREFIX}-halo`);
	const line = svgPart('polyline', `${PREFIX}-line`);
	const dots = corners.map(() => svgPart('circle', `${PREFIX}-dot`));
	dots.forEach(dot => dot.setAttribute('r', '3'));
	svg.append(halo, line, ...dots);

	// a label in the middle of each line, placed by draw() with the lines (not a hotspot, so it can be kept inside
	// the viewer); left is set here, not in style.scss, which style-index-rtl.css would turn into right
	const tags = {};
	SEGMENTS.forEach(([axis]) => {
		const tag = make('span', `${PREFIX}-label`);
		const name = make('span', `${PREFIX}-name`);
		name.textContent = (labels[axis] || axis) + ' ';
		tag.append(name, make('span', `${PREFIX}-value`));
		tag.style.left = '0';
		tag.hidden = true;
		tags[axis] = tag;
	});

	// visitors show and hide the overlay; it starts shown, the reason the site turned it on
	let shown = true;
	let toggle = null;
	if (button) {
		toggle = make('button', `${PREFIX}-toggle`);
		toggle.type = 'button';
		toggle.hidden = true;
		toggle.setAttribute('aria-label', labels.button || 'Dimensions');
		toggle.title = labels.button || 'Dimensions';
		toggle.innerHTML = ICON;
	}

	let size = null;
	let center = null;
	// which side of the box faces the camera; the lines move when it changes
	let side = '';
	let tries = 0;
	let frame = 0;
	// off screen, a turning model is not redrawn
	let onScreen = true;

	// hidden, or waiting for draw() to place them
	const update = () => {
		const on = !!size && shown;
		if (!on) {
			Object.values(tags).forEach(tag => {
				tag.hidden = true;
			});
			svg.setAttribute('hidden', '');
		}
		if (toggle) {
			toggle.hidden = !size;
			toggle.setAttribute('aria-pressed', shown ? 'true' : 'false');
		}
	};

	// the corners nearest the camera: along the front bottom edge (width), the side bottom edge (depth),
	// then up the back edge of that side (height), so the lines run around the model, not across it;
	// auto-rotate turns the model, not the camera, so the camera's angle is taken from the model's turn
	const place = () => {
		const theta = viewer.getCameraOrbit().theta - (viewer.turntableRotation || 0);
		const sx = Math.sin(theta) < 0 ? -1 : 1;
		const sz = Math.cos(theta) < 0 ? -1 : 1;
		if (side === `${sx} ${sz}`) {
			return;
		}
		side = `${sx} ${sz}`;
		const half = { x: size.x / 2, y: size.y / 2, z: size.z / 2 };
		const points = [[-sx, -1, sz], [sx, -1, sz], [sx, -1, -sz], [sx, 1, -sz]].map(([x, y, z]) => [center.x + x * half.x, center.y + y * half.y, center.z + z * half.z]);
		points.forEach((point, i) => viewer.updateHotspot({ name: `${SLOT}corner-${i}`, position: point.map(n => n.toFixed(4) + 'm').join(' ') }));
	};

	const draw = () => {
		if (!size || !shown) {
			return;
		}
		place();
		const xy = [];
		for (let i = 0; i < corners.length; i++) {
			const hit = viewer.queryHotspot(`${SLOT}corner-${i}`);
			if (!hit) {
				// model-viewer picks up new hotspots a moment after they are added: place them again then
				side = '';
				if (tries++ < 30) {
					schedule(); // eslint-disable-line no-use-before-define
				}
				return;
			}
			xy.push([hit.canvasPosition.x, hit.canvasPosition.y]);
		}
		tries = 0;

		// read first (the labels' sizes, what is in the way), then write, so a frame makes one layout
		SEGMENTS.forEach(([axis]) => {
			tags[axis].hidden = false;
		});
		const boxes = SEGMENTS.map(([axis]) => [tags[axis].offsetWidth, tags[axis].offsetHeight]);
		const width = viewer.clientWidth;
		const height = viewer.clientHeight;
		const origin = viewer.getBoundingClientRect();
		const blocked = [];
		const extra = ('function' === typeof avoid ? avoid() : avoid) || [];
		[...viewer.querySelectorAll(OBSTACLES), ...extra].forEach(element => {
			const r = element?.getBoundingClientRect();
			if (r?.width && r.height && 'hidden' !== win.getComputedStyle(element).visibility) {
				blocked.push({ x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height });
			}
		});

		const points = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
		halo.setAttribute('points', points);
		line.setAttribute('points', points);
		dots.forEach((dot, i) => {
			dot.setAttribute('cx', xy[i][0].toFixed(1));
			dot.setAttribute('cy', xy[i][1].toFixed(1));
		});
		svg.removeAttribute('hidden');

		// each label on its line, kept inside the viewer: the middle, or the first place nearer an end that is clear
		// of the buttons, the hotspots and the labels placed before it; when the whole line is covered (a short line
		// under the AR button, a model panned into a corner), the clear place beside one of them nearest the middle;
		// the middle when nothing is clear
		SEGMENTS.forEach(([axis], i) => {
			const [w, h] = boxes[i];
			const fit = (x, y) => ({ x: Math.max(MARGIN, Math.min(width - w - MARGIN, x)), y: Math.max(MARGIN, Math.min(height - h - MARGIN, y)), w, h });
			const at = t => fit(xy[i][0] + (xy[i + 1][0] - xy[i][0]) * t - w / 2, xy[i][1] + (xy[i + 1][1] - xy[i][1]) * t - h / 2);
			const clear = spot => !blocked.some(other => overlap(spot, other));
			const middle = at(0.5);
			let box = STOPS.map(at).find(clear);
			if (!box) {
				const away = spot => Math.hypot(spot.x - middle.x, spot.y - middle.y);
				box = blocked.flatMap(other => [fit(middle.x, other.y - h - 6), fit(middle.x, other.y + other.h + 6), fit(other.x - w - 6, middle.y), fit(other.x + other.w + 6, middle.y)])
					.filter(clear).sort((a, b) => away(a) - away(b))[0] || middle;
			}
			blocked.push(box);
			tags[axis].style.transform = `translate(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px)`;
		});
	};

	// a turning model moves the lines every frame, while they show and the viewer is on screen
	const turning = () => !!size && shown && onScreen && !!viewer.autoRotate;

	// drawn on the next frame, after model-viewer has moved its camera and model; several calls make one drawing
	const schedule = () => {
		if (!frame) {
			frame = win.requestAnimationFrame(() => {
				frame = 0;
				draw();
				if (turning()) {
					schedule();
				}
			});
		}
	};

	// on load, so a new model (another src) is measured again
	const measure = () => {
		if (!viewer.loaded) {
			return;
		}
		const box = viewer.getDimensions();
		size = box.x > 0 || box.y > 0 || box.z > 0 ? { x: box.x, y: box.y, z: box.z } : null;
		if (size) {
			center = viewer.getBoundingBoxCenter();
			// given sizes: height stays up, the longer of the two others on the model's longer side (shops enter
			// a sofa's length as its long side, the box's width), width on x when both sides are as long
			const shown = { x: size.x, y: size.y, z: size.z };
			if (given) {
				const long = Math.max(given.width, given.depth);
				const short = Math.min(given.width, given.depth);
				shown.y = given.height;
				shown.x = size.x === size.z ? given.width : (size.x > size.z ? long : short);
				shown.z = size.x === size.z ? given.depth : (size.x > size.z ? short : long);
			}
			SEGMENTS.forEach(([axis, key]) => {
				tags[axis].lastChild.textContent = formatLength(shown[key], unit, lang);
			});
		}
		side = '';
		tries = 0;
		update();
		schedule();
	};

	const onToggle = event => {
		event.stopPropagation();
		shown = !shown;
		update();
		schedule();
	};
	// the canvas changes size (full screen, a narrower window) without moving the camera
	const resized = win.ResizeObserver ? new win.ResizeObserver(schedule) : null;
	const seen = win.IntersectionObserver ? new win.IntersectionObserver(entries => {
		onScreen = entries[entries.length - 1].isIntersecting;
		schedule();
	}) : null;
	// auto-rotate turned on again (the editor stops it while a hotspot is placed)
	const switched = new win.MutationObserver(schedule);
	// a hotspot's text opens on hover and focus: the labels move off it, and back once it has faded out
	const onHotspot = event => {
		if (event.target instanceof win.Element && event.target.closest('.softicon-model-viewer__hotspot')) {
			schedule();
			win.setTimeout(schedule, 200);
		}
	};
	const HOTSPOT_EVENTS = ['pointerover', 'pointerout', 'focusin', 'focusout'];

	viewer.append(...corners, svg, ...Object.values(tags), ...(toggle ? [toggle] : []));
	viewer.addEventListener('load', measure);
	viewer.addEventListener('camera-change', schedule);
	HOTSPOT_EVENTS.forEach(type => viewer.addEventListener(type, onHotspot));
	toggle?.addEventListener('click', onToggle);
	resized?.observe(viewer);
	seen?.observe(viewer);
	switched.observe(viewer, { attributes: true, attributeFilter: ['auto-rotate'] });
	measure();

	const remove = () => {
		viewer.removeEventListener('load', measure);
		viewer.removeEventListener('camera-change', schedule);
		HOTSPOT_EVENTS.forEach(type => viewer.removeEventListener(type, onHotspot));
		resized?.disconnect();
		seen?.disconnect();
		switched.disconnect();
		win.cancelAnimationFrame(frame);
		frame = 0;
		size = null;
		[...corners, svg, ...Object.values(tags), toggle].forEach(element => element?.remove());
		overlays.delete(viewer);
	};
	overlays.set(viewer, remove);
	return remove;
};
