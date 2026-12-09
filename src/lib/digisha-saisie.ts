// Copied verbatim from svlbh-pro-web/vendor/svlbh-digisha-web/src/saisie.ts (09.12.2026, fable) for the cockpit's
// /admin/digisha/savoirs. Patrick, 09.12.2026: « j'aimerais que command return me permette de passer à la ligne pour
// répondre de manière structurée comme dans DiGiSha ». Keep both copies identical.
//
// DiGiSha web — what the Enter key does in the message box.
//
// Patrick, 30.11.2026, in DiGiSha on Clé électro Mac: « j'aimmerais comme c'est possible que commenade enter me
// permette d'aller à la ligne sans que cela envoie ce que je suis en train d'écrire » — done that day in the socle
// (SVLBHDiGiShaSaisie.swift). Patrick, 03.12.2026: « pourquoi priv.svlbh.com/digisha n'a pas les dernières mise à jour
// de DiGiSha en particulier le Commande Enter pour le retour à la ligne au lieu d'envoyer ».
//
// The same gesture on the web: ↩ sends; ⌘↩ (Ctrl+↩ on a Windows or Android keyboard) and ⌥↩ go to the line at the
// cursor, without sending; ⇧↩ keeps the textarea's own line break. While an input method is composing (accents,
// Asian keyboards), Enter belongs to it.

export type ToucheEntree = {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  isComposing?: boolean;
  keyCode?: number;
};

export type GesteEntree = "envoyer" | "a-la-ligne" | "natif";

export function gesteEntree(t: ToucheEntree): GesteEntree {
  if (t.key !== "Enter") return "natif";
  if (t.isComposing || t.keyCode === 229) return "natif"; // 229: Safari's composing key
  if (t.shiftKey) return "natif";
  if (t.metaKey || t.ctrlKey || t.altKey) return "a-la-ligne";
  return "envoyer";
}

/** The line break at the cursor, in place of the selection if there is one; returns the new text. */
export function sautDeLigne(zone: Pick<HTMLTextAreaElement, "setRangeText" | "selectionStart" | "selectionEnd" | "value">): string {
  zone.setRangeText("\n", zone.selectionStart, zone.selectionEnd, "end");
  return zone.value;
}
