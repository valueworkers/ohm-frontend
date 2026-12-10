/** Public contact helpers — backed by /api/content/contacts/ */
export {
  emptyFaqContactsView,
  fetchPublicContacts as fetchFaqContacts,
  invalidateContactsCache as invalidateFaqContactsCache,
  mapContactsToView as mapFaqContactsResponse,
  notifyContactsUpdated,
} from './contentContactsApi'
