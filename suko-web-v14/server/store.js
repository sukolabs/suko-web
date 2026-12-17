import {appleDevice} from '../src/store-route.js';
export const apple='https://apps.apple.com/in/app/suko-moments-with-friends/id6769893479';
export const play='https://play.google.com/store/apps/details?id=com.anonymous.suko&pcampaignid=web_share';
export const pages=['privacy','terms','terms/eula','delete-account','child-safety','community-guidelines','contact'];
export function storeDestination(ua='',platform='',params={},qr=false) {
  const ios=appleDevice({userAgent:ua,platform:platform.replaceAll('"','')});
  const target=new URL(ios?apple:play);
  // Never take the redirect destination or app ID from a query string.
  if(qr){
    const campaign=typeof params.ct==='string' && /^[a-zA-Z0-9_-]{1,40}$/.test(params.ct)?params.ct:'pocket_shots';
    if(ios){
      target.searchParams.set('ct',campaign);
      if(/^\d{1,18}$/.test(process.env.CAMPUS_APPLE_PROVIDER_TOKEN||''))target.searchParams.set('pt',process.env.CAMPUS_APPLE_PROVIDER_TOKEN);
    }else{
      const tracking=new URLSearchParams({utm_source:campaign,utm_medium:'qr'});
      for(const k of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term']){
        if(typeof params[k]==='string'&&params[k].length<=128)tracking.set(k,params[k]);
      }
      target.searchParams.set('referrer',typeof params.referrer==='string'&&params.referrer.length<=512?params.referrer:tracking.toString());
    }
  }
  return target.href;
}
