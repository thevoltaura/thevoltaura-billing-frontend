// Amount-in-words (Indian numbering system)
export function numberToWords(num: number): string {
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
        'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
        'Seventeen', 'Eighteen', 'Nineteen']
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

    const val = Math.round(Number(num) || 0);
    if (val === 0) return 'Zero';

    function twoDigits(n: number): string {
        if (n < 20) return ones[n]
        return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + ones[n % 10] : '')
    }
    function threeDigits(n: number): string {
        if (n >= 100) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' ' + twoDigits(n % 100) : '')
        return twoDigits(n)
    }

    const crore = Math.floor(val / 10000000)
    const lakh = Math.floor((val % 10000000) / 100000)
    const thou = Math.floor((val % 100000) / 1000)
    const rest = Math.floor(val % 1000)

    let result = ''
    if (crore) result += threeDigits(crore) + ' Crore '
    if (lakh) result += threeDigits(lakh) + ' Lakh '
    if (thou) result += threeDigits(thou) + ' Thousand '
    if (rest) result += threeDigits(rest)

    return result.trim() + ' Only'
}

