import { Link } from 'react-router-dom';

/** Company mark confirmed by Fieldwork Africa; hosted locally for reliability. */
export default function BrandLogo() {
  return <Link to="/" aria-label="Fieldwork Africa home" className="inline-flex min-h-10 shrink-0 items-center gap-2.5">
    <img src={`${import.meta.env.BASE_URL}images/fieldwork-africa-logo.png`} alt="" width="44" height="44" className="h-11 w-11 shrink-0 rounded-full object-cover" />
    <span aria-hidden="true" className="text-[12px] font-bold uppercase leading-[1.1] tracking-[.12em]">Fieldwork<br/><span className="text-olive">Africa</span></span>
  </Link>;
}
