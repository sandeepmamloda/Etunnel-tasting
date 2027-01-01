/** @type {import('next').NextConfig} */
const config = {
  trailingSlash: true, // same addresses as before: /products/st-100v/
  async headers() {
    // Names in public/ do not change with their content, so browsers check again after a day
    return ['hall', 'hand', 'env', 'showroom', 'building', 'draco'].map((dir) => ({
      source: `/${dir}/:file*`,
      headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
    }))
  },
}

export default config
