import { rspack } from '@rspack/core';

export default {
  entry: './src/index.ts',
  resolve: { extensions: ['.tsx', '.ts', '.js'] },
  output: { publicPath: 'auto', uniqueName: 'cart' },
  devServer: { port: 3002, headers: { 'Access-Control-Allow-Origin': '*' } },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        loader: 'builtin:swc-loader',
        options: {
          jsc: {
            parser: { syntax: 'typescript', tsx: true },
            transform: { react: { runtime: 'automatic' } },
          },
        },
      },
    ],
  },
  plugins: [
    new rspack.DefinePlugin({
      'process.env.API_URL': JSON.stringify(process.env.API_URL ?? 'http://localhost:4000'),
    }),
    new rspack.container.ModuleFederationPlugin({
      name: 'cart',
      filename: 'remoteEntry.js',
      exposes: {
        './Cart': './src/components/Cart',
        './Badge': './src/components/Badge',
        './LegacySummary': './src/components/LegacySummary',
      },
      shared: {
        react: { singleton: true, requiredVersion: '^18.3.1' },
        'react-dom': { singleton: true, requiredVersion: '^18.3.1' },
      },
      shareStrategy: 'loaded-first',
    }),
  ],
};
