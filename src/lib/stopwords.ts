// German stop words for the word count in Rückblick. Words < 3 letters are dropped anyway.
export const STOPWORDS = new Set(
  `aber alle allem allen aller alles als also ama andere anderen anderer anderes auch auf aus bei beim bin bis bist
  bitte dafür daher damit dann darum das dass dein deine dem den denn der des dessen deshalb die dies diese diesem
  diesen dieser dieses doch dort durch ein eine einem einen einer eines einige einmal etwas euch euer für gegen
  hab habe haben hat hatte hätte heute hier hin hinter ich ihm ihn ihr ihre ihrem ihren ihrer im in ins ist jede
  jedem jeden jeder jedes jetzt kann kein keine keinem keinen keiner können machen mache macht mal man mehr mein
  meine meinem meinen meiner mit morgen muss müssen nach neu neue nicht nichts noch nun nur ob oder ohne schon sehr
  sein seine seinem seinen seiner sich sie sind so soll sollen über um und uns unser unsere unter viel vom von vor
  wann war waren warum was weil weiter welche wenn wer werden wie wieder will wir wird wo wollen zu zum zur zwischen`
    .split(/\s+/)
    .filter(Boolean),
)
