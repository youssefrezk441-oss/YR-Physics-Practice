import {sb} from './student-identity-api.js';
import {mountAzharCh06Card,clearAzharCh06Cards} from './azhar-ch06-card.mjs';
async function refresh(){clearAzharCh06Cards();try{await Promise.all(['dashboardView','yrReviewView'].map(id=>mountAzharCh06Card(document.getElementById(id))))}catch(e){clearAzharCh06Cards();console.warn('Azhar review navigation unavailable')}}
document.addEventListener('yr:student-view',e=>{if(['dashboardView','yrReviewView'].includes(e.detail?.id))void refresh()});
sb.auth.onAuthStateChange(event=>{clearAzharCh06Cards();if(event!=='SIGNED_OUT')setTimeout(refresh,0)});
window.addEventListener('pageshow',e=>{if(e.persisted)void refresh()});void refresh();
