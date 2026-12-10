/** Content → FAQ — /api/content/faq/ */
import { apiRequest } from '../../api/client'

export const FAQ_UPDATED_EVENT = 'faq-content-updated'

let faqListCache = null

export const invalidateFaqCache = () => {
  faqListCache = null
}

export const notifyFaqUpdated = () => {
  invalidateFaqCache()
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(FAQ_UPDATED_EVENT))
  }
}

const asList = (data) => {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.results)) return data.results
  if (Array.isArray(data?.data?.results)) return data.data.results
  if (Array.isArray(data?.data)) return data.data
  return []
}

const unwrap = (data) => data?.data || data

const normalizeQanda = (qanda = []) => {
  if (!Array.isArray(qanda)) return []
  return qanda
    .map((item, index) => ({
      id: item?.id ?? `qa-${index + 1}`,
      question: String(item?.question || '').trim(),
      answer: String(item?.answer || '').trim(),
    }))
    .filter((item) => item.question && item.answer)
}

export const normalizeFaqTopic = (row = {}) => {
  const topic = String(row.topic || row.title || '').trim()
  const qanda = normalizeQanda(row.qanda || row.items || row.questions)
  return {
    id: row.id ?? null,
    topic,
    qanda,
    created_at: row.created_at || '',
    updated_at: row.updated_at || '',
    raw: row,
  }
}

/** Home FAQ section shape */
export const mapFaqTopicsToHomeSections = (topics = []) =>
  (Array.isArray(topics) ? topics : [])
    .map((topic, idx) => {
      const title = String(topic?.topic || '').trim()
      const items = (Array.isArray(topic?.qanda) ? topic.qanda : [])
        .map((it, qIdx) => ({
          id: `faq-q-${it.id ?? `${idx + 1}-${qIdx + 1}`}`,
          q: String(it.question || '').trim(),
          answer: String(it.answer || '').trim(),
        }))
        .filter((it) => it.q && it.answer)
      if (!title || items.length === 0) return null
      return {
        id: `faq-topic-${topic.id ?? idx + 1}`,
        apiId: topic.id ?? null,
        title,
        items,
      }
    })
    .filter(Boolean)

const buildBody = ({ topic, qanda }) => ({
  topic: String(topic || '').trim(),
  qanda: (Array.isArray(qanda) ? qanda : [])
    .map((item) => ({
      question: String(item?.question || '').trim(),
      answer: String(item?.answer || '').trim(),
    }))
    .filter((item) => item.question && item.answer),
})

/** GET /api/content/faq/ */
export async function listFaqTopics({ search = '', ordering = 'topic', useCache = false } = {}) {
  if (useCache && faqListCache) return faqListCache

  const params = new URLSearchParams()
  if (search) params.set('search', search)
  if (ordering) params.set('ordering', ordering)
  const query = params.toString()
  const path = query ? `api/content/faq/?${query}` : 'api/content/faq/'
  const data = await apiRequest(path, { auth: true })
  const topics = asList(data).map(normalizeFaqTopic).filter((t) => t.topic)
  faqListCache = topics
  return topics
}

/** Public/home list — tenant header via apiRequest; Bearer when logged in */
export async function listFaqTopicsPublic({ ordering = 'topic' } = {}) {
  const params = new URLSearchParams()
  if (ordering) params.set('ordering', ordering)
  const query = params.toString()
  const path = query ? `api/content/faq/?${query}` : 'api/content/faq/'
  const data = await apiRequest(path, { auth: true })
  return asList(data).map(normalizeFaqTopic).filter((t) => t.topic)
}

/** GET /api/content/faq/:id/ */
export async function getFaqTopic(topicId) {
  const id = String(topicId || '').trim()
  if (!id) throw new Error('FAQ topic id is required.')
  const data = await apiRequest(`api/content/faq/${id}/`, { auth: true })
  return normalizeFaqTopic(unwrap(data))
}

/** POST /api/content/faq/ */
export async function createFaqTopic({ topic, qanda }) {
  const body = buildBody({ topic, qanda })
  if (!body.topic) throw new Error('Topic is required.')
  if (!body.qanda.length) throw new Error('Add at least one question and answer.')
  const data = await apiRequest('api/content/faq/', {
    auth: true,
    method: 'POST',
    body: JSON.stringify(body),
  })
  notifyFaqUpdated()
  return normalizeFaqTopic(unwrap(data))
}

/** PATCH /api/content/faq/:id/ */
export async function updateFaqTopic(topicId, { topic, qanda }) {
  const id = String(topicId || '').trim()
  if (!id) throw new Error('FAQ topic id is required.')
  const body = buildBody({ topic, qanda })
  if (!body.topic) throw new Error('Topic is required.')
  if (!body.qanda.length) throw new Error('Add at least one question and answer.')
  const data = await apiRequest(`api/content/faq/${id}/`, {
    auth: true,
    method: 'PATCH',
    body: JSON.stringify(body),
  })
  notifyFaqUpdated()
  return normalizeFaqTopic(unwrap(data))
}

/** DELETE /api/content/faq/:id/ */
export async function deleteFaqTopic(topicId) {
  const id = String(topicId || '').trim()
  if (!id) throw new Error('FAQ topic id is required.')
  await apiRequest(`api/content/faq/${id}/`, {
    auth: true,
    method: 'DELETE',
  })
  notifyFaqUpdated()
  return { id }
}
