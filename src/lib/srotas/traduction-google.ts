// Traduction automatique Google du texte d'un livre, sortie de l'écran du décodeur le 11.12.2026 (carte 92350c35) : l'extension
// Chrome « décodeur srotas » ne peut pas charger un script distant (Manifest V3, règles du Chrome Web Store) ; elle remplace
// ce module par le sien, où `traductionGoogle` est faux, et l'écran n'affiche alors pas le bouton.

export const traductionGoogle = true;

/** Traduction automatique Google du texte d'un livre (Patrick 05.12 : « dans le coin haut droit la traduction
 *  automatique en français - google trad »). Seul le texte du livre est envoyé à Google : le reste de la page
 *  porte translate="no". Le script de Google n'est chargé qu'au premier clic. */
type FenetreGoogle = Window & { google?: { translate?: { TranslateElement: new (o: object, id: string) => unknown } }; srotasTraductionPrete?: () => void };
function combo(): HTMLSelectElement | null { return document.querySelector("select.goog-te-combo"); }
let francaisVoulu = false; // dernier choix fait : le second ordre différé suit ce choix, pas celui du clic d'origine
export function traduire(fr: boolean) {
  francaisVoulu = fr;
  // Toute la page (titre compris) reste hors traduction, dans les deux sens : seul le texte du livre porte translate="yes".
  // Sans cela, « Texte original » (retour à l'anglais) traduisait en anglais l'écran français (mesuré le 05.12).
  document.documentElement.setAttribute("translate", "no");
  const go = () => { const c = combo(); if (!c) return false; c.value = francaisVoulu ? "fr" : "en"; c.dispatchEvent(new Event("change")); return true; };
  if (go()) return;
  const w = window as FenetreGoogle;
  w.srotasTraductionPrete = () => {
    new w.google!.translate!.TranslateElement({ pageLanguage: "en", autoDisplay: false }, "srotas-google-traduction");
    // Le menu de Google paraît avant d'être prêt : on redonne l'ordre une seconde fois (premier clic sans effet, mesuré le 05.12).
    let n = 0; const t = setInterval(() => { if (go() || ++n > 40) { clearInterval(t); setTimeout(go, 1200); } }, 150);
  };
  if (!document.getElementById("srotas-google-script")) {
    const s = document.createElement("script");
    s.id = "srotas-google-script";
    s.src = "https://translate.google.com/translate_a/element.js?cb=srotasTraductionPrete";
    document.body.appendChild(s);
  }
}
