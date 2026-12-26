const endpoint = 'http://127.0.0.1:11434/api/'

async function request(route, body, signal) {
  const response = await fetch(endpoint + route, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body && JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(body ? 90000 : 4000)]),
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer'
  })
  if (!response.ok) throw Error(`Ollama: ${response.status}`)
  return response.json()
}

export async function localModels(signal) {
  const { models } = await request('tags', null, signal)
  return models.filter(m => typeof m.name === 'string' && !m.remote_host && !m.remote_model && !/cloud/i.test(m.name))
    .map(m => m.name)
}

export async function ask(model, question, summary, signal) {
  const system = '你是 PIRTEN 个人终端的只读助手。用简明的中文纯文本回答。不执行命令，不声称已修改存档。'
  const result = await request('chat', {
    model, stream: false,
    messages: [{ role: 'system', content: system + summary }, { role: 'user', content: question }]
  }, signal)
  const answer = result.message?.content
  if (typeof answer !== 'string' || !answer.trim()) throw Error('No reply')
  return answer
}

export async function searchNotes(model, question, notes, signal) {
  const selected = notes.slice(0, 50)
  if (!selected.length) return []
  const nomic = model.includes('nomic-embed')
  const input = [
    (nomic ? 'search_query: ' : '') + question,
    ...selected.map(r => (nomic ? 'search_document: ' : '') + r.text.slice(0, 512))
  ]
  const { embeddings } = await request('embed', { model, input }, signal)
  const [query, ...documents] = embeddings
  if (!query?.length || documents.length !== selected.length || documents.some(v => v.length !== query.length)) {
    throw Error('Invalid embeddings')
  }
  // Ollama returns unit vectors; their dot product is the cosine similarity.
  return documents.map((v, i) => ({
    record: selected[i],
    score: v.reduce((total, n, j) => total + n * query[j], 0)
  })).sort((a, b) => b.score - a.score).slice(0, 5).map(item => item.record)
}
