import { validate } from './data.js'

const defaultUrl = import.meta.env?.VITE_SUPABASE_URL || ''
const defaultKey = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env?.VITE_SUPABASE_ANON_KEY || ''

const storage = () => {
  try {
    return globalThis.sessionStorage
  } catch {
    return null
  }
}

function publicConfig(url, key) {
  try {
    const project = new URL(url)
    if (project.origin !== url || !(project.protocol === 'https:' ||
        (project.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(project.hostname)))) return false
    if (/^sb_publishable_[\w-]+$/.test(key)) return true
    const payload = key.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')
    return JSON.parse(atob(payload)).role === 'anon'
  } catch {
    return false
  }
}

function configurationError() {
  const error = Error('请先配置 Supabase 项目地址和公开密钥。')
  error.name = 'SupabaseConfigurationError'
  return error
}

function authError() {
  const error = Error('请重新登录后再同步。')
  error.name = 'SupabaseAuthError'
  return error
}

function conflict() {
  const error = Error('云端存档已更新，请重新对比后再同步。')
  error.name = 'StorageConflictError'
  return error
}

function errorFromResponse(status, payload) {
  const message = payload?.error_description || payload?.msg || payload?.message ||
    payload?.error || `Supabase 请求失败（${status}）。`
  const error = Error(message)
  error.name = 'SupabaseError'
  error.status = status
  error.code = payload?.error_code || payload?.code
  return error
}

function normalizeSession(payload) {
  if (!payload?.access_token || !payload.user?.id || !payload.user.email || payload.user.is_anonymous) return null
  const expiresAt = payload.expires_at ||
    (payload.expires_in ? Math.floor(Date.now() / 1000) + Number(payload.expires_in) : 0)
  return {
    access_token: payload.access_token,
    refresh_token: payload.refresh_token || '',
    token_type: payload.token_type || 'bearer',
    expires_in: Number(payload.expires_in) || 0,
    expires_at: Number(expiresAt) || 0,
    user: { id: payload.user.id, email: payload.user.email }
  }
}

function snapshotRecord(rows, userId) {
  if (Array.isArray(rows) && !rows.length) return null
  const row = rows?.[0]
  if (!Array.isArray(rows) || rows.length !== 1 || row?.user_id !== userId ||
      !Number.isSafeInteger(row.revision) || row.revision < 1 || !Number.isFinite(Date.parse(row.updated_at))) {
    throw Error('无法识别云端存档，请检查数据表。')
  }
  const data = validate(row.data)
  return {
    data,
    raw: JSON.stringify(data),
    revision: row.revision,
    updatedAt: row.updated_at,
    backend: 'supabase'
  }
}

export function createSupabaseClient({
  url = defaultUrl,
  key = defaultKey,
  fetchImpl = globalThis.fetch,
  sessionStorage = storage(),
  sessionKey
} = {}) {
  const baseUrl = String(url || '').trim().replace(/\/+$/, '')
  const apiKey = String(key || '').trim()
  const configured = publicConfig(baseUrl, apiKey) && typeof fetchImpl === 'function'
  sessionKey ??= `pirten.supabase.session:${baseUrl}`
  let currentSession, refreshing

  const ensureConfigured = () => {
    if (!configured) throw configurationError()
  }

  const readStoredSession = () => {
    if (!configured) return null
    if (currentSession !== undefined) return currentSession
    if (!sessionStorage?.getItem) return null
    try {
      const value = JSON.parse(sessionStorage.getItem(sessionKey) || 'null')
      return currentSession = normalizeSession(value)
    } catch {
      try { sessionStorage.removeItem(sessionKey) } catch {}
      return null
    }
  }

  const writeSession = session => {
    currentSession = normalizeSession(session)
    if (!sessionStorage?.setItem) return currentSession
    try {
      if (currentSession) sessionStorage.setItem(sessionKey, JSON.stringify(currentSession))
      else sessionStorage.removeItem(sessionKey)
    } catch {}
    return currentSession
  }

  const request = async (path, {
    method = 'GET',
    body,
    token,
    signal,
    headers = {}
  } = {}) => {
    ensureConfigured()
    const requestHeaders = {
      apikey: apiKey,
      Accept: 'application/json',
      ...headers
    }
    if (token) requestHeaders.Authorization = `Bearer ${token}`
    if (body !== undefined) requestHeaders['Content-Type'] = 'application/json'
    const response = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
      cache: 'no-store', redirect: 'error', credentials: 'omit'
    })
    const text = await response.text()
    let payload = null
    if (text) {
      try { payload = JSON.parse(text) } catch { payload = text }
    }
    if (!response.ok) throw errorFromResponse(response.status, payload)
    signal?.throwIfAborted()
    return payload
  }

  const setAuthResponse = (payload, allowPending = false) => {
    const session = normalizeSession(payload)
    if (!session && !(allowPending && payload?.id && !payload.access_token)) throw authError()
    if (session) writeSession(session)
    return {
      ...payload,
      user: payload?.user || session?.user || null,
      session
    }
  }

  const signUp = async (emailOrOptions, password, options = {}) => {
    const input = typeof emailOrOptions === 'object' ? emailOrOptions : { email: emailOrOptions, password }
    const { email, data, ...rest } = input || {}
    const payload = {
      email,
      password: rest.password || password
    }
    if (data !== undefined) payload.data = data
    const result = await request('/auth/v1/signup', {
      method: 'POST',
      body: payload,
      signal: options.signal
    })
    return setAuthResponse(result, true)
  }

  const signIn = async (emailOrOptions, password, options = {}) => {
    const input = typeof emailOrOptions === 'object' ? emailOrOptions : { email: emailOrOptions, password }
    const result = await request('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email: input.email, password: input.password || password },
      signal: input.signal || options.signal
    })
    return setAuthResponse(result || {})
  }

  const refreshSession = async (refreshToken = readStoredSession()?.refresh_token, options = {}) => {
    const previous = readStoredSession()
    if (!refreshToken) throw authError()
    const result = await request('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: { refresh_token: refreshToken },
      signal: options.signal
    })
    if (previous !== readStoredSession() || previous?.user.id !== result?.user?.id) throw authError()
    return setAuthResponse(result)
  }

  const getSession = async ({ refresh = true, signal } = {}) => {
    let session = readStoredSession()
    if (!session) return null
    const expiresAt = Number(session.expires_at) || 0
    if (refresh && expiresAt && expiresAt <= Math.floor(Date.now() / 1000) + 30) {
      try {
        refreshing ??= refreshSession(session.refresh_token).finally(() => { refreshing = null })
        session = (await refreshing).session
      } catch (error) {
        if ([400, 401, 403].includes(error.status)) throw authError()
        throw error
      }
    }
    signal?.throwIfAborted()
    return session
  }

  const getAccess = async (token, options = {}) => {
    if (token) return { token, session: readStoredSession() }
    const session = await getSession(options)
    if (!session?.access_token) throw authError()
    return { token: session.access_token, session }
  }

  const getUser = async ({ token, signal } = {}) => {
    const access = await getAccess(token, { signal })
    return request('/auth/v1/user', { token: access.token, signal })
  }

  const signOut = async ({ signal } = {}) => {
    const session = readStoredSession()
    writeSession(null)
    if (session) {
      await request('/auth/v1/logout?scope=local', {
        method: 'POST', token: session.access_token, signal
      })
    }
  }

  const readSnapshot = async ({ signal } = {}) => {
    const { token, session } = await getAccess(null, { signal })
    const userId = session.user.id
    const rows = await request(
      `/rest/v1/snapshots?select=user_id,data,revision,updated_at&user_id=eq.${encodeURIComponent(userId)}`,
      { token, signal }
    )
    return snapshotRecord(rows, userId)
  }

  const saveSnapshot = async (data, revision = 0, options = {}) => {
    if (revision && typeof revision === 'object') {
      options = revision
      revision = options.revision ?? 0
    }
    if (!Number.isSafeInteger(revision) || revision < 0 || !Number.isSafeInteger(revision + 1)) throw conflict()
    validate(data)
    const { signal } = options
    const { token, session } = await getAccess(null, { signal })
    const userId = session.user.id
    const filter = revision ? `?user_id=eq.${encodeURIComponent(userId)}&revision=eq.${revision}` : ''
    try {
      const rows = await request(`/rest/v1/snapshots${filter}`, {
        method: revision ? 'PATCH' : 'POST', token, signal,
        body: { user_id: userId, data, revision: revision + 1 },
        headers: { Prefer: 'return=representation' }
      })
      const saved = snapshotRecord(rows, userId)
      if (saved?.revision !== revision + 1) throw conflict()
      return saved
    } catch (error) {
      if (error.status === 409) throw conflict()
      throw error
    }
  }

  const auth = {
    signUp,
    signIn,
    signInWithPassword: signIn,
    signOut,
    getSession,
    refreshSession,
    getUser
  }

  return {
    configured,
    get user() { return readStoredSession()?.user },
    get slot() {
      const user = readStoredSession()?.user
      return user ? `supabase:${baseUrl}:${user.id}` : null
    },
    config: Object.freeze({ url: baseUrl, key: apiKey }),
    auth,
    signUp,
    signIn,
    signInWithPassword: signIn,
    signOut,
    getSession,
    refreshSession,
    getUser,
    readSnapshot,
    saveSnapshot,
    readCloudSnapshot: readSnapshot,
    saveCloudSnapshot: saveSnapshot,
    syncSnapshot: saveSnapshot
  }
}

const client = createSupabaseClient()
export const supabaseConfig = client.config
export const isSupabaseConfigured = client.configured
export default client
export const auth = client.auth
export const signUp = (...args) => client.signUp(...args)
export const signIn = (...args) => client.signIn(...args)
export const signInWithPassword = (...args) => client.signInWithPassword(...args)
export const signOut = (...args) => client.signOut(...args)
export const getSession = (...args) => client.getSession(...args)
export const refreshSession = (...args) => client.refreshSession(...args)
export const getUser = (...args) => client.getUser(...args)
export const readSnapshot = (...args) => client.readSnapshot(...args)
export const saveSnapshot = (...args) => client.saveSnapshot(...args)
export const readCloudSnapshot = (...args) => client.readSnapshot(...args)
export const saveCloudSnapshot = (...args) => client.saveSnapshot(...args)
export const syncSnapshot = (...args) => client.saveSnapshot(...args)
