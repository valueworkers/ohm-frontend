import {
  FiActivity,
  FiCheck,
  FiCheckCircle,
  FiClipboard,
  FiHeart,
  FiHome,
  FiMonitor,
  FiPlus,
  FiUser,
  FiUsers,
} from 'react-icons/fi'
import {
  FaBone,
  FaBrain,
  FaHandHoldingHeart,
  FaHandshake,
  FaHospital,
  FaHouseUser,
  FaProcedures,
  FaUserNurse,
  FaWalking,
} from 'react-icons/fa'
import {
  CARE_APPROACH,
  DOCTOR_REFERRAL_TAGS,
  OUR_SERVICES,
  WHO_WE_CARE_FOR,
  WHY_CHOOSE,
} from '../constants/homeMarketing'

const whyIcons = [
  <FiUser className="h-4 w-4" aria-hidden="true" />,
  <FiUsers className="h-4 w-4" aria-hidden="true" />,
  <FaHandshake className="h-4 w-4" aria-hidden="true" />,
  <FiHome className="h-4 w-4" aria-hidden="true" />,
  <span className="relative inline-flex h-4 w-4 items-center justify-center" aria-hidden="true">
    <FiUser className="h-3.5 w-3.5" />
    <FiPlus className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 stroke-[3]" />
  </span>,
]

const approachIcons = [
  <FiClipboard className="h-4 w-4" aria-hidden="true" />,
  <FiCheckCircle className="h-4 w-4" aria-hidden="true" />,
  <FiHeart className="h-4 w-4" aria-hidden="true" />,
  <FaWalking className="h-4 w-4" aria-hidden="true" />,
  <FiMonitor className="h-4 w-4" aria-hidden="true" />,
  <FiUsers className="h-4 w-4" aria-hidden="true" />,
]

const whoIcon = (key) => {
  switch (key) {
    case 'users':
      return <FiUsers className="h-4 w-4" aria-hidden="true" />
    case 'bed':
      return <FaProcedures className="h-4 w-4" aria-hidden="true" />
    case 'activity':
      return <FaBone className="h-4 w-4" aria-hidden="true" />
    case 'cpu':
      return <FaBrain className="h-4 w-4" aria-hidden="true" />
    case 'heart':
      return <FaUserNurse className="h-4 w-4" aria-hidden="true" />
    case 'home':
      return <FaHouseUser className="h-4 w-4" aria-hidden="true" />
    case 'shield':
      return <FaHandHoldingHeart className="h-4 w-4" aria-hidden="true" />
    default:
      return <FiHeart className="h-4 w-4" aria-hidden="true" />
  }
}

const serviceIcon = (key) => {
  if (key === 'building') return <FaHospital className="h-[18px] w-[18px]" aria-hidden="true" />
  if (key === 'home') return <FiHome className="h-[18px] w-[18px]" aria-hidden="true" />
  return <FaWalking className="h-[18px] w-[18px]" aria-hidden="true" />
}

function HomeMarketingSections() {
  return (
    <>
      <section className="bg-slate-50 border-y border-slate-200 py-10 sm:py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1e3a5f]">Who we care for</h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Support across life stages and recovery needs.
            </p>
          </div>
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 sm:gap-4">
            {WHO_WE_CARE_FOR.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white shadow-sm px-2.5 py-4 text-center"
              >
                <span className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#1e3a5f]/10 text-[#1e3a5f]">
                  {whoIcon(item.icon)}
                </span>
                <p className="mt-2.5 text-[11px] sm:text-xs font-semibold text-slate-800 leading-snug">
                  {item.label}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-10 sm:py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1e3a5f]">Our services</h2>
            <p className="mt-2 mx-auto max-w-3xl text-sm sm:text-base text-slate-600">
              In-facility care, home care, and rehabilitation — coordinated around each patient.
            </p>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {OUR_SERVICES.map((svc) => (
              <article
                key={svc.id}
                className="rounded-xl border border-slate-200 bg-white shadow-sm hover:shadow-md transition-shadow p-5"
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#1e3a5f] text-white">
                    {serviceIcon(svc.icon)}
                  </span>
                  <h3 className="text-lg font-semibold text-slate-900">{svc.title}</h3>
                </div>
                <ul className="mt-4 space-y-2.5">
                  {svc.items.map((line) => (
                    <li key={line} className="flex items-start gap-2 text-sm text-slate-700">
                      <FiCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-slate-50 border-t border-slate-200 py-7 sm:py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid gap-3 sm:gap-4 lg:grid-cols-3">
          <article className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
            <h2
              className="text-lg sm:text-xl font-bold leading-snug"
              style={{ color: '#9f2a2a', fontFamily: "'Fraunces', Georgia, serif" }}
            >
              Why choose Vaishnavi Medicare?
            </h2>
            <ul className="mt-3 space-y-3">
              {WHY_CHOOSE.map((row, idx) => (
                <li key={row.title} className="flex gap-3">
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-teal-400/80 text-teal-600">
                    {whyIcons[idx] || <FiCheck className="h-4 w-4" aria-hidden="true" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1e3a5f] leading-snug">{row.title}</p>
                    <p className="mt-0.5 text-[13px] text-slate-500 leading-snug">{row.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-xl bg-[#1e3a5f] text-white p-4 sm:p-5 shadow-sm flex flex-col">
            <h2 className="text-lg sm:text-xl font-bold leading-snug">For doctors &amp; hospitals</h2>
            <p className="mt-2 text-sm text-slate-200 leading-snug">
              Looking for dependable post-discharge or long-term care for your patients?
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-wide">
              <span className="rounded-full bg-[#152a47] px-3 py-1.5 text-white">Hospital</span>
              <span className="text-teal-300" aria-hidden="true">
                →
              </span>
              <span className="rounded-full border border-sky-300 bg-transparent px-3 py-1.5 text-sky-100">
                Vaishnavi Medicare
              </span>
              <span className="text-teal-300" aria-hidden="true">
                →
              </span>
              <span className="rounded-full bg-[#152a47] px-3 py-1.5 text-white">Recovery at home</span>
            </div>
            <p className="mt-3 text-sm text-slate-200 leading-snug">
              We work alongside families, hospitals, and healthcare professionals to provide continued
              care after acute hospital treatment.
            </p>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-teal-300">
              Referral support available for
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {DOCTOR_REFERRAL_TAGS.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1e3a5f]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </article>

          <article className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
            <h2
              className="text-lg sm:text-xl font-bold leading-snug"
              style={{ color: '#9f2a2a', fontFamily: "'Fraunces', Georgia, serif" }}
            >
              Our care approach
            </h2>
            <ol className="mt-3 space-y-3">
              {CARE_APPROACH.map((step, idx) => (
                <li key={step.title} className="flex gap-3">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center text-[#1e3a5f]">
                    {approachIcons[idx] || <FiActivity className="h-4 w-4" aria-hidden="true" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1e3a5f] leading-snug">{step.title}</p>
                    <p className="mt-0.5 text-[13px] text-slate-500 leading-snug">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </article>
        </div>
      </section>
    </>
  )
}

export default HomeMarketingSections
