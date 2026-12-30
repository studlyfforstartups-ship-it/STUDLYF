import React from 'react';
import './LogoMarqueeSection.css';

const INVESTOR_LOGOS = [
  { src: '/logos/invest-01.png', width: 105, height: 49, alt: 'IIMA Ventures' },
  { src: '/logos/invest-07.png', width: 130, height: 40, alt: 'IvyCap Ventures' },
  { src: '/logos/invest-08.png', width: 129, height: 40, alt: 'Arkam Ventures' },
  { src: '/logos/invest-06.png', width: 100, height: 52, alt: 'Hyderabad Angels' },
  { src: '/logos/invest-02.png', width: 69, height: 58, alt: 'India Accelerator' },
  { src: '/logos/invest-03.png', width: 108, height: 48, alt: 'Atomic Capital' },
  { src: '/logos/invest-04.png', width: 51, height: 58, alt: 'Pune Angels Network' },
  { src: '/logos/invest-05.png', width: 98, height: 53, alt: 'AUM Ventures' },
  { src: '/logos/invest-09.png', width: 164, height: 32, alt: 'IIML EIC' },
  { src: '/logos/invest-10.png', width: 166, height: 31, alt: 'NSRCEL, IIM Bangalore' },
  { src: '/logos/invest-11.png', width: 133, height: 39, alt: 'PIEDS, BITS Pilani' },
];

const CAMPUS_LOGOS = [
  { src: '/logos/campus-01.png', width: 58, height: 58, alt: 'IIT Madras' },
  { src: '/logos/campus-03.png', width: 60, height: 58, alt: 'IIT Bombay' },
  { src: '/logos/campus-09.png', width: 91, height: 57, alt: 'IIT Hyderabad' },
  { src: '/logos/campus-07.png', width: 56, height: 58, alt: 'VIT' },
  { src: '/logos/campus-05.png', width: 53, height: 58, alt: 'JNTU Hyderabad' },
  {
    src: '/logos/campus-02.png',
    width: 58,
    height: 58,
    alt: 'SRM Institute of Science and Technology',
  },
  { src: '/logos/campus-08.png', width: 49, height: 58, alt: 'Vishnu Universal Learning' },
  { src: '/logos/campus-10.png', width: 146, height: 36, alt: 'Tech Mahindra' },
];

const REPEAT_COUNT = 4;

export function LogoMarqueeSection({
  id,
  ariaLabel,
  heading,
  note,
  logos,
  reverse = false,
  duration = '48s',
  dataLogos,
}) {
  return (
    <section
      id={id}
      className="vsp-logos"
      aria-label={ariaLabel}
      data-nav-surface="light"
    >
      <div className="vsp-logos-inner">
        <h2>{heading}</h2>
        {note ? <p className="vsp-logos-note">{note}</p> : null}
      </div>
      <div
        className={reverse ? 'vsp-run vsp-back' : 'vsp-run'}
        style={{ '--vsp-t': duration }}
        data-logos={dataLogos}
      >
        {Array.from({ length: REPEAT_COUNT }).flatMap((_, copyIndex) =>
          logos.map((logo, logoIndex) => (
            <img
              key={`${dataLogos}-${copyIndex}-${logoIndex}`}
              src={logo.src}
              width={logo.width}
              height={logo.height}
              alt={copyIndex === 0 ? logo.alt : ''}
              style={{ width: `${logo.width}px`, height: 'auto' }}
              loading="eager"
              decoding="async"
              aria-hidden={copyIndex === 0 ? undefined : true}
            />
          ))
        )}
      </div>
    </section>
  );
}

export function CampusesInstitutionsSection() {
  return (
    <LogoMarqueeSection
      id="campuses"
      ariaLabel="Campuses and institutions"
      heading="Campuses and institutions"
      logos={CAMPUS_LOGOS}
      reverse
      duration="54s"
      dataLogos="campus"
    />
  );
}

export function InvestorNetworkSection() {
  return (
    <LogoMarqueeSection
      id="investor-network"
      ariaLabel="Investor network"
      heading="Our investor network"
      note="These are network relationships. Being listed here does not mean an organisation is an official partner or part of this initiative."
      logos={INVESTOR_LOGOS}
      duration="48s"
      dataLogos="invest"
    />
  );
}

export default LogoMarqueeSection;
