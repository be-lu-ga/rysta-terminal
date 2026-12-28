const LOGIN = 'be-lu-ga'
const validYear = year => Number.isInteger(year) && year >= 2008 && year <= new Date().getFullYear()

export async function onRequest({ request }) {
  const { pathname, searchParams } = new URL(request.url)
  const year = Number(searchParams.get('year'))
  const json = (body, status = 200, cacheControl) => new Response(body, {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      ...(cacheControl ? { 'Cache-Control': cacheControl } : {})
    }
  })
  const fail = status => json('{}', status)
  if (
    request.method !== 'GET' ||
    pathname !== '/api/github-calendar' ||
    searchParams.get('user') !== LOGIN ||
    !validYear(year)
  ) {
    return fail(400)
  }
  const url = `https://github.com/users/${LOGIN}/contributions?from=${year}-01-01&to=${year}-12-31`
  try {
    const response = await fetch(url, {
      headers: { 'Accept-Language': 'en-US' },
      redirect: 'error',
      signal: AbortSignal.timeout(8000)
    })
    if (!response.ok) return fail(response.status === 404 ? 404 : 502)
    const html = await response.text()
    return json(JSON.stringify({ html }), 200, 'private, max-age=300')
  } catch (error) {
    return fail(error.name === 'TimeoutError' ? 504 : 502)
  }
}
