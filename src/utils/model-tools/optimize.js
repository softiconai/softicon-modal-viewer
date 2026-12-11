// "Make it smaller": a lighter copy of a GLB or glTF model, made in the browser with glTF Transform.
// Loaded only when the button is used, as a chunk of its own (build/model-optimize.js); see ModelTools.js.
// Shapes get Draco compression, which model-viewer, Android Scene Viewer AR and iPhone Quick Look all open;
// textures are kept to 2048 px. Scale, positions, node names, animations and material variants stay as they are,
// so hotspots and dimensions still fit. No texts here: errors carry a code and ModelTools.js says it.
import { WebIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, draco, prune, resample, weld } from '@gltf-transform/functions';
import createEncoderModule from 'draco3d/draco_encoder_nodejs.js';
import createDecoderModule from 'draco3d/draco_decoder_nodejs.js';

// the Draco WebAssembly files, copied into build/draco/ and loaded from the plugin folder, never from another server
const ENCODER_WASM = new URL('draco3d/draco_encoder.wasm', import.meta.url);
const DECODER_WASM = new URL('draco3d/draco_decoder.wasm', import.meta.url);

/* global createImageBitmap, OffscreenCanvas */
const MAX_TEXTURE = 2048;
const JPEG_QUALITY = 0.85;

const fail = code => Object.assign(new Error(code), { code });

const fetchBytes = async url => {
	// another website that does not allow it (CORS) fails here, the same as a missing file. No cookies: a model
	// is a public file, and a glTF must never make the editor read a logged-in page into the new file
	const response = await fetch(url, { credentials: 'omit' }).catch(() => null);
	if (!response?.ok) {
		throw fail('fetch');
	}
	return new Uint8Array(await response.arrayBuffer());
};

// the JSON part of a GLB (or the whole file of a glTF), to see which extensions it uses before reading it
const readJSON = (bytes, isGlb) => {
	try {
		if (!isGlb) {
			return JSON.parse(new TextDecoder().decode(bytes));
		}
		const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true);
		return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length)));
	} catch (error) {
		throw fail('read');
	}
};

const encode = async (canvas, type, quality) => {
	const blob = canvas.convertToBlob
		? await canvas.convertToBlob({ type, quality })
		: await new Promise(resolve => canvas.toBlob(resolve, type, quality));
	return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
};

// PNG and JPEG textures: larger than 2048 px made 2048 px; a PNG without transparency saved as JPEG when that is smaller.
// WebP and KTX2 textures stay as they are.
const shrinkTextures = async doc => {
	for (const texture of doc.getRoot().listTextures()) {
		const type = texture.getMimeType();
		const image = texture.getImage();
		if (!image || !['image/png', 'image/jpeg'].includes(type)) {
			continue;
		}
		let bitmap;
		try {
			// the colors exactly as stored: normal and roughness maps are data, not pictures
			bitmap = await createImageBitmap(new Blob([image], { type }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
		} catch (error) {
			continue;
		}
		const scale = Math.min(1, MAX_TEXTURE / Math.max(bitmap.width, bitmap.height));
		const width = Math.max(1, Math.round(bitmap.width * scale));
		const height = Math.max(1, Math.round(bitmap.height * scale));
		const canvas = 'undefined' !== typeof OffscreenCanvas ? new OffscreenCanvas(width, height) : Object.assign(document.createElement('canvas'), { width, height });
		const context = canvas.getContext('2d');
		context.imageSmoothingQuality = 'high';
		context.drawImage(bitmap, 0, 0, width, height);
		bitmap.close();

		let opaque = 'image/jpeg' === type;
		if (!opaque) {
			const pixels = context.getImageData(0, 0, width, height).data;
			opaque = true;
			for (let i = 3; i < pixels.length; i += 4) {
				if (pixels[i] < 255) {
					opaque = false;
					break;
				}
			}
		}

		// the smallest of: the file as it is (only when not too large), the same type resized, and JPEG for an opaque PNG
		const options = scale < 1 ? [] : [{ data: image, type }];
		if (scale < 1) {
			options.push({ data: await encode(canvas, type, 'image/jpeg' === type ? JPEG_QUALITY : undefined), type });
		}
		if ('image/png' === type && opaque) {
			options.push({ data: await encode(canvas, 'image/jpeg', JPEG_QUALITY), type: 'image/jpeg' });
		}
		const best = options.filter(option => option.data).sort((a, b) => a.data.byteLength - b.data.byteLength)[0];
		if (!best || best.data === image) {
			continue;
		}
		texture.setImage(best.data).setMimeType(best.type);
		if (texture.getURI()) {
			texture.setURI(texture.getURI().replace(/\.(png|jpe?g)$/i, 'image/jpeg' === best.type ? '.jpg' : '.png'));
		}
	}
};

// a glTF's buffers and images: embedded, or files in its own folder only (never a page of the site, or another site)
const outsideFolder = (json, url) => {
	const base = new URL(url, window.location.href);
	const folder = base.href.slice(0, base.href.lastIndexOf('/') + 1);
	return [...(json.buffers || []), ...(json.images || [])].some(({ uri }) => uri && !/^data:/i.test(uri) && !new URL(uri, base).href.startsWith(folder));
};

/**
 * Makes a lighter copy of a model.
 *
 * @param {string} url The GLB or glTF file.
 * @return {Promise<{glb: Uint8Array, before: number, after: number}>} The new GLB, and the file sizes in bytes.
 */
export const optimizeModel = async url => {
	const bytes = await fetchBytes(url);
	const isGlb = bytes.byteLength > 20 && 'glTF' === new TextDecoder().decode(bytes.subarray(0, 4));
	const json = readJSON(bytes, isGlb);
	if (!isGlb && outsideFolder(json, url)) {
		throw fail('read');
	}
	const used = json.extensionsUsed || [];
	if (used.includes('EXT_meshopt_compression')) {
		throw fail('meshopt');
	}

	const io = new WebIO({ credentials: 'omit' })
		.registerExtensions(ALL_EXTENSIONS)
		.registerDependencies({ 'draco3d.encoder': await createEncoderModule({ wasmBinary: await fetchBytes(ENCODER_WASM) }) });
	// a model that is already Draco compressed is opened first; its decoder loads only then
	if (used.includes('KHR_draco_mesh_compression')) {
		io.registerDependencies({ 'draco3d.decoder': await createDecoderModule({ wasmBinary: await fetchBytes(DECODER_WASM) }) });
	}

	let doc;
	try {
		// a glTF is read from its address, so the files next to it are found
		doc = isGlb ? await io.readBinary(bytes) : await io.read(url);
	} catch (error) {
		throw fail('read');
	}

	await doc.transform(
		dedup(),
		// empty nodes, unused UV sets and extras stay: they may carry names or be used by a material variant
		prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }),
		weld(),
		resample()
	);
	await shrinkTextures(doc);
	await doc.transform(draco({ method: 'edgebreaker' }));
	const glb = await io.writeBinary(doc);

	return { glb, before: bytes.byteLength, after: glb.byteLength };
};
