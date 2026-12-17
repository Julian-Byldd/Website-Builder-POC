/**
 * Where published sites live. Set NEXT_PUBLIC_ROOT_DOMAIN in .env.local (for example "mywedding.in", the domain you added in Render).
 * Every published site is then served at <slug>.<root domain>. In development it falls back to "localhost:3000".
 */
export const ROOT_DOMAIN = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'localhost:3000').replace(/^https?:\/\//, '').replace(/\/+$/, '')
/**
 * Render does not allow *.onrender.com names as custom domains, so on an onrender.com address every site lives under a path instead:
 * <app>.onrender.com/site/<slug>. With your own domain each site gets its own subdomain: <slug>.<domain>.
 */
export const PATH_MODE = ROOT_DOMAIN.endsWith('.onrender.com')
export const siteHost = (slug: string) => (PATH_MODE ? `${ROOT_DOMAIN}/site/${slug}` : `${slug}.${ROOT_DOMAIN}`)
export const isLocalRoot = ROOT_DOMAIN.startsWith('localhost') || ROOT_DOMAIN.startsWith('127.')
export const siteUrl = (slug: string) => `${isLocalRoot ? 'http' : 'https'}://${siteHost(slug)}`
