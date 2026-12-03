import http from './http'
import type { Subscription, SubscriptionStats } from './types'
export const getSubscription = () => http.get<Subscription>('/subscriptions/me')
export const setSubscription = (enabled: boolean) => http.put<void>('/subscriptions/me', { enabled })
export const sendSubscriptionCode = () => http.post<void>('/subscriptions/email-code')
export const confirmSubscriptionEmail = (code: string) => http.post<void>('/subscriptions/email-confirm', { code })
export const stopSubscriptionEmail = () => http.delete<void>('/subscriptions/email')
export const unsubscribe = (token: string) => http.post<void>('/subscriptions/unsubscribe', { token })
export const getSubscriptionStats = () => http.get<SubscriptionStats>('/admin/subscriptions/stats')
