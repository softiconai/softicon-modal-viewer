// "Convert a file": an STL, OBJ (with its .mtl and textures) or FBX file made into one GLB, in the browser.
// Loaded only when the button is used, as a chunk of its own (build/model-convert.js); see ModelTools.js.
// No texts here: errors carry a code and ModelTools.js says it in the editor's language.
import { Box3, Color, Group, LoadingManager, Mesh, MeshStandardMaterial, Scene, Vector3 } from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

// the color of a model without materials (STL, an OBJ without its .mtl): a neutral light grey
const GREY = 0xc8c8c8;
// a model larger than this (metres) was made in millimetres (STL, OBJ) or centimetres (FBX, whose unit is the centimetre)
const MAX_SIZE = 10;
const TEXTURE_KEYS = ['map', 'normalMap', 'emissiveMap', 'alphaMap', 'aoMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'specularMap', 'lightMap', 'displacementMap'];

const fail = code => Object.assign(new Error(code), { code });
const extOf = name => name.split('.').pop().toLowerCase();

// the file name at the end of a path from an .mtl or .fbx file ("textures\Wood.JPG" is "Wood.JPG")
const nameOf = path => {
	const name = path.split(/[\\/]/).pop();
	try {
		return decodeURIComponent(name);
	} catch (e) {
		return name;
	}
};

// Phong and Lambert materials (OBJ, FBX) as the PBR material glTF has, with the same color and textures
const toStandard = material => {
	if (!material || material.isMeshStandardMaterial || material.isMeshBasicMaterial) {
		return material;
	}
	const specular = material.specular ? Math.max(material.specular.r, material.specular.g, material.specular.b) : 0;
	const shininess = undefined === material.shininess ? 0 : material.shininess;
	const standard = new MeshStandardMaterial({
		name: material.name,
		color: material.color ? material.color.clone() : new Color(GREY),
		emissive: material.emissive ? material.emissive.clone() : new Color(0),
		emissiveIntensity: material.emissiveIntensity ?? 1,
		opacity: material.opacity,
		transparent: material.transparent,
		alphaTest: material.alphaTest,
		side: material.side,
		vertexColors: material.vertexColors,
		// shiny with a specular color, matte without
		roughness: specular < 0.05 ? 1 : Math.min(1, Math.max(0.3, Math.sqrt(2 / (shininess + 2)))),
		metalness: 0
	});
	['map', 'normalMap', 'emissiveMap', 'alphaMap', 'aoMap'].forEach(key => {
		standard[key] = material[key] || null;
	});
	if (material.normalScale) {
		standard.normalScale.copy(material.normalScale);
	}
	return standard;
};

const eachMaterial = (object, change) => object.traverse(child => {
	if (child.isMesh || child.isPoints || child.isLine) {
		child.material = Array.isArray(child.material) ? child.material.map(change) : change(child.material);
	}
});

// textures listed in the .mtl or .fbx whose image did not load (not chosen, or a format browsers cannot read) come off
const dropEmptyTextures = material => {
	TEXTURE_KEYS.forEach(key => {
		const texture = material?.[key];
		if (texture?.isTexture && !(texture.image && texture.image.width)) {
			material[key] = null;
		}
	});
	return material;
};

// STL normals of 0 0 0 (some programs write them) shade black: worked out from the shape instead
const fixNormals = geometry => {
	const normals = geometry.getAttribute('normal');
	if (!normals) {
		geometry.computeVertexNormals();
		return;
	}
	for (let i = 0; i < normals.count; i++) {
		if (!normals.getX(i) && !normals.getY(i) && !normals.getZ(i)) {
			geometry.computeVertexNormals();
			return;
		}
	}
};

const readSTL = (buffer, name) => {
	const geometry = new STLLoader().parse(buffer);
	fixNormals(geometry);
	const mesh = new Mesh(geometry, new MeshStandardMaterial({
		color: geometry.hasColors ? 0xffffff : GREY,
		vertexColors: !!geometry.hasColors,
		roughness: 0.6,
		metalness: 0
	}));
	mesh.name = name;
	// STL comes from CAD and 3D printing, where Z is up; glTF has Y up
	mesh.rotation.x = -Math.PI / 2;
	return mesh;
};

/**
 * Makes a GLB from the chosen files.
 *
 * @param {File[]} files One .stl, .obj or .fbx file; for an OBJ or FBX also its .mtl and texture images.
 * @return {Promise<{glb: ArrayBuffer, unit: string, missing: string[]}>} The GLB; the unit the model was taken to be in
 *         when it was too large ('mm', 'cm' or ''); the texture files the model asks for that were not chosen or could not be read.
 */
export const convertFiles = async files => {
	const urls = new Map();
	try {
		return await convert(files, urls);
	} finally {
		urls.forEach(url => URL.revokeObjectURL(url));
	}
};

const convert = async (files, urls) => {
	const models = files.filter(file => ['stl', 'obj', 'fbx'].includes(extOf(file.name)));
	if (!models.length) {
		throw fail('no-model');
	}
	if (models.length > 1) {
		throw fail('several');
	}
	const [file] = models;
	const kind = extOf(file.name);
	const mtl = files.find(other => 'mtl' === extOf(other.name));
	const missing = new Set();

	// the texture names in the .mtl or .fbx point at the chosen images; nothing is loaded from anywhere else
	files.filter(other => other !== file && other !== mtl).forEach(other => urls.set(other.name.toLowerCase(), URL.createObjectURL(other)));
	const jpegs = new Set(files.filter(other => /^jpe?g$/.test(extOf(other.name))).map(other => urls.get(other.name.toLowerCase())));
	const manager = new LoadingManager();
	manager.setURLModifier(url => {
		if (/^(blob|data):/.test(url)) {
			return url;
		}
		const found = urls.get(nameOf(url).toLowerCase());
		if (!found) {
			missing.add(nameOf(url));
		}
		return found || 'data:,';
	});
	let loading = false;
	const loaded = new Promise(resolve => {
		manager.onLoad = resolve;
	});
	manager.onStart = () => {
		loading = true;
	};

	let object;
	try {
		if ('stl' === kind) {
			object = readSTL(await file.arrayBuffer(), file.name.replace(/\.[^.]+$/, ''));
		} else if ('obj' === kind) {
			const loader = new OBJLoader(manager);
			if (mtl) {
				const materials = new MTLLoader(manager).parse(await mtl.text(), '');
				materials.preload();
				loader.setMaterials(materials);
			}
			object = loader.parse(await file.text());
			if (!mtl) {
				object.materialLibraries.forEach(name => missing.add(nameOf(name)));
			}
		} else {
			object = new FBXLoader(manager).parse(await file.arrayBuffer(), '');
		}
		// the texture images load after parsing
		if (loading) {
			await loaded;
		}
	} catch (error) {
		throw fail('read');
	}

	if ('stl' !== kind) {
		// lights and cameras of the 3D program stay out: the viewer lights and frames the model itself
		const extras = [];
		object.traverse(child => (child.isLight || child.isCamera) && extras.push(child));
		extras.forEach(child => child.removeFromParent());

		eachMaterial(object, material => {
			if ('obj' === kind && !mtl) {
				return new MeshStandardMaterial({ name: material?.name || '', color: GREY, vertexColors: !!material?.vertexColors, roughness: 0.6, metalness: 0 });
			}
			const standard = dropEmptyTextures(toStandard(material));
			// JPEG textures stay JPEG in the GLB (the exporter writes PNG otherwise, which is much larger)
			TEXTURE_KEYS.forEach(key => {
				const texture = standard?.[key];
				if (texture?.isTexture && texture.image?.src && jpegs.has(texture.image.src)) {
					texture.userData.mimeType = 'image/jpeg';
				}
			});
			return standard;
		});
	}

	// on the ground at the middle: the bottom at 0, centered across; its real size kept
	const wrapper = new Group();
	wrapper.name = file.name.replace(/\.[^.]+$/, '');
	wrapper.add(object);
	const scene = new Scene();
	scene.add(wrapper);
	scene.updateMatrixWorld(true);
	const box = new Box3().setFromObject(wrapper, true);
	if (box.isEmpty()) {
		throw fail('empty');
	}
	const size = box.getSize(new Vector3());
	let unit = '';
	if (Math.max(size.x, size.y, size.z) > MAX_SIZE) {
		unit = 'fbx' === kind ? 'cm' : 'mm';
		wrapper.scale.setScalar('cm' === unit ? 0.01 : 0.001);
	}
	const scale = wrapper.scale.x;
	const center = box.getCenter(new Vector3());
	wrapper.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
	scene.updateMatrixWorld(true);

	let glb;
	try {
		// FBX animations go along (not the empty takes some programs add); the exporter finds their bones by name in the scene
		glb = await new GLTFExporter().parseAsync(scene, { binary: true, animations: (object.animations || []).filter(clip => clip.tracks.length) });
	} catch (error) {
		throw fail('read');
	}

	return { glb, unit, missing: [...missing] };
};
