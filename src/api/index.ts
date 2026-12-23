import { SafeUrlSchema, type Opportunity } from '../schemas/sly.schema.ts'
import { createApi } from './client.ts'
import { httpTransport, openEventStream } from './http.ts'
import { mockTransport } from './mock.ts'

const configuredUrl = import.meta.env.VITE_API_URL
const baseUrl = configuredUrl ? SafeUrlSchema.parse(configuredUrl).replace(/\/+$/, '') : null

export const api = createApi(baseUrl ? httpTransport(baseUrl) : mockTransport)

/** Live offers pushed by the backend; the demo mode has none. */
export const subscribeToOpportunities = (onOpportunity: (opportunity: Opportunity) => void) =>
  baseUrl ? openEventStream(baseUrl, onOpportunity) : () => {}
