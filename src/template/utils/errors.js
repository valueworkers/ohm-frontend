export const apiErrorMessage = (error, fallback = 'Something went wrong.') => {
  const data = error?.response?.data ?? error?.data
  const raw =
    (typeof data?.message === 'string' && data.message) ||
    (typeof data?.error === 'string' && data.error) ||
    (typeof data?.detail === 'string' && data.detail) ||
    error?.message ||
    fallback
  return String(raw || fallback)
}
