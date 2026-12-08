import Link from 'next/link';
import { DNA_DEFAULT, dnaCode, dnaSvg, dnaTarget } from '@/lib/dna';
import type { Dim } from '@/lib/engine/types';

const LAB_DIMS: { dim: Dim; options: string[] }[] = [
  { dim: 'scalp', options: ['O', 'B', 'D'] },
  { dim: 'hijab', options: ['1', '0'] },
  { dim: 'texture', options: ['S', 'W', 'C'] },
  { dim: 'thickness', options: ['1', '2', '3'] },
  { dim: 'porosity', options: ['1', '2'] },
  { dim: 'damage', options: ['0', '1', '2'] },
];

/**
 * "Every detail means something": she sets her six readings and watches her Hair ID and DNA
 * change. The button orders from those readings (Quick order); any "Not sure" sends her to
 * the full fitting instead. Used on the homepage and on the Quick order page.
 */
export default function IdentityLab({ locale, t, asPage = false }: { locale: string; t: Record<string, string>; asPage?: boolean }) {
  const H = asPage ? 'h1' : 'h2';
  return (
    <section className="l-labsec" id="identity" aria-labelledby="l-lab-title" data-scene="lab">
      <div className="l-wrap">
        <div className="l-lab-head">
          <span className="l-eyebrow">{t['lab.lab_eyebrow']}</span>
          <H id="l-lab-title">{asPage ? t['quick.title'] : t['lab.lab_title']}</H>
          <p>{t['lab.lab_body']}</p>
        </div>
      </div>
      <div className="l-dna-band">
        <div className="l-dna" data-dna dangerouslySetInnerHTML={{ __html: dnaSvg(dnaTarget(DNA_DEFAULT), { label: t['lab.lab_eyebrow'] }) }} />
        <div className="l-sketch">
          <span>{t['lab.lab_code']}</span>
          <b dir="ltr" data-code aria-live="polite">
            {dnaCode(DNA_DEFAULT)
              .split('')
              .map((ch, i) => (
                <i key={i}>{ch}</i>
              ))}
          </b>
        </div>
      </div>
      <div className="l-wrap">
        <div className="l-controls">
          {LAB_DIMS.map(({ dim, options }) => (
            <fieldset key={dim} className="l-control">
              <legend>{t[`lab.q_${dim}`]}</legend>
              <div className="l-seg">
                {[...options, ...(dim === 'hijab' ? [] : ['?'])].map((v) => (
                  <button
                    type="button"
                    key={v}
                    data-dim={dim}
                    data-val={v}
                    aria-pressed={DNA_DEFAULT[dim] === v}
                    className={`${DNA_DEFAULT[dim] === v ? 'on' : ''}${v === '?' ? ' unsure' : ''}`}
                  >
                    {v === '?' ? t['lab.unsure'] : t[`lab.o_${dim}_${v}`]}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="l-lab-foot">
          {/* On the homepage the fitting stays the one main button and Quick order is the quieter
              second path; on the Quick order page it is the main action. Any "Not sure" sends her
              to the fitting instead. */}
          {!asPage && (
            <Link className="l-btn l-btn--light" href={`/${locale}/hair-id`}>
              {t['at.hero_cta']} <span aria-hidden="true">↗</span>
            </Link>
          )}
          <button type="button" className={asPage ? 'l-btn l-btn--light' : 'l-quick-link'} data-quick data-href={`/${locale}/hair-id`}>
            {asPage ? t['lab.quick_cta'] : t['lab.quick_link']} <span aria-hidden="true">↗</span>
          </button>
          <p className="l-quick-note" data-quick-note>
            {t['lab.quick_note']}{' '}
            <Link href={`/${locale}/hair-id`}>{t['lab.quick_fitting']}</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
