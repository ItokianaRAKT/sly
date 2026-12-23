import { createApi } from './client.ts'
import { mockTransport } from './mock.ts'

export const api = createApi(mockTransport)
