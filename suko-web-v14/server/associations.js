export const packageId='com.anonymous.suko';
const paths=['/s/*','/invite/*','/campus/p','/profile/*','/u/*'];
export function associations(env){
  const files={};
  const id=env.SUKO_IOS_APP_ID?.trim();
  if(id){
    if(!/^[A-Z0-9]{10}\.com\.anonymous\.suko$/.test(id))throw Error('Invalid SUKO_IOS_APP_ID. Use the release application-identifier entitlement.');
    const components=[...paths.map(path=>({'/':path})),...['profile_id','username'].map(k=>({'/':'/','?':{[k]:'?*'}}))];
    files['apple-app-site-association']={applinks:{details:[{appIDs:[id],components}]}};
  }
  const sha=env.SUKO_ANDROID_SHA256?.trim();
  if(sha){
    const fingerprints=Array.from(new Set(sha.split(',').map(x=>x.trim().toUpperCase())));
    if(fingerprints.some(x=>!/^([A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(x)))throw Error('Invalid SUKO_ANDROID_SHA256. Use the Play signing certificate SHA-256 fingerprint.');
    files['assetlinks.json']=[{relation:['delegate_permission/common.handle_all_urls'],target:{namespace:'android_app',package_name:packageId,sha256_cert_fingerprints:fingerprints}}];
  }
  return files;
}
