export const DEFAULT_VALORES_META   = ['facebook', 'meta_ads', 'ads_fb', 'ads_ig', 'meta']
export const DEFAULT_VALORES_GOOGLE = ['google', 'trafego_search', 'trafego_pmax', 'pmax']

export function buildClassifiers(
  valoresMeta   = DEFAULT_VALORES_META,
  valoresGoogle = DEFAULT_VALORES_GOOGLE,
) {
  const isMeta   = (s: string) => valoresMeta.some(vv   => s.toLowerCase().includes(vv.toLowerCase()))
  const isGoogle = (s: string) => valoresGoogle.some(vv => s.toLowerCase().includes(vv.toLowerCase()))
  return { isMeta, isGoogle }
}

export function classifySource(
  source: string,
  valoresMeta   = DEFAULT_VALORES_META,
  valoresGoogle = DEFAULT_VALORES_GOOGLE,
): 'meta' | 'google' | 'organico' {
  const { isMeta, isGoogle } = buildClassifiers(valoresMeta, valoresGoogle)
  if (isMeta(source))   return 'meta'
  if (isGoogle(source)) return 'google'
  return 'organico'
}
