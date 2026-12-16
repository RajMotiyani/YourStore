import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, asLang, translator } from "./i18n";

/** The owner's dashboard language, from the cookie the switch sets. */
export async function getLang() {
  return asLang((await cookies()).get(LANG_COOKIE)?.value);
}

/** Language plus a bound t() for server components. */
export async function getT() {
  const lang = await getLang();
  return { lang, t: translator(lang) };
}
