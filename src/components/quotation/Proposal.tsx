import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { QuotationSettings } from '../../context/SettingsContext'
import { numberToWords } from './words'
import './Proposal.css'

type Numeric = number | string
type Profile = Partial<Record<'panelWp' | 'panelCount' | 'nominalKw' | 'inverterKw' |
    'batteryV' | 'batteryAh' | 'batteryCount' | 'generationFactor' | 'tariff', Numeric>> & {
    category?: 'Residential' | 'Commercial'
    system?: 'On-grid' | 'Hybrid' | 'Off-grid'
    grid?: 'export' | 'zero-export' | 'isolated'
    subsidy?: 'not-applicable' | 'pending'
    validUntil?: string
    customerGstin?: string
    contactPerson?: string
}
type Item = {
    productName?: string; name?: string; technicalSpecification?: string; description?: string
    quantity?: Numeric; qty?: Numeric; unit?: string; price?: Numeric; rate?: Numeric
}
export interface ProposalProps {
    record: {
        id: string; proposalProfile?: Profile; proposal_profile?: Profile
        items?: Item[]; customer?: { gstin?: string; company?: string }
        sitePhotos?: string[]; site_photos?: string[]
    }
    company: { name: string; address: string; email: string; phone: string; gstin: string; logo?: string }
    customer: { name: string; address: string }
    date: string
    settings?: QuotationSettings
    totals: { subtotal: number; discount: number; gstAmount: number; grandTotal: number }
}

const format = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const money = (n: number) => '₹ ' + format.format(n)
const asset = (name: string) => '/quotation-assets/' + name + '.png'
const plain = (s = '') => s.replace(/<br\s*\/?>|<\/(p|li|div)>/gi, '\n')
    .replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim()

// Point coordinates measured from the top left of the A4 sheet.
function picture(src: string, alt: string, [x,y,right,bottom]: number[]) {
    return <img key={y} src={src} alt={alt} style={{
        position: 'absolute', left: x+'pt', top: y+'pt', width: (right-x)+'pt',
        height: (bottom-y)+'pt', objectFit: 'contain'
    }} onError={event => { event.currentTarget.hidden = true }} />
}

function Fit({ children }: { children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null)
    useLayoutEffect(() => {
        const el = ref.current!
        const fit = () => {
            const scale = Math.min(1, el.parentElement!.clientHeight / (el.scrollHeight || 1))
            el.style.transform = 'scale(' + scale + ')'
        }
        fit()
        const observer = new ResizeObserver(fit)
        observer.observe(el)
        observer.observe(el.parentElement!)
        window.addEventListener('beforeprint', fit)
        return () => {
            observer.disconnect()
            window.removeEventListener('beforeprint', fit)
        }
    })
    return <div ref={ref} style={{display:'flow-root', transformOrigin:'top center'}}>{children}</div>
}

// Split long specifications as well as long lists. Reserve room for the totals.
function schedules(items: Item[]) {
    const pages: ReactNode[][] = [[]]
    let used = 0
    items.forEach((item, index) => {
        const name = item.productName || item.name
        const spec = plain(item.technicalSpecification || item.description)
        const description = [name, spec !== name && spec].filter(Boolean).join('\n') || '—'
        const lines = description.split('\n').flatMap(line => line.match(/.{1,42}/gu) || [''])
        const price = item.price ?? item.rate
        for (let i = 0; i < lines.length; i += 18) {
            const part = lines.slice(i,i+18)
            const cost = Math.max(2,part.length) + 1
            if (used + cost > 30) {
                pages.push([])
                used = 0
            }
            used += cost
            pages[pages.length-1].push(<tr key={index+'-'+i}>
                <td>{index+1}</td><td>{i ? '(continued) ' : ''}{part.join('\n')}</td>
                <td>{!i && <>{item.quantity ?? item.qty} {item.unit || 'Nos'}</>}</td>
                <td>{!i && price != null && money(Number(price))}</td>
            </tr>)
        }
    })
    return pages
}

export default function Proposal({record, company, customer, date, settings, totals}: ProposalProps) {
    const p = record.proposal_profile ?? record.proposalProfile ?? {}
    const content = settings?.content
    const terms = content?.page5
    const residential = p.category === 'Residential'
    const commercial = p.category === 'Commercial'
    const variant = residential ? 'residential' : commercial ? 'commercial' : ''
    const diagram = p.grid === 'export' && ((residential && p.system === 'On-grid') ||
        (commercial && p.system === 'Hybrid'))
    const grid = p.grid && {export:'Approved export', 'zero-export':'Zero export', isolated:'Isolated'}[p.grid]
    const photos = record.sitePhotos ?? record.site_photos
    const slots = [[346.4,327.5,543.6,438.4],[346.4,454.7,544.3,566],[346.4,584,545,720.7]]
    const site = residential && Array.isArray(photos) ? photos.filter(src => typeof src === 'string' &&
        /^(data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+=*$|\/uploads\/[\w/-]+\.(png|jpe?g|webp)$)/i.test(src)).slice(0,3) : []
    const daily = Number(p.nominalKw) * Number(p.generationFactor)
    const storage = Number(p.batteryCount) > 0 && p.system !== 'On-grid'
    const pages = schedules(record.items ?? [])
    const total = Math.round(totals.grandTotal)
    const gstin = p.customerGstin || record.customer?.gstin

    function sheet(section: number, body: ReactNode, art?: ReactNode, offset = 0) {
        const page = section + (section > 4 ? pages.length-1 : offset)
        const sign = section === 1 || section === 5
        const images = settings?.images
        return <div key={page} className="qv1 a4-page" data-section={section}>
            {section !== 6 && <div className="letterhead">
                <img src={company.logo || asset('logo')} alt="" />
                <b>{company.name}</b><br/>{company.address}<br/>
                {company.phone} · {company.email}<br/>GSTIN {company.gstin}
            </div>}
            <div className="body-area"><Fit>{body}</Fit></div>
            {art}
            {sign && <>
                <div className="signing">For {company.name}<br/><br/><br/>Authorised Signatory</div>
                {images?.directorSignature && picture(images.directorSignature,'Signature',[449.5,759,519.6,786.1])}
                {images?.companySeal && picture(images.companySeal,'Seal',[67.5,754,152.2,791.5])}
            </>}
            <div className="folio">Page {page} of {pages.length+5}</div>
        </div>
    }

    return <>
        {sheet(1, <>
            <div className="pair">
                <div>To<br/><b>{customer.name}</b><br/>{record.customer?.company}
                    <p>{customer.address}</p>{p.contactPerson && <>Attn. {p.contactPerson}<br/></>}
                    {gstin && <>GSTIN {gstin}</>}</div>
                <div><b>Quotation {record.id}</b><br/>{date}<br/>{p.validUntil && <>Valid until {p.validUntil}</>}</div>
            </div>
            <h2>{p.category} solar power proposal</h2>
            <p>{plain(content?.page1?.intro) || 'Dear Customer,'}</p>
            <div style={{width:site.length ? '56%' : '100%'}}>
                <p>We are pleased to submit our proposal for a {p.nominalKw} kW {p.system?.toLowerCase()} solar photovoltaic system at your premises.</p>
                <h3>Proposed installation</h3>
                <table><tbody>
                    <tr><th>System</th><td>{p.system}</td></tr>
                    <tr><th>Grid connection</th><td>{grid}</td></tr>
                    <tr><th>Solar array</th><td>{p.panelCount} × {p.panelWp} Wp</td></tr>
                    <tr><th>Inverter</th><td>{p.inverterKw} kW</td></tr>
                    <tr><th>Quotation total</th><td>{money(total)}</td></tr>
                </tbody></table>
                <h3>Enclosures</h3>
                <p>System design and estimated energy generation, technical specifications and pricing, terms of supply and payment milestones, and selected installations.</p>
                <p>{plain(content?.page1?.thankYouMessage)}</p>
            </div>
        </>, site.map((src,i) => picture(src,'Site photograph '+(i+1),slots[i])))}

        {sheet(2, <>
            <h2>Solar photovoltaic technology</h2>
            <h3>01. Solar array</h3>
            <p>The proposed array consists of {p.panelCount} modules rated at {p.panelWp} Wp each. Photovoltaic cells convert sunlight into direct current. The modules are connected in strings to suit the inverter input range.</p>
            <h3>02. Power conversion</h3>
            <p>The {p.inverterKw} kW {p.system?.toLowerCase()} inverter converts direct current into alternating current for the connected loads. Available output varies with sunlight, module temperature and shading.</p>
            <h3>03. Energy flow</h3>
            <p>{p.grid === 'export' ? 'Solar generation serves local demand. Surplus energy may flow to the grid under the approved export arrangement.' :
                p.grid === 'zero-export' ? 'The system limits output at the grid connection to prevent export. Solar energy that cannot be used locally may be curtailed.' :
                'The installation operates independently of the utility grid. Available generation and stored energy, where provided, limit the loads that can be served.'}</p>
            {storage && <><h3>Battery storage</h3><p>{p.batteryCount} batteries rated at {p.batteryV} V and {p.batteryAh} Ah each. Backup duration depends on load, state of charge and usable discharge capacity.</p></>}
            <h3>04. Mounting structure</h3>
            <p>{plain(content?.page2?.mechanicalInfrastructure) || 'Module orientation and spacing depend on the available roof area, shading and access for maintenance.'}</p>
            <h3>05. Operation and maintenance</h3>
            <p>Keep the module surface clear of debris and check inverter readings regularly. Compare generation over similar weather conditions to identify changes in system performance.</p>
        </>)}

        {sheet(3, <>
            <h2>{content?.page3?.solarGenerationHeading || 'Estimated generation'}</h2>
            {daily > 0 && <table><tbody>
                <tr><th>Capacity</th><th>Daily yield / kW</th><th>Daily energy</th><th>Annual energy</th></tr>
                <tr><td>{p.nominalKw} kW</td><td>{p.generationFactor} kWh</td><td>{format.format(daily)} kWh</td><td>{format.format(daily*365)} kWh</td></tr>
            </tbody></table>}
        </>, <>
            {diagram && picture(asset(variant+'-diagram'),'System diagram',residential ? [107,227,482,441] : [113,223,482,444])}
            <div style={{position:'absolute',top:diagram?'448pt':'235pt',left:'47.5pt',right:'47.5pt',height:commercial && diagram?'64pt':'155pt'}}>
                <Fit>
                    <p>Actual generation depends on local weather, shading and operating limits. {Number(p.tariff)>0 && <>Reference tariff {money(Number(p.tariff))} per kWh.</>}</p>
                    {residential && p.grid === 'export' && p.subsidy === 'pending' && <p><b>Subsidy pending.</b> Eligibility and amount are subject to approval. No subsidy has been deducted from the quotation.</p>}
                    <b>{plain(content?.page3?.brandsIntroText) || 'Component brands'}</b>
                </Fit>
            </div>
            {commercial && picture(asset('commercial-avaada'),'Avaada',[257,516,352,560])}
            {variant && picture(asset(variant+'-brands'),'Component brands',residential ? [118,626,505,796] : [118,570,505,741])}
        </>)}

        {pages.map((rows,i) => sheet(4, <>
            <h2>{content?.page4?.techSpecHeading || 'Technical specifications'}{i>0 && ' (continued)'}</h2>
            <table className="prices">
                <colgroup><col style={{width:'8%'}}/><col/><col style={{width:'15%'}}/><col style={{width:'22%'}}/></colgroup>
                <thead><tr><th>No.</th><th>Equipment and specification</th><th>Quantity</th><th>Unit price</th></tr></thead>
                <tbody>{rows}</tbody>
            </table>
            {i === pages.length-1 && <>
                <table className="prices"><tbody>
                    <tr><td>Subtotal before GST</td><td>{money(totals.subtotal)}</td></tr>
                    {!!totals.discount && <tr><td>Discount</td><td>{money(totals.discount)}</td></tr>}
                    <tr><td>GST</td><td>{money(totals.gstAmount)}</td></tr>
                    <tr><th>Total (INR)</th><th>{money(total)}</th></tr>
                </tbody></table>
                <p>{content?.page4?.amountInWordsLabel || 'Amount in words'} <b>Rupees {numberToWords(total)}</b></p>
            </>}
        </>, null, i))}

        {sheet(5, <>
            <h2>{terms?.termsAndConditions || 'Terms and conditions'}</h2>
            <table><colgroup><col style={{width:'29%'}}/><col/></colgroup><tbody>
                {[
                    ['Taxes', 'GST as quoted in the price schedule — '+money(totals.gstAmount)],
                    ['Payment milestones', terms?.paymentTerms || content?.page1?.paymentTerms],
                    ['Warranty', terms?.warranty], ['Delivery', terms?.delivery],
                    ['Exclusions', terms?.exclusions],
                    ['Validity', p.validUntil ? 'Valid until '+p.validUntil : terms?.validity],
                    ['Bank details', content?.page1?.bankDetails]
                ].map(([label,value]) => value && <tr key={label}><th>{label}</th><td>{plain(value)}</td></tr>)}
            </tbody></table>
            <p>{plain(terms?.closingMessage)}</p>
        </>)}

        {sheet(6, <h2>Selected solar installations</h2>, variant && <>
            {picture(asset(variant+'-project-1'),'Installation 1',residential ? [140,88,455,324] : [103,135,508,430])}
            {picture(asset(variant+'-project-2'),'Installation 2',residential ? [56,344,561,723] : [115,447,495,794])}
        </>)}
    </>
}
