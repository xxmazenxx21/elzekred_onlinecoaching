import { contact, packages, type PackageId, type Period } from '../data/offer';
import { useTranslations, type Lang } from '../i18n';

/** A wa.me link with a prefilled message: about one package + period, or (without `pkg`) a general "I want to start". */
export function waLink({ lang, pkg, period = 1 }: { lang: Lang; pkg?: PackageId; period?: Period }) {
  const t = useTranslations(lang);
  const text = pkg
    ? t.whatsapp.join
        .replace('{pkg}', packages.find((p) => p.id === pkg)!.name)
        .replace('{period}', t.packages.periods[`m${period}`])
    : t.whatsapp.start;
  return `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(text)}`;
}
