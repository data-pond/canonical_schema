export async function onRequestGet({ request, params, env }) {
  const destination = new URL('/', request.url);
  destination.searchParams.set('schemeClassification', params.classification);
  destination.searchParams.set('schemeID', params.id);
  return env.ASSETS.fetch(destination);
}
