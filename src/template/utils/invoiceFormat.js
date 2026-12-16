export const fmtDate = (value) => {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const fmtMoney = (n) => {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return Number(n).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  })
}

export const amountInWords = (n) => {
  const num = Math.round(Number(n) || 0)
  if (num === 0) return 'Zero rupees only'
  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ]
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
  const two = (v) => {
    if (v < 20) return ones[v]
    return `${tens[Math.floor(v / 10)]}${v % 10 ? ` ${ones[v % 10]}` : ''}`.trim()
  }
  const three = (v) => {
    if (v < 100) return two(v)
    return `${ones[Math.floor(v / 100)]} Hundred${v % 100 ? ` ${two(v % 100)}` : ''}`.trim()
  }
  let n2 = num
  const crore = Math.floor(n2 / 10000000)
  n2 %= 10000000
  const lakh = Math.floor(n2 / 100000)
  n2 %= 100000
  const thousand = Math.floor(n2 / 1000)
  n2 %= 1000
  const parts = []
  if (crore) parts.push(`${two(crore)} Crore`)
  if (lakh) parts.push(`${two(lakh)} Lakh`)
  if (thousand) parts.push(`${two(thousand)} Thousand`)
  if (n2) parts.push(three(n2))
  return `${parts.join(' ')} rupees only`
}
