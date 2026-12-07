import { viewHref } from '../constants/navigation'
import { Link } from 'react-router-dom'
import { CLINIC } from '../constants/clinic';
import PhoneNumber from './PhoneNumber';

export default function CtaBanner({ title, text }) {
  return (
    <section className="container-page py-16">
      <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-navy-800 px-8 py-12 text-white md:flex-row md:items-center md:px-14">
        <div className="flex flex-col gap-2.5">
          <h2 className="text-3xl font-bold text-white md:text-[34px]">{title}</h2>
          <p className="text-[17px] text-[#C3CEDF]">{text}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to={viewHref('sign-in', { next: 'book' })} className="btn-primary">Schedule appointment</Link>
          <PhoneNumber className="btn border border-white text-white hover:bg-navy-700" plainClassName="text-lg font-bold text-white">Call {CLINIC.phone}</PhoneNumber>
        </div>
      </div>
    </section>
  )
}
