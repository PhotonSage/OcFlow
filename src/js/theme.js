/* Light, dark or follow the system */
const THEMES=["auto","light","dark"],LABEL={auto:["auto","Auto"],light:["sun",T("Light")],dark:["moon",T("Dark")]},darkQuery=matchMedia("(prefers-color-scheme: dark)");
let theme=THEMES.includes(store.get("theme"))?store.get("theme"):"auto";
function applyTheme(){document.documentElement.dataset.theme=theme==="auto"?(darkQuery.matches?"dark":"light"):theme;setBtn($("theme"),...LABEL[theme])}
$("theme").onclick=()=>{theme=THEMES[(THEMES.indexOf(theme)+1)%3];store.set("theme",theme);applyTheme()};
darkQuery.addEventListener("change",applyTheme);applyTheme();
// Always print in light colours, otherwise the diagrams are hard to read on paper
addEventListener("beforeprint",()=>document.documentElement.dataset.theme="light");addEventListener("afterprint",applyTheme);
