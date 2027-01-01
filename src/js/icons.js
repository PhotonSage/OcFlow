/* One icon set for all buttons: same stroke width as the rail on the left */
const ICONS={
 mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>',
 edit:'<path d="M17 3l4 4L8 20l-5 1 1-5z"/>',
 print:'<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><path d="M7 14h10v7H7z"/>',
 globe:'<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2c3 3 3 17 0 20M12 2c-3 3-3 17 0 20"/>',
 info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-5M12 8h.01"/>',
 auto:'<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
 moon:'<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>',
 note:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
 down:'<path d="M6 9l6 6 6-6"/>',
 more:'<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/>',
 play:'<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
 pause:'<path d="M8 5v14M16 5v14" stroke-width="3.5"/>',
 stop:'<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
 rew:'<path d="M19 5L9 12l10 7z" fill="currentColor"/><path d="M5 5v14"/>',
 skip:'<path d="M5 5l10 7-10 7z" fill="currentColor"/><path d="M19 5v14"/>',
 vol:'<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9a4 4 0 0 1 0 6"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12h.01" stroke-width="3.5"/>',
 close:'<path d="M6 6l12 12M18 6L6 18"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 undo:'<path d="M9 7L4 12l5 5"/><path d="M4 12h11a5 5 0 0 1 0 10"/>',
 redo:'<path d="M15 7l5 5-5 5"/><path d="M20 12H9a5 5 0 0 0 0 10"/>',
 len:'<path d="M4 8h16M4 16h9" stroke-width="3.5"/>',
 again:'<path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/>'
};
const icon=n=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
setBtnLang();
function setBtnLang(){const b=document.getElementById("lang");b.dataset.ic="globe";b.innerHTML=`<span>${LANG.toUpperCase()}</span>`}
// label always comes from the app itself, never from songs
const setBtn=(el,name,label)=>{el.innerHTML=icon(name)+(label?`<span>${label}</span>`:"")};
for(const el of document.querySelectorAll("[data-ic]"))el.insertAdjacentHTML("afterbegin",icon(el.dataset.ic));
