const webpack = require('webpack');
const defaultConfig = require('@wordpress/scripts/config/webpack.config');

// the block's files come from block.json; the WooCommerce scripts are added next to them
module.exports = {
	...defaultConfig,
	entry: () => ({
		...defaultConfig.entry(),
		'woocommerce/view': './src/woocommerce/view.js',
		'woocommerce/admin': './src/woocommerce/admin.js'
	}),
	module: {
		...defaultConfig.module,
		rules: [
			...defaultConfig.module.rules,
			// the Draco encoder and decoder of "Make it smaller" (src/utils/model-tools/optimize.js), next to its chunk in build/
			{ test: /\.wasm$/, type: 'asset/resource', generator: { filename: 'draco/[name].[hash:8][ext]' } },
			// glTF Transform's NodeIO (never used here) imports node:fs and node:path; kept inside the chunk instead of two empty files
			{ test: /[\\/]@gltf-transform[\\/]core[\\/]/, parser: { dynamicImportMode: 'eager' } }
		]
	},
	// each lazy feature in one named file (build/model-convert.js, build/model-optimize.js), not split into numbered library files
	optimization: {
		...defaultConfig.optimization,
		splitChunks: {
			...defaultConfig.optimization.splitChunks,
			cacheGroups: { ...defaultConfig.optimization.splitChunks.cacheGroups, defaultVendors: false }
		}
	},
	// the Draco files (npm draco3d) and glTF Transform's NodeIO read the disk with node:fs only under Node.js;
	// "Make it smaller" runs in the browser, where that code never runs, so those modules are left empty
	resolve: {
		...defaultConfig.resolve,
		fallback: { ...defaultConfig.resolve?.fallback, fs: false, path: false }
	},
	plugins: [
		...defaultConfig.plugins,
		new webpack.NormalModuleReplacementPlugin(/^node:(fs|path)$/, resource => {
			resource.request = resource.request.slice(5);
		})
	]
};
