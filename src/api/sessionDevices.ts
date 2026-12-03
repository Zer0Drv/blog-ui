import http from './http'
import type { SessionDevice, SessionProof } from './types'

export function listSessionDevices() {
  return http.get<SessionDevice[]>('/auth/sessions', { silent: true })
}

export function revokeSessionDevices(id: string | null | undefined, proof: SessionProof) {
  return http.post<{ count: number }>(`/auth/sessions/${id ? encodeURIComponent(id) : 'others'}/revoke`, proof, { silent: true })
}
